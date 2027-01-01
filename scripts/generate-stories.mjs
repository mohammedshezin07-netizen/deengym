import fs from 'node:fs';
import path from 'node:path';
import {
  META_PATH,
  MIN_EPISODE_WORDS,
  STORIES_DIR,
  VALID_SCENES,
  VALID_TAGS,
  countEpisodeWords,
  validateEpisode,
  validateSurah,
} from './validate-stories.mjs';

const FULL_QURAN_PATH = path.resolve(process.cwd(), 'public', 'data', 'quran-full.json');
const INDEX_PATH = path.join(STORIES_DIR, 'index.json');
const API_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const DEFAULT_MODEL = 'gemini-3.1-flash-lite';
const FALLBACK_MODELS = ['gemini-3.1-flash-lite', 'gemini-3-flash-preview', 'gemini-4-hydrogen'];
const REQUEST_TIMEOUT_MS = 120_000;
const INTER_CALL_DELAY_MS = 2000;
const MAX_EPISODE_RETRIES = 5;
const MAX_HTTP_RETRIES = 3;

const SCENES_ARRAY = Array.from(VALID_SCENES);

function parseCliArgs(argv) {
  let start = 1;
  let end = 114;
  let force = false;
  let model = DEFAULT_MODEL;
  for (const arg of argv) {
    if (arg.startsWith('--start=')) start = Number(arg.slice(8)) || 1;
    else if (arg.startsWith('--end=')) end = Number(arg.slice(6)) || 114;
    else if (arg.startsWith('--model=')) model = arg.slice(8).trim() || DEFAULT_MODEL;
    else if (arg === '--force') force = true;
  }
  return {
    start: Math.max(1, Math.min(114, start)),
    end: Math.max(1, Math.min(114, end)),
    force,
    model,
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function pad3(n) {
  return String(n).padStart(3, '0');
}

function getLocalDateKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Tight non-overlapping verse ranges covering 1..totalAyahs with zero gaps.
 * - 1..12 verses -> 1 deep episode covering every single verse.
 * - 13+ verses   -> sequential episodes of 12 verses (merging tiny <=4-verse remainders).
 */
function buildVerseRanges(totalAyahs) {
  if (totalAyahs <= 12) {
    return [{ start: 1, end: totalAyahs }];
  }
  const chunk = 12;
  const ranges = [];
  let cursor = 1;
  while (cursor <= totalAyahs) {
    const remaining = totalAyahs - cursor + 1;
    if (remaining <= chunk + 4) {
      ranges.push({ start: cursor, end: totalAyahs });
      break;
    }
    ranges.push({ start: cursor, end: cursor + chunk - 1 });
    cursor += chunk;
  }
  return ranges;
}

function pickDefaultScene(surahMeta, episodeIndex) {
  const name = `${surahMeta.englishName} ${surahMeta.englishNameTranslation}`.toLowerCase();
  if (/nuh|yunus|bahr|sea|ship/.test(name)) return 'ark_waves';
  if (/kahf|cave|hira|noor|light|night|layl|fajr|qamar|moon|star|najm/.test(name)) {
    return episodeIndex % 2 === 0 ? 'lantern_cave' : 'moon_stars';
  }
  if (/baqarah|imran|hajj|makkah|fatihah|fath|ibrahim/.test(name)) {
    return SCENES_ARRAY[(surahMeta.number + episodeIndex) % SCENES_ARRAY.length];
  }
  return SCENES_ARRAY[(surahMeta.number + episodeIndex) % SCENES_ARRAY.length];
}

function pickSurahTags(surahMeta) {
  const tags = [];
  if (surahMeta.numberOfAyahs <= 20) tags.push('short');
  const combined = `${surahMeta.englishName} ${surahMeta.englishNameTranslation}`.toLowerCase();
  if (/yusuf|ibrahim|yunus|hud|nuh|musa|maryam|imran|adam|luqman|shu|qasas|taha|anbiya|saffat|dawud|sulayman|muhammad/.test(combined)) {
    tags.push('prophets');
  }
  if (/fatihah|sharh|duha|rahman|rahm|yusuf|kehf|kahf|mulk|yasin|waqiah|hasanat|tawbah|ghafir|zumar/.test(combined)) {
    tags.push('comfort');
  }
  if (/fatihah|baqarah|imran|nisa|maidah|anam|araf|furqan|nur|hujurat|hadid|taqwa/.test(combined)) {
    tags.push('guidance');
  }
  if (/fatihah|rahman|nahl|ibrahim|kauthar|kawthar|shams|tin/.test(combined)) {
    tags.push('gratitude');
  }
  if (tags.length === 0) tags.push('guidance');
  return Array.from(new Set(tags)).filter((t) => VALID_TAGS.has(t));
}

/**
 * Extracts text safely from Gemini Interactions API response (handling common shapes).
 */
function extractTextFromResponse(data) {
  if (!data || typeof data !== 'object') return '';
  // Interactions API primary shape: data.steps[].content[].text where step.type === 'model_output'
  if (Array.isArray(data.steps)) {
    const stepTexts = [];
    for (const step of data.steps) {
      if (step?.type === 'thought') continue;
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        for (const c of step.content) {
          if (c?.type === 'text' && typeof c.text === 'string') {
            stepTexts.push(c.text);
          }
        }
      } else if (typeof step?.text === 'string') {
        stepTexts.push(step.text);
      }
    }
    if (stepTexts.length > 0) return stepTexts.join('\n');
  }
  if (typeof data.output_text === 'string' && data.output_text.trim()) {
    return data.output_text;
  }
  if (Array.isArray(data.outputs)) {
    const textChunks = [];
    for (const out of data.outputs) {
      if (out?.type === 'thought') continue;
      if (typeof out?.text === 'string') textChunks.push(out.text);
      else if (Array.isArray(out?.content)) {
        for (const c of out.content) {
          if (c?.type === 'thought') continue;
          if (typeof c?.text === 'string') textChunks.push(c.text);
        }
      }
    }
    if (textChunks.length > 0) return textChunks.join('\n');
  }
  if (Array.isArray(data.candidates) && data.candidates[0]?.content?.parts) {
    const parts = data.candidates[0].content.parts
      .filter((p) => !p?.thought)
      .map((p) => (typeof p?.text === 'string' ? p.text : ''))
      .filter(Boolean);
    if (parts.length > 0) return parts.join('\n');
  }
  if (typeof data.text === 'string') return data.text;
  return '';
}

function sanitizeJsonString(raw) {
  let txt = String(raw ?? '').replace(/^\uFEFF/, '').trim();
  txt = txt.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  const firstBrace = txt.indexOf('{');
  const lastBrace = txt.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    txt = txt.slice(firstBrace, lastBrace + 1);
  }
  // Escape literal control newlines/tabs inside JSON string literals
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < txt.length; i += 1) {
    const ch = txt[i];
    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
      } else if (ch === '\\') {
        out += ch;
        escaped = true;
      } else if (ch === '"') {
        out += ch;
        inString = false;
      } else if (ch === '\n') {
        out += '\\n';
      } else if (ch === '\r') {
        out += '\\r';
      } else if (ch === '\t') {
        out += '\\t';
      } else {
        out += ch;
      }
    } else {
      out += ch;
      if (ch === '"') inString = true;
    }
  }
  // Remove harmless trailing commas before closing braces/brackets
  return out.replace(/,\s*([}\]])/g, '$1');
}

function normalizeEpisode(parsed, episodeNumber, surahNumber, range, defaultScene) {
  parsed.episodeNumber = episodeNumber;
  parsed.verseRange = `${surahNumber}:${range.start} – ${surahNumber}:${range.end}`;
  if (!VALID_SCENES.has(parsed.scene)) parsed.scene = defaultScene;

  const vocab = parsed.vocab && typeof parsed.vocab === 'object' ? parsed.vocab : {};
  const vocabKeysLower = new Map(Object.keys(vocab).map((k) => [k.toLowerCase(), k]));
  if (Array.isArray(parsed.blocks)) {
    for (const block of parsed.blocks) {
      if (!block || typeof block !== 'object') continue;
      if (block.type === 'historical' && (!block.title || !String(block.title).trim())) {
        block.title = 'Historical Context';
      }
      // Normalize accidental/mismatched {{term:...}} tokens cleanly
      if (block.type === 'narrative' && typeof block.text === 'string' && block.text.includes('{{term:')) {
        block.text = block.text.replace(/\{\{term:([^}]+)\}\}/g, (_, key) => {
          const cleanedKey = String(key).trim();
          if (vocab[cleanedKey]) return `{{term:${cleanedKey}}}`;
          const matched = vocabKeysLower.get(cleanedKey.toLowerCase());
          if (matched) return `{{term:${matched}}}`;
          // Unwrap stray unknown token to plain readable text if vocab already has >= 3 valid terms
          return Object.keys(vocab).length >= 3 ? cleanedKey : `{{term:${cleanedKey}}}`;
        });
      } else if (block.type !== 'narrative') {
        for (const k of ['title', 'text', 'note', 'prompt', 'encouragement']) {
          if (typeof block[k] === 'string' && block[k].includes('{{term:')) {
            block[k] = block[k].replace(/\{\{term:([^}]+)\}\}/g, (_, key) => {
              const cleanedKey = String(key).trim();
              return vocab[cleanedKey]?.term ?? cleanedKey;
            });
          }
        }
      }
    }
  }
  parsed.readMinutes = Math.max(4, Math.round(countEpisodeWords(parsed) / 160));
  return parsed;
}

async function callGeminiInteractions(apiKey, prompt, primaryModel) {
  const modelChain = Array.from(new Set([primaryModel, ...FALLBACK_MODELS]));
  let lastError = null;

  for (const model of modelChain) {
    let attempt = 0;
    while (attempt < MAX_HTTP_RETRIES) {
      attempt += 1;
      try {
        const res = await fetch(API_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify({
            model,
            store: false,
            input: prompt,
          }),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });

        if (res.ok) {
          const data = await res.json();
          const text = extractTextFromResponse(data);
          if (!text.trim()) {
            throw new Error(`Interactions API (${model}) returned empty text.`);
          }
          return { text, modelUsed: model };
        }

        const bodyText = await res.text().catch(() => '');
        const isDailyQuota = res.status === 429 && /per day/i.test(bodyText);
        const retryable = !isDailyQuota && (res.status === 429 || res.status >= 500);
        lastError = new Error(`HTTP ${res.status} (${model}): ${bodyText.slice(0, 240)}`);
        if (isDailyQuota) {
          console.warn(`  [Daily quota exhausted on ${model}] switching immediately to next fallback...`);
          break;
        }
        if (retryable && attempt < MAX_HTTP_RETRIES) {
          const delayMs = 4000 * Math.pow(2, attempt - 1);
          console.warn(
            `  [HTTP ${res.status} on ${model}] backing off ${delayMs / 1000}s (attempt ${attempt}/${MAX_HTTP_RETRIES})...`,
          );
          await sleep(delayMs);
          continue;
        }
        console.warn(`  [Switch model] ${model} failed (${res.status}), trying next fallback...`);
        break;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        if (attempt < MAX_HTTP_RETRIES) {
          const delayMs = 3000 * Math.pow(2, attempt - 1);
          console.warn(
            `  [Network/Timeout on ${model}: ${msg}] retrying in ${delayMs / 1000}s (${attempt}/${MAX_HTTP_RETRIES})...`,
          );
          await sleep(delayMs);
          continue;
        }
        console.warn(`  [Switch model] ${model} timed out/failed, trying next fallback...`);
        break;
      }
    }
  }

  throw lastError ?? new Error('All Gemini models failed.');
}

function buildEpisodePrompt({
  surahMeta,
  surahFull,
  episodeNumber,
  totalEpisodes,
  range,
  defaultScene,
  retryFeedback,
}) {
  const versesText = [];
  for (let ayah = range.start; ayah <= range.end; ayah += 1) {
    const en = surahFull.en[ayah - 1] ?? '';
    const simple = surahFull.simple[ayah - 1] ?? '';
    versesText.push(`Ayah ${surahMeta.number}:${ayah}\n  Sahih: ${en}\n  Clear: ${simple}`);
  }

  const feedbackBlock = retryFeedback
    ? `\n\nIMPORTANT FIX REQUIRED FROM PREVIOUS ATTEMPT:\n${retryFeedback}\nExpand deeply with warm storytelling, cover EVERY single verse from ${surahMeta.number}:${range.start} to ${surahMeta.number}:${range.end}, and guarantee AT LEAST 900 total readable words across all blocks.`
    : '';

  return `You are a warm, gifted Islamic storyteller and Tafsir educator writing inside a calm, cozy offline mobile storybook app called "Deen & Discipline".

Write Episode ${episodeNumber} of ${totalEpisodes} for **Surah ${surahMeta.number}: ${surahMeta.englishName} (${surahMeta.englishNameTranslation})** — ${surahMeta.revelation}, covering **EXACTLY verses ${surahMeta.number}:${range.start} through ${surahMeta.number}:${range.end}** (${range.end - range.start + 1} verses).

Here are the verified English translations of EVERY verse in this episode range (do NOT skip ANY verse, parable, dialogue, ruling, or lesson):
${versesText.join('\n\n')}

STRICT CONTENT RULES:
1. ZERO TRUNCATION: Cover every single verse from ${surahMeta.number}:${range.start} to ${surahMeta.number}:${range.end} in full, unhurried, deeply moving detail.
2. WORD COUNT: Total readable prose across all blocks MUST be **1,000–1,250 words** (strictly >= ${MIN_EPISODE_WORDS} words; write **8** generous, vivid narrative paragraphs of ~120–145 words each so you comfortably pass 1,000 words!).
3. TONE: Warm, simple, heart-touching modern English—like a caring mentor speaking beside a lantern. ZERO archaic words (no "thou", "verily", "unto", "thee").
4. AUTHENTICITY: Ground all historical context (*Asbab al-Nuzul*) and meanings strictly in mainstream Tafsir (Ibn Kathir, Al-Sa'di, Maariful Quran). Never invent unauthentic dialogue or contradict the Quran/authentic Hadith.
5. INTERACTIVE VOCAB TOKENS: Place \`{{term:KEY}}\` tokens ONLY inside \`"narrative"\` blocks (NEVER inside quote, historical, or reflection blocks), and define EVERY \`KEY\` inside the \`"vocab"\` object with \`term\`, \`arabic\`, and a simple 1-sentence \`meaning\`.
6. STRICT JSON ESCAPING: NEVER use double quotes (") inside English prose or quotations—ALWAYS use single quotes (') or typographic curly quotes (“ ”). NEVER emit literal line breaks inside JSON strings.
7. BLOCK COUNT: You MUST include at least **8 separate** \`"narrative"\` blocks (NEVER 5 or fewer).

RETURN ONLY A SINGLE VALID JSON OBJECT (no markdown commentary before or after) matching this EXACT schema:
{
  "episodeNumber": ${episodeNumber},
  "title": "Engaging 3-7 word storybook title",
  "verseRange": "${surahMeta.number}:${range.start} – ${surahMeta.number}:${range.end}",
  "readMinutes": 6,
  "scene": "${defaultScene}",
  "vocab": {
    "Key1": { "term": "ArabicTerm", "arabic": "عَرَبِي", "meaning": "Simple 1-sentence meaning." },
    "Key2": { "term": "ArabicTerm2", "arabic": "عَرَبِي", "meaning": "Simple 1-sentence meaning." },
    "Key3": { "term": "ArabicTerm3", "arabic": "عَرَبِي", "meaning": "Simple 1-sentence meaning." }
  },
  "blocks": [
    { "type": "narrative", "text": "Warm storytelling paragraph..." },
    { "type": "historical", "title": "When & Why These Verses Came Down", "text": "Detailed Asbab al-Nuzul context..." },
    { "type": "quote", "verseRef": "${surahMeta.number}:${range.start}", "text": "Exact short verse quote in English.", "note": "Gentle 1-line mentor insight (NO {{term:...}} tokens here)." },
    { "type": "narrative", "text": "Rich paragraph using {{term:Key1}} naturally..." },
    { "type": "narrative", "text": "Another rich well-paced paragraph..." },
    { "type": "quote", "verseRef": "${surahMeta.number}:${range.end}", "text": "Another key verse quote in English.", "note": "Gentle 1-line insight." },
    { "type": "narrative", "text": "Another rich paragraph covering remaining verses..." },
    { "type": "narrative", "text": "Another rich paragraph..." },
    { "type": "narrative", "text": "Warm concluding narrative tying the episode to daily life..." },
    { "type": "reflection", "prompt": "Deep, practical heart-level question for today.", "encouragement": "Short warm 1-line encouragement." }
  ]
}

MANDATORY MINIMUMS:
- At least **6** \`"narrative"\` blocks (6–8 well-paced paragraphs)
- At least **2** \`"quote"\` blocks (2–3 key verse callouts)
- At least **1** \`"historical"\` block
- At least **3** \`"vocab"\` entries (3–4 terms)
- Exactly **1** \`"reflection"\` block at the end
- \`"scene"\` must be one of: ${SCENES_ARRAY.join(', ')}${feedbackBlock}`;
}

function rebuildIndex(metaFile) {
  const entries = [];
  let completedCount = 0;

  for (let n = 1; n <= 114; n += 1) {
    const filePath = path.join(STORIES_DIR, `surah_${pad3(n)}.json`);
    if (!fs.existsSync(filePath)) continue;
    try {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      const meta = metaFile.surahs[n - 1];
      const errors = validateSurah(data, meta);
      if (errors.length === 0) completedCount += 1;

      entries.push({
        surahNumber: n,
        englishName: data.englishName || meta.englishName,
        meaning: data.meaning || meta.englishNameTranslation,
        revelation: data.revelation || meta.revelationType,
        totalVerses: meta.numberOfAyahs,
        headline: data.headline || `Story of Surah ${meta.englishName}`,
        tags: Array.isArray(data.tags) ? data.tags : pickSurahTags(meta),
        scene: VALID_SCENES.has(data.scene) ? data.scene : 'open_book',
        episodeCount: Array.isArray(data.episodes) ? data.episodes.length : 0,
        totalMinutes: Array.isArray(data.episodes)
          ? data.episodes.reduce((s, e) => s + (Number(e.readMinutes) || 5), 0)
          : 0,
      });
    } catch {
      // Skip malformed partial file
    }
  }

  const indexObj = {
    updatedAt: getLocalDateKey(),
    completedCount,
    surahs: entries,
  };
  const tmpIndexPath = `${INDEX_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmpIndexPath, JSON.stringify(indexObj, null, 2), 'utf8');
  try {
    fs.renameSync(tmpIndexPath, INDEX_PATH);
  } catch {
    try {
      fs.writeFileSync(INDEX_PATH, JSON.stringify(indexObj, null, 2), 'utf8');
    } finally {
      if (fs.existsSync(tmpIndexPath)) fs.unlinkSync(tmpIndexPath);
    }
  }
  return indexObj;
}

async function generateEpisode({
  apiKey,
  model,
  surahMeta,
  surahFull,
  episodeNumber,
  totalEpisodes,
  range,
}) {
  const defaultScene = pickDefaultScene(surahMeta, episodeNumber - 1);
  let retryFeedback = '';

  for (let attempt = 1; attempt <= MAX_EPISODE_RETRIES; attempt += 1) {
    const prompt = buildEpisodePrompt({
      surahMeta,
      surahFull,
      episodeNumber,
      totalEpisodes,
      range,
      defaultScene,
      retryFeedback,
    });

    const attemptModel =
      attempt >= 4 && model === 'gemini-3.1-flash-lite' ? 'gemini-3-flash-preview' : model;
    const { text: rawText, modelUsed } = await callGeminiInteractions(apiKey, prompt, attemptModel);
    let parsed;
    try {
      parsed = JSON.parse(sanitizeJsonString(rawText));
    } catch (err) {
      retryFeedback = `Your previous output was NOT valid JSON (${err.message}). NEVER put raw double quotes (") inside text values—use single quotes or curly quotes instead. Return ONLY the raw JSON object.`;
      console.warn(
        `  [Retry ${attempt}/${MAX_EPISODE_RETRIES}] Invalid JSON for S${surahMeta.number} Ep ${episodeNumber} (${modelUsed}): ${err.message}`,
      );
      await sleep(INTER_CALL_DELAY_MS);
      continue;
    }

    // Normalize safe minor fields before strict validation
    normalizeEpisode(parsed, episodeNumber, surahMeta.number, range, defaultScene);

    const errors = validateEpisode(parsed, surahMeta.number, range);
    if (errors.length === 0) {
      console.log(
        `  ✓ Ep ${episodeNumber}/${totalEpisodes} (${parsed.verseRange}) — ${countEpisodeWords(parsed)} words [${modelUsed}]`,
      );
      return parsed;
    }

    retryFeedback = errors.join('\n');
    console.warn(
      `  [Retry ${attempt}/${MAX_EPISODE_RETRIES}] S${surahMeta.number} Ep ${episodeNumber} failed checks: ${errors.slice(0, 3).join('; ')}`,
    );
    await sleep(INTER_CALL_DELAY_MS);
  }

  throw new Error(
    `Failed to generate valid Ep ${episodeNumber} for Surah ${surahMeta.number} after ${MAX_EPISODE_RETRIES} attempts.`,
  );
}

async function generateSurahHeader(surahMeta, episodes) {
  return {
    surahNumber: surahMeta.number,
    name: surahMeta.name,
    englishName: surahMeta.englishName,
    meaning: surahMeta.englishNameTranslation,
    revelation: surahMeta.revelationType === 'Medinan' ? 'Medinan' : 'Meccan',
    totalVerses: surahMeta.numberOfAyahs,
    headline: episodes[0]?.title ?? `The Story of Surah ${surahMeta.englishName}`,
    summary: `Full zero-truncation storybook covering all ${surahMeta.numberOfAyahs} verses of Surah ${surahMeta.englishName} (${surahMeta.englishNameTranslation}) across ${episodes.length} rich episode${episodes.length === 1 ? '' : 's'}.`,
    tags: pickSurahTags(surahMeta),
    scene: episodes[0]?.scene ?? pickDefaultScene(surahMeta, 0),
    episodes,
  };
}

async function main() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    console.error(
      'ERROR: Missing GEMINI_API_KEY. Create a `.env` file with GEMINI_API_KEY=... and run via `npm run generate:stories`.',
    );
    process.exit(1);
  }

  const { start, end, force, model } = parseCliArgs(process.argv.slice(2));
  fs.mkdirSync(STORIES_DIR, { recursive: true });

  const metaFile = JSON.parse(fs.readFileSync(META_PATH, 'utf8'));
  const fullQuran = JSON.parse(fs.readFileSync(FULL_QURAN_PATH, 'utf8'));

  console.log(
    `Quran Stories Generator (Model: ${model} | Range: Surahs ${start}–${end} | Force: ${force})\n`,
  );

  for (let n = start; n <= end; n += 1) {
    const surahMeta = metaFile.surahs[n - 1];
    const surahFull = fullQuran.surahs[n - 1];
    const outPath = path.join(STORIES_DIR, `surah_${pad3(n)}.json`);

    if (fs.existsSync(outPath) && !force) {
      try {
        const existing = JSON.parse(fs.readFileSync(outPath, 'utf8'));
        const errors = validateSurah(existing, surahMeta);
        if (errors.length === 0) {
          console.log(
            `⏭  SKIP Surah ${n} (${surahMeta.englishName}) — already passes strict validation`,
          );
          continue;
        }
        console.log(
          `↻  REBUILD Surah ${n} (${surahMeta.englishName}) — failed strict validation (${errors[0]})`,
        );
      } catch {
        console.log(`↻  REBUILD Surah ${n} (${surahMeta.englishName}) — invalid existing JSON`);
      }
    } else if (fs.existsSync(outPath) && force) {
      console.log(`↻  FORCE REBUILD Surah ${n} (${surahMeta.englishName})`);
    } else {
      console.log(`+  GENERATE Surah ${n} (${surahMeta.englishName} · ${surahMeta.numberOfAyahs} verses)`);
    }

    const ranges = buildVerseRanges(surahMeta.numberOfAyahs);
    const partialPath = path.join(STORIES_DIR, `surah_${pad3(n)}.partial.json`);
    let episodes = [];
    if (!force && fs.existsSync(partialPath)) {
      try {
        const cached = JSON.parse(fs.readFileSync(partialPath, 'utf8'));
        if (Array.isArray(cached.episodes)) {
          episodes = cached.episodes;
          console.log(`  ↺ Resuming Surah ${n} from ${episodes.length}/${ranges.length} saved episodes`);
        }
      } catch {
        episodes = [];
      }
    } else if (force && fs.existsSync(partialPath)) {
      fs.unlinkSync(partialPath);
    }

    for (let i = episodes.length; i < ranges.length; i += 1) {
      const ep = await generateEpisode({
        apiKey,
        model,
        surahMeta,
        surahFull,
        episodeNumber: i + 1,
        totalEpisodes: ranges.length,
        range: ranges[i],
      });
      episodes.push(ep);
      fs.writeFileSync(
        partialPath,
        JSON.stringify({ surahNumber: n, episodes }, null, 2),
        'utf8',
      );
      if (i < ranges.length - 1 || n < end) {
        await sleep(INTER_CALL_DELAY_MS);
      }
    }

    const surahObj = await generateSurahHeader(surahMeta, episodes);
    const surahErrors = validateSurah(surahObj, surahMeta);
    if (surahErrors.length > 0) {
      console.error(`  ✗ Final validation failed for Surah ${n}:`, surahErrors);
      process.exit(1);
    }

    // Write atomically via PID-unique temp file and remove partial checkpoint
    const tmpPath = `${outPath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(surahObj, null, 2), 'utf8');
    fs.renameSync(tmpPath, outPath);
    if (fs.existsSync(partialPath)) fs.unlinkSync(partialPath);

    const idx = rebuildIndex(metaFile);
    console.log(
      `✓  SAVED surah_${pad3(n)}.json (${episodes.length} ep(s)) | Validated complete: ${idx.completedCount}/114\n`,
    );
  }

  console.log('Done! Run `npm run validate:stories` to audit all generated files.');
}

main().catch((err) => {
  console.error('\nFATAL ERROR:', err.message);
  process.exit(1);
});
