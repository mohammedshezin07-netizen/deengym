import fs from 'node:fs';
import path from 'node:path';
import {
  BOOKS_DIR,
  MIN_CHAPTER_WORDS,
  VALID_SCENES,
  countChapterWords,
  validateBook,
  validateChapter,
} from './validate-books.mjs';

const API_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODELS = ['gemini-3.1-flash-lite', 'gemini-3-flash-preview', 'gemini-4-hydrogen'];
const REQUEST_TIMEOUT_MS = 120_000;
const INTER_CALL_DELAY_MS = 2000;
const MAX_CHAPTER_RETRIES = 5;
const MAX_HTTP_RETRIES = 3;
const INDEX_PATH = path.join(BOOKS_DIR, 'index.json');
const SCENES_ARRAY = Array.from(VALID_SCENES);

const BOOK_SPECS = [
  {
    id: 'seerah-vol-1',
    filename: 'seerah-vol-1.json',
    category: 'seerah',
    title: 'Seerah Volume 1: The Light of Makkah — Birth, Youth & First Revelation',
    subtitle: 'From the Year of the Elephant to standing at Mount Safa',
    description:
      'Begin the journey of Prophet Muhammad ﷺ — Arabia before Islam, his blessed birth and desert childhood, youth as Al-Amin, marriage to Khadijah (RA), Cave Hira, and the first call to truth.',
    coverScene: 'makkah_hills',
    chapters: [
      {
        title: 'Arabia Before Islam, The Year of the Elephant & Blessed Birth',
        subtitle: 'Light arriving in a time of darkness',
        illustrationId: 'makkah_hills',
        focus:
          'Social and spiritual state of Arabia before Islam, Abrahah’s army marching on the Ka’bah in the Year of the Elephant (570 CE), Surah Al-Fil, Abdul-Muttalib’s faith, and the blessed birth of Prophet Muhammad ﷺ.',
      },
      {
        title: 'Childhood with Halimah, Orphanhood & Care of Abdul-Muttalib and Abu Talib',
        subtitle: 'Raised by mercy through every early loss',
        illustrationId: 'desert_sunset',
        focus:
          'Desert foster care with Halimah al-Sa’diyyah, the blessing that touched her home, losing Aminah at age six, Abdul-Muttalib’s loving shade, and uncle Abu Talib’s lifelong protection and tenderness.',
      },
      {
        title: 'Youth as Al-Amin, Trade Journeys & Marriage to Khadijah (RA)',
        subtitle: 'Honesty that won every heart in Makkah',
        illustrationId: 'olive_tree',
        focus:
          'Shepherding lessons in patience, Hilf al-Fudul defending the oppressed, earning the rare title Al-Amin (The Trustworthy), the honorable trade journey for Khadijah bint Khuwaylid (RA), and their deeply loving marriage.',
      },
      {
        title: "Rebuilding the Ka'bah, Seclusion in Cave Hira & The First Revelation",
        subtitle: '“Read in the name of your Lord”',
        illustrationId: 'lantern_cave',
        focus:
          'Wise arbitration of placing the Black Stone preventing bloodshed, longing for quiet reflection in Cave Hira on Mount Nur, Angel Jibril’s embrace with Surah Al-Alaq (96:1–5), Khadijah’s unforgettable reassurance, and Waraqah ibn Nawfal.',
      },
      {
        title: 'The Early Secret Call, First Believers & Standing at Mount Safa',
        subtitle: 'A quiet seed that grew into an eternal message',
        illustrationId: 'moon_stars',
        focus:
          'The first loyal believers (Khadijah, Ali, Zayd, Abu Bakr), three quiet years nurturing hearts in Dar al-Arqam, the command to declare openly, standing upon Mount Safa, and the dignified response to Quraysh hostility.',
      },
    ],
  },
  {
    id: 'seerah-vol-2',
    filename: 'seerah-vol-2.json',
    category: 'seerah',
    title: 'Seerah Volume 2: Trials, Patience & The Night Journey',
    subtitle: 'From boycott and grief to the highest heavens',
    description:
      'Walk through the hardest years in Makkah — steadfast faith during the boycott, the Year of Sorrow, the mercy of Ta’if, and the awe-inspiring journey of Isra and Mi’raj.',
    coverScene: 'moon_stars',
    chapters: [
      {
        title: 'Standing Firm Through Hardship',
        subtitle: 'The boycott in the valley of Abu Talib',
        illustrationId: 'desert_sunset',
        focus:
          'The three-year boycott in Shi’b Abi Talib, hunger and sacrifice of the early Muslims and Banu Hashim, unwavering loyalty of Khadijah and Abu Talib, the parchment eaten by termites, and lessons in quiet endurance.',
      },
      {
        title: 'The Year of Sorrow',
        subtitle: 'Farewell to Abu Talib and Khadijah (RA)',
        illustrationId: 'lantern_cave',
        focus:
          'The grief of losing both Uncle Abu Talib and beloved wife Khadijah bint Khuwaylid in the same year, how the Prophet ﷺ honored Khadijah’s memory forever, and finding comfort in Allah when earthly support fades.',
      },
      {
        title: 'Mercy at Ta’if',
        subtitle: 'The wounded journey and the prayer of hope',
        illustrationId: 'makkah_hills',
        focus:
          'Walking to Ta’if seeking protection, rejection and pelting with stones, sheltering in the orchard of Utbah and Shaybah, Addas the Christian servant, the heartfelt du’a to Allah, the Angel of the Mountains, and choosing mercy over revenge.',
      },
      {
        title: 'Al-Isra: The Night Journey',
        subtitle: 'From Makkah to Masjid al-Aqsa',
        illustrationId: 'moon_stars',
        focus:
          'How Allah honored His Messenger with the miraculous night journey from Masjid al-Haram to Masjid al-Aqsa, Buraq, leading all the Prophets in prayer as Imam of the Prophets, and the unshakable faith of Abu Bakr As-Siddiq.',
      },
      {
        title: 'Al-Mi’raj: Rising Through the Heavens',
        subtitle: 'Meeting the Prophets and receiving the gift of Salah',
        illustrationId: 'moon_stars',
        focus:
          'Ascending through the seven heavens, greeting Adam, Yahya, Isa, Yusuf, Idris, Harun, Musa, and Ibrahim (AS), Sidrat al-Muntaha, receiving the gift of fifty prayers mercifully lightened to five with the reward of fifty, and returning with renewed strength.',
      },
    ],
  },
  {
    id: 'seerah-vol-3',
    filename: 'seerah-vol-3.json',
    category: 'seerah',
    title: 'Seerah Volume 3: The Hijrah & Building Madinah',
    subtitle: 'Leaving home for Allah and planting a community of mercy',
    description:
      'Follow the pledges of Aqabah, the dramatic migration through Cave of Thawr, the joy of arrival in Madinah, the bond of brotherhood, and the courage of the early defense of faith.',
    coverScene: 'madinah_palms',
    chapters: [
      {
        title: 'The Pledges of Aqabah',
        subtitle: 'A new hope rises in Yathrib',
        illustrationId: 'lantern_cave',
        focus:
          'Pilgrims from Yathrib hearing the Quran by night, Mus’ab ibn Umayr as the first gentle teacher of Madinah, the First and Second Pledges of Aqabah, and the companions migrating quietly leaving everything behind.',
      },
      {
        title: 'The Cave of Thawr',
        subtitle: '“Do not grieve; indeed Allah is with us”',
        illustrationId: 'lantern_cave',
        focus:
          'The plot against the Prophet ﷺ, Ali (RA) sleeping in his bed, leaving Makkah with Abu Bakr (RA), three nights in Cave of Thawr, Asma bint Abi Bakr and Abdullah bringing food and news, Suraqah ibn Malik, and reaching Quba.',
      },
      {
        title: 'Joy in Madinah & Brotherhood',
        subtitle: 'Building Masjid an-Nabawi and the Mu’akhah',
        illustrationId: 'olive_tree',
        focus:
          'Warm welcome in Madinah, building Masjid Quba and Masjid an-Nabawi side by side, establishing the brotherhood (Mu’akhah) between Muhajirun and Ansar, the Charter of Madinah, and the institution of the Adhan.',
      },
      {
        title: 'The Test of Badr',
        subtitle: 'Small in numbers, steady in du’a and trust',
        illustrationId: 'desert_sunset',
        focus:
          'Why the small community of 313 stood at Badr, the Prophet’s ﷺ tearful du’a on the night before, gentle rain bringing calm, divine aid, merciful treatment of captives (teaching literacy to earn freedom), and humility in victory.',
      },
      {
        title: 'Steadfastness at Uhud & The Trench',
        subtitle: 'Lessons in obedience, grief, and strategy',
        illustrationId: 'makkah_hills',
        focus:
          'Uhud: the archers’ mountain lesson, sorrow over Hamzah (RA), the gentle forgiveness mentioned in Surah Aal-i-Imraan 3:159; and Khandaq (the Trench): Salman al-Farsi’s wisdom, digging while singing with hunger, unity, and relief through Allah’s wind.',
      },
    ],
  },
  {
    id: 'seerah-vol-4',
    filename: 'seerah-vol-4.json',
    category: 'seerah',
    title: 'Seerah Volume 4: Victory, Mercy & Eternal Legacy',
    subtitle: 'From Hudaybiyyah to the Farewell Sermon',
    description:
      'Witness the wisdom of patience at Hudaybiyyah, the astonishing forgiveness at the Conquest of Makkah, the timeless charter of the Farewell Sermon, and the enduring light of the Prophet’s ﷺ example.',
    coverScene: 'makkah_hills',
    chapters: [
      {
        title: 'The Peace of Hudaybiyyah',
        subtitle: 'A quiet treaty called a “clear victory”',
        illustrationId: 'desert_sunset',
        focus:
          'Marching peacefully for Umrah in ihram, the Pledge of Ridwan under the tree, signing terms that looked difficult at first, Surah Al-Fath calling it a manifest victory, and how peace opened hearts across Arabia.',
      },
      {
        title: 'Letters of Light & Umrah of Peace',
        subtitle: 'Reaching kings and returning gently to Makkah',
        illustrationId: 'open_book',
        focus:
          'Sending dignified letters to rulers such as Heraclius, the Negus, and Chosroes, returning peacefully a year later for Umrah al-Qada, hearts softening at the sight of Muslim character and discipline.',
      },
      {
        title: 'The Conquest of Makkah',
        subtitle: 'Heads bowed in humility and hearts freed by mercy',
        illustrationId: 'makkah_hills',
        focus:
          'Entering Makkah humbly with head bowed low, Bilal (RA) calling the Adhan from atop the Ka’bah, cleansing the sacred house of idols, declaring general amnesty (“Go, for you are free”), and forgiving even former bitter enemies.',
      },
      {
        title: 'The Farewell Pilgrimage',
        subtitle: 'A universal charter of dignity, equality & love',
        illustrationId: 'olive_tree',
        focus:
          'Over 100,000 believers gathering at Arafah, the timeless Sermon declaring equality of all races, honoring women’s rights, forbidding injustice and usury, holding fast to the Quran and Sunnah, and the verse completing the religion (5:3).',
      },
      {
        title: 'Returning to the Highest Companion',
        subtitle: 'His final days and the legacy that lives in us',
        illustrationId: 'lantern_cave',
        focus:
          'His final illness with gentle grace in Aisha’s (RA) room, caring about Salah and kindness to the weak until his last breath, Abu Bakr’s steadying reminder (“Whoever worshipped Muhammad, he has passed away; whoever worships Allah, Allah is Ever-Living”), and how a Muslim keeps his Sunnah alive today.',
      },
    ],
  },
  {
    id: 'quran-story-book',
    filename: 'quran-story-book.json',
    category: 'quran',
    title: 'The Story of the Quran',
    subtitle: 'From the first “Read” to a living miracle preserved forever',
    description:
      'Discover how the Quran descended over twenty-three transformative years, how it was cherished in memory and parchment, compiled with utmost care, and how its guidance still speaks directly to every human heart.',
    coverScene: 'open_book',
    chapters: [
      {
        title: 'The First Night in Cave Hira',
        subtitle: '“Read in the name of your Lord”',
        illustrationId: 'lantern_cave',
        focus:
          'Quiet reflection in Cave Hira before prophethood, Angel Jibril’s embrace and the first five verses of Surah Al-Alaq (96:1–5), returning trembling to Khadijah (RA), her timeless words of reassurance, and the meeting with Waraqah ibn Nawfal.',
      },
      {
        title: 'Revealed Slowly Over 23 Years',
        subtitle: 'Why wisdom arrived step by step',
        illustrationId: 'moon_stars',
        focus:
          'Why the Quran was revealed gradually rather than all at once (25:32), the distinct warmth of Makkan surahs (faith, heart, afterlife) versus Medinan surahs (community, justice, mercy), and how revelation met real moments of human joy and sorrow.',
      },
      {
        title: 'Guarders of the Word',
        subtitle: 'Memorization, scribes & the first compilation',
        illustrationId: 'open_book',
        focus:
          'The Prophet ﷺ reviewing the Quran with Jibril every Ramadan (and twice in his final year), trusted scribes like Zayd ibn Thabit writing on parchment and palm stalks, the courage of the Huffaz, and Abu Bakr As-Siddiq commissioning the first bound Mushaf.',
      },
      {
        title: 'Preserved Across Every Generation',
        subtitle: 'The standardization under Uthman (RA) & Allah’s promise',
        illustrationId: 'olive_tree',
        focus:
          'Islam spreading across lands and dialects, Hudhayfah’s wise concern, Uthman ibn Affan (RA) uniting the Ummah upon the verified Mushaf copies, the living unbroken chain of Huffaz (Ijazah), and Allah’s promise in Surah Al-Hijr 15:9.',
      },
      {
        title: 'A Book That Reads Your Heart',
        subtitle: 'Timeless themes and living with the Quran today',
        illustrationId: 'ark_waves',
        focus:
          'The core themes of the Quran: Tawhid, mercy, purpose, stories of the Prophets, fairness, and inner peace; practical gentle ways to build a lifelong relationship with a few verses every day (Tadabbur, reflection, and action).',
      },
    ],
  },
];

const dailyExhaustedModels = new Set();

function parseCliArgs(argv) {
  let force = false;
  let model = DEFAULT_MODEL;
  let only = '';
  for (const arg of argv) {
    if (arg === '--force') force = true;
    else if (arg.startsWith('--model=')) model = arg.slice(8).trim() || DEFAULT_MODEL;
    else if (arg.startsWith('--only=')) only = arg.slice(7).trim();
  }
  return { force, model, only };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getLocalDateKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function extractTextFromResponse(data) {
  if (!data || typeof data !== 'object') return '';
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
  if (typeof data.output_text === 'string' && data.output_text.trim()) return data.output_text;
  if (Array.isArray(data.outputs)) {
    const chunks = [];
    for (const out of data.outputs) {
      if (out?.type === 'thought') continue;
      if (typeof out?.text === 'string') chunks.push(out.text);
      else if (Array.isArray(out?.content)) {
        for (const c of out.content) {
          if (c?.type === 'thought') continue;
          if (typeof c?.text === 'string') chunks.push(c.text);
        }
      }
    }
    if (chunks.length > 0) return chunks.join('\n');
  }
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
  return out.replace(/,\s*([}\]])/g, '$1');
}

async function callGeminiInteractions(apiKey, prompt, primaryModel) {
  const modelChain = Array.from(new Set([primaryModel, ...FALLBACK_MODELS])).filter(
    (m) => !dailyExhaustedModels.has(m),
  );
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
          body: JSON.stringify({ model, store: false, input: prompt }),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });

        if (res.ok) {
          const data = await res.json();
          const text = extractTextFromResponse(data);
          if (!text.trim()) throw new Error(`Interactions API (${model}) returned empty text.`);
          return { text, modelUsed: model };
        }

        const bodyText = await res.text().catch(() => '');
        const isDailyQuota = res.status === 429 && /per day/i.test(bodyText);
        lastError = new Error(`HTTP ${res.status} (${model}): ${bodyText.slice(0, 240)}`);
        if (isDailyQuota) {
          dailyExhaustedModels.add(model);
          console.warn(`  [Daily quota exhausted on ${model}] skipping for rest of run...`);
          break;
        }
        if ((res.status === 429 || res.status >= 500) && attempt < MAX_HTTP_RETRIES) {
          const delayMs = 4000 * Math.pow(2, attempt - 1);
          console.warn(`  [HTTP ${res.status} on ${model}] backing off ${delayMs / 1000}s...`);
          await sleep(delayMs);
          continue;
        }
        console.warn(`  [Switch model] ${model} failed (${res.status}), trying next fallback...`);
        break;
      } catch (err) {
        lastError = err;
        if (attempt < MAX_HTTP_RETRIES) {
          const delayMs = 3000 * Math.pow(2, attempt - 1);
          console.warn(`  [Network/Timeout on ${model}] retrying in ${delayMs / 1000}s...`);
          await sleep(delayMs);
          continue;
        }
        break;
      }
    }
  }
  throw lastError ?? new Error('All Gemini models failed or exhausted daily quota.');
}

function buildChapterPrompt(bookSpec, chSpec, chNum, retryFeedback) {
  const feedbackBlock = retryFeedback
    ? `\n\nIMPORTANT FIX REQUIRED FROM PREVIOUS ATTEMPT:\n${retryFeedback}\nExpand richly and strictly follow the JSON schema.`
    : '';

  return `You are a gifted, warm Islamic historian and storybook author writing a full-length illustrated book for the offline app "Deen & Discipline".

Write **Chapter ${chNum} of 5** for **"${bookSpec.title}"**:
- Chapter Title: ${chSpec.title}
- Subtitle: ${chSpec.subtitle}
- Key Themes & Events to Cover Fully: ${chSpec.focus}

STRICT CONTENT RULES:
1. PAGES: Write **5 or 6 rich pages** (prefer **5–6 pages**, numbered \`1..N\`), each page having **260–340 words** so the full chapter comfortably totals **1,500–1,900 words** (strictly >= ${MIN_CHAPTER_WORDS} words).
2. TONE: Warm, simple, vivid, heart-touching modern English — like a caring mentor telling a true story beside a warm lamp. NO archaic words ("thou", "verily", "unto").
3. AUTHENTICITY: Ground all events strictly in mainstream Seerah & authentic Islamic sources (Ibn Hisham, Ibn Kathir, Ar-Raheeq Al-Makhtum, Sahih al-Bukhari, Sahih Muslim, verified Quran verses). Never invent unauthentic dialogue or miracles.
4. QUOTE BOXES: Include **2–3 authentic \`quoteBox\` callouts** attached to relevant pages, each with \`text\` (clear accurate English meaning) and \`source\` (exact Quran Surah:Ayah or Sahih Hadith collection reference).
5. ILLUSTRATION: Use strictly \`"${chSpec.illustrationId}"\` (symbolic landscape/nature only — NEVER depict Prophets or people).
6. QUIZ: Include **exact 4 multiple-choice reflection quiz questions** with 4 options each, a valid \`correctIndex\` (0–3), and a warm 1-sentence \`explanation\`.
7. STRICT JSON ESCAPING: NEVER put raw ASCII double quotes (") inside prose strings—always use single quotes (') or typographic curly quotes (“ ”). Separate paragraphs inside \`body\` with \`\\n\\n\`, never literal unescaped newlines.

RETURN ONLY A SINGLE VALID JSON OBJECT matching this EXACT schema:
{
  "chapterNumber": ${chNum},
  "title": "${chSpec.title}",
  "subtitle": "${chSpec.subtitle}",
  "illustrationId": "${chSpec.illustrationId}",
  "readMinutes": 9,
  "pages": [
    {
      "pageNumber": 1,
      "title": "Short evocative page heading",
      "body": "260-340 words of warm storytelling with paragraph breaks as \\n\\n...",
      "quoteBox": { "text": "Authentic Quran or Hadith meaning.", "source": "Surah Name X:Y or Sahih al-Bukhari" }
    }
  ],
  "quiz": [
    {
      "question": "Thoughtful question?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Short warm explanation grounded in the chapter."
    }
  ]
}
Allowed \`illustrationId\` values: ${SCENES_ARRAY.join(', ')}.${feedbackBlock}`;
}

function normalizeChapter(parsed, chSpec, chNum) {
  parsed.chapterNumber = chNum;
  if (!parsed.title?.trim()) parsed.title = chSpec.title;
  if (!parsed.subtitle?.trim()) parsed.subtitle = chSpec.subtitle;
  if (!VALID_SCENES.has(parsed.illustrationId)) parsed.illustrationId = chSpec.illustrationId;
  if (Array.isArray(parsed.pages)) {
    parsed.pages.forEach((p, idx) => {
      if (p && typeof p === 'object') {
        p.pageNumber = idx + 1;
        if (p.quoteBox && (!p.quoteBox.text?.trim() || !p.quoteBox.source?.trim())) {
          delete p.quoteBox;
        }
      }
    });
  }
  parsed.readMinutes = Math.max(6, Math.round(countChapterWords(parsed) / 175));
  return parsed;
}

function rebuildCatalog() {
  const entries = [];
  for (const spec of BOOK_SPECS) {
    const filePath = path.join(BOOKS_DIR, spec.filename);
    if (!fs.existsSync(filePath)) continue;
    try {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      const totalWords = Array.isArray(data.chapters)
        ? data.chapters.reduce((s, ch) => s + countChapterWords(ch), 0)
        : 0;
      const totalMinutes = Array.isArray(data.chapters)
        ? data.chapters.reduce((s, ch) => s + (Number(ch.readMinutes) || 8), 0)
        : 0;
      entries.push({
        id: spec.id,
        title: spec.title,
        subtitle: spec.subtitle,
        category: spec.category,
        description: spec.description,
        coverScene: spec.coverScene,
        chapterCount: Array.isArray(data.chapters) ? data.chapters.length : 0,
        totalWords,
        totalMinutes,
        filename: spec.filename,
      });
    } catch {
      // ignore invalid
    }
  }
  const indexObj = { updatedAt: getLocalDateKey(), books: entries };
  const tmpPath = `${INDEX_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(indexObj, null, 2), 'utf8');
  fs.renameSync(tmpPath, INDEX_PATH);
  return indexObj;
}

async function generateChapter(apiKey, model, bookSpec, chSpec, chNum) {
  let retryFeedback = '';
  for (let attempt = 1; attempt <= MAX_CHAPTER_RETRIES; attempt += 1) {
    const prompt = buildChapterPrompt(bookSpec, chSpec, chNum, retryFeedback);
    const { text: rawText, modelUsed } = await callGeminiInteractions(apiKey, prompt, model);
    let parsed;
    try {
      parsed = JSON.parse(sanitizeJsonString(rawText));
    } catch (err) {
      retryFeedback = `Invalid JSON (${err.message}). NEVER put raw double quotes inside prose; use single quotes or curly quotes.`;
      console.warn(`  [Retry ${attempt}/${MAX_CHAPTER_RETRIES}] Invalid JSON for ${bookSpec.id} Ch ${chNum} (${modelUsed}): ${err.message}`);
      await sleep(INTER_CALL_DELAY_MS);
      continue;
    }

    normalizeChapter(parsed, chSpec, chNum);
    const errors = validateChapter(parsed, chNum);
    if (errors.length === 0) {
      console.log(
        `  ✓ Ch ${chNum}/5 "${parsed.title}" — ${parsed.pages.length} pages, ${countChapterWords(parsed)} words [${modelUsed}]`,
      );
      return parsed;
    }
    retryFeedback = errors.join('\n');
    console.warn(
      `  [Retry ${attempt}/${MAX_CHAPTER_RETRIES}] ${bookSpec.id} Ch ${chNum} failed: ${errors.slice(0, 3).join('; ')}`,
    );
    await sleep(INTER_CALL_DELAY_MS);
  }
  throw new Error(`Failed to generate valid ${bookSpec.id} Chapter ${chNum} after ${MAX_CHAPTER_RETRIES} retries.`);
}

async function main() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    console.error('ERROR: Missing GEMINI_API_KEY in .env.');
    process.exit(1);
  }
  const { force, model, only } = parseCliArgs(process.argv.slice(2));
  fs.mkdirSync(BOOKS_DIR, { recursive: true });

  console.log(`Full-Length Books Generator (Primary: ${model} | Force: ${force})\n`);

  const specsToRun = only ? BOOK_SPECS.filter((b) => b.id === only) : BOOK_SPECS;

  for (const bookSpec of specsToRun) {
    const outPath = path.join(BOOKS_DIR, bookSpec.filename);
    const partialPath = path.join(BOOKS_DIR, `${bookSpec.id}.partial.json`);

    if (fs.existsSync(outPath) && !force) {
      try {
        const existing = JSON.parse(fs.readFileSync(outPath, 'utf8'));
        const errs = validateBook(existing, bookSpec.id);
        if (errs.length === 0) {
          console.log(`⏭  SKIP ${bookSpec.filename} — already passes strict validation`);
          continue;
        }
        console.log(`↻  REBUILD ${bookSpec.filename} — failed validation (${errs[0]})`);
      } catch {
        console.log(`↻  REBUILD ${bookSpec.filename} — invalid existing JSON`);
      }
    } else {
      console.log(`+  GENERATE ${bookSpec.filename} (${bookSpec.title})`);
    }

    let chapters = [];
    if (!force && fs.existsSync(partialPath)) {
      try {
        const cached = JSON.parse(fs.readFileSync(partialPath, 'utf8'));
        if (Array.isArray(cached.chapters)) {
          chapters = cached.chapters;
          console.log(`  ↺ Resuming ${bookSpec.id} from ${chapters.length}/5 saved chapters`);
        }
      } catch {
        chapters = [];
      }
    } else if (force && fs.existsSync(partialPath)) {
      fs.unlinkSync(partialPath);
    }

    for (let i = chapters.length; i < bookSpec.chapters.length; i += 1) {
      const ch = await generateChapter(apiKey, model, bookSpec, bookSpec.chapters[i], i + 1);
      chapters.push(ch);
      fs.writeFileSync(partialPath, JSON.stringify({ id: bookSpec.id, chapters }, null, 2), 'utf8');
      if (i < bookSpec.chapters.length - 1) await sleep(INTER_CALL_DELAY_MS);
    }

    const bookDoc = {
      id: bookSpec.id,
      title: bookSpec.title,
      subtitle: bookSpec.subtitle,
      category: bookSpec.category,
      description: bookSpec.description,
      coverScene: bookSpec.coverScene,
      chapters,
    };

    const bookErrors = validateBook(bookDoc, bookSpec.id);
    if (bookErrors.length > 0) {
      console.error(`  ✗ Final validation failed for ${bookSpec.filename}:`, bookErrors);
      process.exit(1);
    }

    const tmpPath = `${outPath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(bookDoc, null, 2), 'utf8');
    fs.renameSync(tmpPath, outPath);
    if (fs.existsSync(partialPath)) fs.unlinkSync(partialPath);

    const totalWords = chapters.reduce((s, ch) => s + countChapterWords(ch), 0);
    console.log(`✓  SAVED ${bookSpec.filename} (5 ch, ${totalWords} words)\n`);
    rebuildCatalog();
  }

  const catalog = rebuildCatalog();
  console.log(`Done! Catalog index updated with ${catalog.books.length}/4 books.`);
}

main().catch((err) => {
  console.error('\nFATAL ERROR:', err.message);
  process.exit(1);
});
