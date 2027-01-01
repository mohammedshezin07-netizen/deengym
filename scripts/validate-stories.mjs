import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const STORIES_DIR = path.resolve(process.cwd(), 'public', 'data', 'quranStories');
export const META_PATH = path.resolve(process.cwd(), 'public', 'data', 'quran-meta.json');

export const MIN_EPISODE_WORDS = 750;
export const MIN_NARRATIVE_BLOCKS = 6;
export const MIN_QUOTE_BLOCKS = 2;
export const MIN_HISTORICAL_BLOCKS = 1;
export const MIN_VOCAB_TERMS = 3;
export const MIN_REFLECTION_BLOCKS = 1;

export const VALID_SCENES = new Set([
  'moon_stars',
  'ark_waves',
  'desert_sunset',
  'lantern_cave',
  'olive_tree',
  'makkah_hills',
  'open_book',
]);

export const VALID_TAGS = new Set([
  'short',
  'prophets',
  'comfort',
  'guidance',
  'gratitude',
]);

function stripVocabTokens(text) {
  return text.replace(/\{\{term:([^}]+)\}\}/g, '$1');
}

export function countWords(text) {
  const cleaned = stripVocabTokens(String(text ?? '')).trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

/**
 * Counts all readable content words inside an episode's blocks (excluding JSON keys).
 */
export function countEpisodeWords(episode) {
  if (!episode || !Array.isArray(episode.blocks)) return 0;
  let total = 0;
  for (const block of episode.blocks) {
    if (!block || typeof block !== 'object') continue;
    if (block.type === 'narrative') {
      total += countWords(block.text);
    } else if (block.type === 'quote') {
      total += countWords(block.text) + countWords(block.note);
    } else if (block.type === 'historical') {
      total += countWords(block.title) + countWords(block.text);
    } else if (block.type === 'reflection') {
      total += countWords(block.prompt) + countWords(block.encouragement);
    }
  }
  return total;
}

/**
 * Parses verseRange like "2:1 – 2:12", "1:1-1:7", or "108:1 – 108:3" -> { start, end }.
 */
export function parseVerseRange(rangeStr, expectedSurah) {
  if (typeof rangeStr !== 'string') return null;
  const cleaned = rangeStr.replace(/[–—]/g, '-').trim();
  const fullPair = /^(\d+):(\d+)\s*-\s*(\d+):(\d+)$/.exec(cleaned);
  if (fullPair) {
    const s1 = Number(fullPair[1]);
    const a1 = Number(fullPair[2]);
    const s2 = Number(fullPair[3]);
    const a2 = Number(fullPair[4]);
    if (s1 !== expectedSurah || s2 !== expectedSurah) return null;
    return { start: a1, end: a2 };
  }
  const single = /^(\d+):(\d+)$/.exec(cleaned);
  if (single) {
    const s1 = Number(single[1]);
    const a1 = Number(single[2]);
    if (s1 !== expectedSurah) return null;
    return { start: a1, end: a1 };
  }
  const barePair = /^(\d+)\s*-\s*(\d+)$/.exec(cleaned);
  if (barePair) {
    return { start: Number(barePair[1]), end: Number(barePair[2]) };
  }
  const bareSingle = /^(\d+)$/.exec(cleaned);
  if (bareSingle) {
    const a = Number(bareSingle[1]);
    return { start: a, end: a };
  }
  return null;
}

/**
 * Validates a single QuranStoryEpisode object strictly.
 */
export function validateEpisode(episode, expectedSurah, expectedRange = null) {
  const errors = [];
  const label = `Ep ${episode?.episodeNumber ?? '?'}`;

  if (!episode || typeof episode !== 'object') {
    return [`${label}: Episode is not an object`];
  }
  if (!episode.title || typeof episode.title !== 'string') {
    errors.push(`${label}: Missing title`);
  }
  if (!VALID_SCENES.has(episode.scene)) {
    errors.push(`${label}: Invalid scene "${episode.scene}"`);
  }

  const parsedRange = parseVerseRange(episode.verseRange, expectedSurah);
  if (!parsedRange) {
    errors.push(`${label}: Invalid verseRange "${episode.verseRange}"`);
  } else {
    if (parsedRange.end < parsedRange.start) {
      errors.push(`${label}: Reversed verseRange "${episode.verseRange}"`);
    }
    if (expectedRange && (parsedRange.start !== expectedRange.start || parsedRange.end !== expectedRange.end)) {
      errors.push(
        `${label}: Expected verseRange ${expectedSurah}:${expectedRange.start} – ${expectedSurah}:${expectedRange.end}, got "${episode.verseRange}"`,
      );
    }
  }

  const vocab = episode.vocab && typeof episode.vocab === 'object' ? episode.vocab : {};
  const vocabKeys = Object.keys(vocab);
  if (vocabKeys.length < MIN_VOCAB_TERMS) {
    errors.push(`${label}: Only ${vocabKeys.length} vocab pills (need >= ${MIN_VOCAB_TERMS})`);
  }
  for (const key of vocabKeys) {
    const entry = vocab[key];
    if (!entry || typeof entry.term !== 'string' || typeof entry.meaning !== 'string' || !entry.meaning.trim()) {
      errors.push(`${label}: Vocab term "${key}" missing term or meaning`);
    }
  }

  if (!Array.isArray(episode.blocks)) {
    errors.push(`${label}: Missing blocks array`);
    return errors;
  }

  let narrativeCount = 0;
  let quoteCount = 0;
  let historicalCount = 0;
  let reflectionCount = 0;

  for (let i = 0; i < episode.blocks.length; i += 1) {
    const block = episode.blocks[i];
    if (!block || typeof block !== 'object') {
      errors.push(`${label} block #${i + 1}: Invalid block`);
      continue;
    }

    if (block.type === 'narrative') {
      narrativeCount += 1;
      if (typeof block.text !== 'string' || !block.text.trim()) {
        errors.push(`${label} block #${i + 1}: Empty narrative text`);
      } else {
        for (const match of block.text.matchAll(/\{\{term:([^}]+)\}\}/g)) {
          const termKey = match[1].trim();
          if (!vocab[termKey]) {
            errors.push(`${label}: Narrative references unknown vocab token "{{term:${termKey}}}"`);
          }
        }
      }
    } else if (block.type === 'quote') {
      quoteCount += 1;
      if (typeof block.verseRef !== 'string' || !block.verseRef.trim()) {
        errors.push(`${label} block #${i + 1}: Quote missing verseRef`);
      }
      if (typeof block.text !== 'string' || !block.text.trim()) {
        errors.push(`${label} block #${i + 1}: Empty quote text`);
      }
    } else if (block.type === 'historical') {
      historicalCount += 1;
      if (typeof block.title !== 'string' || !block.title.trim()) {
        errors.push(`${label} block #${i + 1}: Historical snapshot missing title`);
      }
      if (typeof block.text !== 'string' || !block.text.trim()) {
        errors.push(`${label} block #${i + 1}: Historical snapshot empty text`);
      }
    } else if (block.type === 'reflection') {
      reflectionCount += 1;
      if (typeof block.prompt !== 'string' || !block.prompt.trim()) {
        errors.push(`${label} block #${i + 1}: Reflection missing prompt`);
      }
      if (typeof block.encouragement !== 'string' || !block.encouragement.trim()) {
        errors.push(`${label} block #${i + 1}: Reflection missing encouragement`);
      }
    } else {
      errors.push(`${label} block #${i + 1}: Unknown block type "${block.type}"`);
    }

    // Disallow stray {{term:...}} tokens outside narrative blocks
    if (block.type !== 'narrative' && JSON.stringify(block).includes('{{term:')) {
      errors.push(`${label} block #${i + 1}: Stray {{term:...}} token inside ${block.type} block`);
    }
  }

  const wordCount = countEpisodeWords(episode);
  if (wordCount < MIN_EPISODE_WORDS) {
    errors.push(`${label}: Word count ${wordCount} < ${MIN_EPISODE_WORDS}`);
  }
  if (narrativeCount < MIN_NARRATIVE_BLOCKS) {
    errors.push(`${label}: Only ${narrativeCount} narrative blocks (need >= ${MIN_NARRATIVE_BLOCKS})`);
  }
  if (quoteCount < MIN_QUOTE_BLOCKS) {
    errors.push(`${label}: Only ${quoteCount} quote blocks (need >= ${MIN_QUOTE_BLOCKS})`);
  }
  if (historicalCount < MIN_HISTORICAL_BLOCKS) {
    errors.push(`${label}: Only ${historicalCount} historical block(s) (need >= ${MIN_HISTORICAL_BLOCKS})`);
  }
  if (reflectionCount < MIN_REFLECTION_BLOCKS) {
    errors.push(`${label}: Only ${reflectionCount} reflection block(s) (need >= ${MIN_REFLECTION_BLOCKS})`);
  }

  return errors;
}

/**
 * Validates an entire Surah JSON file against its Quran metadata.
 */
export function validateSurah(surahData, meta) {
  const errors = [];
  if (!surahData || typeof surahData !== 'object') {
    return ['Surah JSON is not an object'];
  }
  if (surahData.surahNumber !== meta.number) {
    errors.push(`surahNumber mismatch: expected ${meta.number}, got ${surahData.surahNumber}`);
  }
  if (surahData.totalVerses !== meta.numberOfAyahs) {
    errors.push(`totalVerses mismatch: expected ${meta.numberOfAyahs}, got ${surahData.totalVerses}`);
  }
  if (!VALID_SCENES.has(surahData.scene)) {
    errors.push(`Invalid surah scene "${surahData.scene}"`);
  }
  if (!Array.isArray(surahData.tags) || surahData.tags.length === 0) {
    errors.push('Missing tags array');
  } else {
    for (const tag of surahData.tags) {
      if (!VALID_TAGS.has(tag)) errors.push(`Invalid tag "${tag}"`);
    }
  }
  if (!Array.isArray(surahData.episodes) || surahData.episodes.length === 0) {
    errors.push('No episodes found');
    return errors;
  }

  // Check continuous 1..totalVerses coverage with zero gaps or overlaps
  let expectedStart = 1;
  for (let i = 0; i < surahData.episodes.length; i += 1) {
    const ep = surahData.episodes[i];
    if (ep.episodeNumber !== i + 1) {
      errors.push(`Episode numbering broken at index ${i}: expected ${i + 1}, got ${ep.episodeNumber}`);
    }
    const range = parseVerseRange(ep.verseRange, meta.number);
    if (range) {
      if (range.start !== expectedStart) {
        errors.push(
          `Verse coverage gap/overlap before Ep ${ep.episodeNumber}: expected verse ${expectedStart}, got ${range.start} ("${ep.verseRange}")`,
        );
      }
      expectedStart = range.end + 1;
    }
    errors.push(...validateEpisode(ep, meta.number));
  }

  if (expectedStart - 1 !== meta.numberOfAyahs) {
    errors.push(
      `Incomplete verse coverage: ends at verse ${expectedStart - 1}, expected ${meta.numberOfAyahs}`,
    );
  }

  return errors;
}

function parseCliArgs(argv) {
  let start = 1;
  let end = 114;
  for (const arg of argv) {
    if (arg.startsWith('--start=')) start = Number(arg.slice(8)) || 1;
    else if (arg.startsWith('--end=')) end = Number(arg.slice(6)) || 114;
  }
  return { start: Math.max(1, start), end: Math.min(114, end) };
}

function runCli() {
  const { start, end } = parseCliArgs(process.argv.slice(2));
  const metaFile = JSON.parse(fs.readFileSync(META_PATH, 'utf8'));

  let checked = 0;
  let passed = 0;
  let failed = 0;
  let missing = 0;

  console.log(`Validating Quran Stories (Surahs ${start}–${end})...\n`);

  for (let n = start; n <= end; n += 1) {
    const meta = metaFile.surahs[n - 1];
    const filePath = path.join(STORIES_DIR, `surah_${String(n).padStart(3, '0')}.json`);
    if (!fs.existsSync(filePath)) {
      missing += 1;
      continue;
    }
    checked += 1;
    let parsed;
    try {
      parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (err) {
      failed += 1;
      console.log(`✗ Surah ${n} (${meta.englishName}): Invalid JSON — ${err.message}`);
      continue;
    }

    const errors = validateSurah(parsed, meta);
    if (errors.length === 0) {
      passed += 1;
      const wordCounts = parsed.episodes.map((e) => countEpisodeWords(e));
      const minW = Math.min(...wordCounts);
      const maxW = Math.max(...wordCounts);
      console.log(
        `✓ Surah ${n} (${meta.englishName}): PASS — ${parsed.episodes.length} ep(s), ${meta.numberOfAyahs}/${meta.numberOfAyahs} verses, ${minW}–${maxW} words/ep`,
      );
    } else {
      failed += 1;
      console.log(`✗ Surah ${n} (${meta.englishName}): FAIL (${errors.length} issue(s))`);
      for (const e of errors.slice(0, 12)) {
        console.log(`    - ${e}`);
      }
      if (errors.length > 12) {
        console.log(`    ...and ${errors.length - 12} more issue(s)`);
      }
    }
  }

  console.log(
    `\nSummary: ${checked} checked | ${passed} passed | ${failed} failed | ${missing} not yet generated`,
  );

  if (failed > 0 || checked === 0) {
    process.exit(1);
  }
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  runCli();
}
