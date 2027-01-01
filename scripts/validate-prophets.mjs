import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const PROPHETS_DIR = path.resolve(process.cwd(), 'public', 'data', 'prophets');
export const MIN_EPISODE_WORDS = 1150;
export const MIN_NARRATIVE_BLOCKS = 10;
export const MIN_QUOTE_BLOCKS = 2;

export const VALID_SCENES = new Set([
  'moon_stars',
  'ark_waves',
  'desert_sunset',
  'lantern_cave',
  'olive_tree',
  'makkah_hills',
  'open_book',
]);

export const PROPHET_EXPECTATIONS = [
  { number: 1, slug: 'adam', name: 'Adam (AS)', filename: 'prophet_01_adam.json', episodes: 4 },
  { number: 2, slug: 'idris', name: 'Idris (AS)', filename: 'prophet_02_idris.json', episodes: 2 },
  { number: 3, slug: 'nuh', name: 'Nuh (AS)', filename: 'prophet_03_nuh.json', episodes: 5 },
  { number: 4, slug: 'hud', name: 'Hud (AS)', filename: 'prophet_04_hud.json', episodes: 3 },
  { number: 5, slug: 'salih', name: 'Salih (AS)', filename: 'prophet_05_salih.json', episodes: 3 },
  { number: 6, slug: 'ibrahim', name: 'Ibrahim (AS)', filename: 'prophet_06_ibrahim.json', episodes: 7 },
  { number: 7, slug: 'lut', name: 'Lut (AS)', filename: 'prophet_07_lut.json', episodes: 3 },
  { number: 8, slug: 'ismail', name: 'Ismail (AS)', filename: 'prophet_08_ismail.json', episodes: 3 },
  { number: 9, slug: 'ishaq', name: 'Ishaq (AS)', filename: 'prophet_09_ishaq.json', episodes: 2 },
  { number: 10, slug: 'yaqub', name: "Ya'qub (AS)", filename: 'prophet_10_yaqub.json', episodes: 4 },
  { number: 11, slug: 'yusuf', name: 'Yusuf (AS)', filename: 'prophet_11_yusuf.json', episodes: 7 },
  { number: 12, slug: 'shuayb', name: "Shu'ayb (AS)", filename: 'prophet_12_shuayb.json', episodes: 3 },
  { number: 13, slug: 'ayyub', name: 'Ayyub (AS)', filename: 'prophet_13_ayyub.json', episodes: 3 },
  { number: 14, slug: 'dhulkifl', name: 'Dhul-Kifl (AS)', filename: 'prophet_14_dhulkifl.json', episodes: 2 },
  { number: 15, slug: 'musa', name: 'Musa (AS)', filename: 'prophet_15_musa.json', episodes: 10 },
  { number: 16, slug: 'harun', name: 'Harun (AS)', filename: 'prophet_16_harun.json', episodes: 3 },
  { number: 17, slug: 'dawud', name: 'Dawud (AS)', filename: 'prophet_17_dawud.json', episodes: 4 },
  { number: 18, slug: 'sulayman', name: 'Sulayman (AS)', filename: 'prophet_18_sulayman.json', episodes: 5 },
  { number: 19, slug: 'ilyas', name: 'Ilyas (AS)', filename: 'prophet_19_ilyas.json', episodes: 3 },
  { number: 20, slug: 'alyasa', name: 'Al-Yasa (AS)', filename: 'prophet_20_alyasa.json', episodes: 2 },
  { number: 21, slug: 'yunus', name: 'Yunus (AS)', filename: 'prophet_21_yunus.json', episodes: 4 },
  { number: 22, slug: 'zakariyya', name: 'Zakariyya (AS)', filename: 'prophet_22_zakariyya.json', episodes: 3 },
  { number: 23, slug: 'yahya', name: 'Yahya (AS)', filename: 'prophet_23_yahya.json', episodes: 3 },
  { number: 24, slug: 'isa', name: 'Isa (AS)', filename: 'prophet_24_isa.json', episodes: 6 },
  { number: 25, slug: 'muhammad', name: 'Muhammad (SAW)', filename: 'prophet_25_muhammad.json', episodes: 16 },
];

export function countWords(text) {
  if (!text || typeof text !== 'string') return 0;
  return text.replace(/\{\{term:([^}]+)\}\}/g, '$1').trim().split(/\s+/).filter(Boolean).length;
}

export function countEpisodeWords(ep) {
  if (!ep || !Array.isArray(ep.storyBlocks)) return 0;
  let total = countWords(ep.title);
  for (const b of ep.storyBlocks) {
    if (!b || typeof b !== 'object') continue;
    if (b.type === 'narrative') {
      total += countWords(b.text);
    } else if (b.type === 'quoteBox') {
      total += countWords(b.text) + countWords(b.note);
    } else if (b.type === 'reflection') {
      total += countWords(b.title) + countWords(b.prompt) + countWords(b.lesson);
    }
  }
  if (ep.duaOfTheProphet) {
    total += countWords(ep.duaOfTheProphet.meaning) + countWords(ep.duaOfTheProphet.context);
  }
  return total;
}

export function validateEpisode(ep, expectedEpNum, prophetName) {
  const errors = [];
  if (!ep || typeof ep !== 'object') {
    return [`${prophetName} Ep ${expectedEpNum}: Not an object`];
  }
  const label = `${prophetName} Ep ${expectedEpNum}`;

  if (ep.episodeNumber !== expectedEpNum) {
    errors.push(`${label}: episodeNumber is ${ep.episodeNumber}, expected ${expectedEpNum}`);
  }
  if (!ep.title?.trim()) errors.push(`${label}: Missing title`);
  if (!VALID_SCENES.has(ep.illustrationId)) {
    errors.push(`${label}: Invalid illustrationId "${ep.illustrationId}"`);
  }
  if (!Array.isArray(ep.keyQuranRefs) || ep.keyQuranRefs.length < 1) {
    errors.push(`${label}: Missing keyQuranRefs`);
  }

  const vocab = ep.vocab && typeof ep.vocab === 'object' ? ep.vocab : {};
  const vocabCount = Object.keys(vocab).length;
  if (vocabCount < 3) {
    errors.push(`${label}: Only ${vocabCount} vocab terms (need >= 3)`);
  }

  let narrativeCount = 0;
  let quoteCount = 0;
  let reflectionCount = 0;
  if (!Array.isArray(ep.storyBlocks)) {
    errors.push(`${label}: Missing storyBlocks array`);
  } else {
    ep.storyBlocks.forEach((b, idx) => {
      if (!b || typeof b !== 'object') {
        errors.push(`${label} block #${idx + 1}: Not an object`);
        return;
      }
      if (b.type === 'narrative') {
        if (!b.text?.trim()) {
          errors.push(`${label} block #${idx + 1}: Empty narrative text`);
        } else {
          narrativeCount += 1;
          const matches = b.text.matchAll(/\{\{term:([^}]+)\}\}/g);
          for (const m of matches) {
            const key = m[1].trim();
            if (!vocab[key]) {
              errors.push(`${label}: Narrative references unknown vocab token "{{term:${key}}}"`);
            }
          }
        }
      } else if (b.type === 'quoteBox') {
        if (!b.text?.trim() || !b.source?.trim()) {
          errors.push(`${label} block #${idx + 1}: quoteBox missing text or source`);
        } else {
          quoteCount += 1;
          if (b.text.includes('{{term:') || (b.note && b.note.includes('{{term:'))) {
            errors.push(`${label} block #${idx + 1}: Stray {{term:...}} in quoteBox`);
          }
        }
      } else if (b.type === 'reflection') {
        if (!b.prompt?.trim() || !b.lesson?.trim()) {
          errors.push(`${label} block #${idx + 1}: reflection missing prompt or lesson`);
        } else {
          reflectionCount += 1;
          if (
            b.prompt.includes('{{term:') ||
            b.lesson.includes('{{term:') ||
            (b.title && b.title.includes('{{term:'))
          ) {
            errors.push(`${label} block #${idx + 1}: Stray {{term:...}} in reflection`);
          }
        }
      } else {
        errors.push(`${label} block #${idx + 1}: Unknown block type "${b.type}"`);
      }
    });
  }

  if (narrativeCount < MIN_NARRATIVE_BLOCKS) {
    errors.push(`${label}: Only ${narrativeCount} narrative paragraphs (need >= ${MIN_NARRATIVE_BLOCKS})`);
  }
  if (quoteCount < MIN_QUOTE_BLOCKS) {
    errors.push(`${label}: Only ${quoteCount} quoteBox callout(s) (need >= ${MIN_QUOTE_BLOCKS})`);
  }
  if (reflectionCount < 1) {
    errors.push(`${label}: Missing reflection & life lesson block`);
  }

  const words = countEpisodeWords(ep);
  if (words < MIN_EPISODE_WORDS) {
    errors.push(`${label}: Word count ${words} < ${MIN_EPISODE_WORDS}`);
  }

  if (ep.duaOfTheProphet) {
    const d = ep.duaOfTheProphet;
    if (!d.arabic?.trim() || !d.transliteration?.trim() || !d.meaning?.trim()) {
      errors.push(`${label}: duaOfTheProphet missing arabic, transliteration, or meaning`);
    }
  }

  if (!Array.isArray(ep.quiz) || ep.quiz.length < 3 || ep.quiz.length > 4) {
    errors.push(
      `${label}: Expected 3–4 quiz questions, got ${Array.isArray(ep.quiz) ? ep.quiz.length : 0}`,
    );
  } else {
    ep.quiz.forEach((q, idx) => {
      if (!q?.question?.trim()) errors.push(`${label} Q${idx + 1}: Missing question`);
      if (!Array.isArray(q?.options) || q.options.length < 3 || q.options.length > 4) {
        errors.push(`${label} Q${idx + 1}: Expected 3–4 options`);
      }
      if (
        !Number.isInteger(q?.correctIndex) ||
        q.correctIndex < 0 ||
        !Array.isArray(q?.options) ||
        q.correctIndex >= q.options.length
      ) {
        errors.push(`${label} Q${idx + 1}: Invalid correctIndex ${q?.correctIndex}`);
      }
      if (!q?.explanation?.trim()) errors.push(`${label} Q${idx + 1}: Missing explanation`);
    });
  }

  return errors;
}

export function validateProphet(doc, expected) {
  const errors = [];
  if (!doc || typeof doc !== 'object') return ['Prophet document is not an object'];
  if (doc.number !== expected.number) errors.push(`number is ${doc.number}, expected ${expected.number}`);
  if (doc.slug !== expected.slug) errors.push(`slug is "${doc.slug}", expected "${expected.slug}"`);
  if (!VALID_SCENES.has(doc.coverScene)) errors.push(`Invalid coverScene "${doc.coverScene}"`);
  if (!Array.isArray(doc.episodes) || doc.episodes.length !== expected.episodes) {
    errors.push(
      `Expected ${expected.episodes} episodes, got ${Array.isArray(doc.episodes) ? doc.episodes.length : 0}`,
    );
  } else {
    doc.episodes.forEach((ep, idx) => {
      errors.push(...validateEpisode(ep, idx + 1, expected.name));
    });
  }
  return errors;
}

function parseCliArgs(argv) {
  let start = 1;
  let end = 25;
  for (const arg of argv) {
    if (arg.startsWith('--start=')) start = Number(arg.slice(8)) || 1;
    else if (arg.startsWith('--end=')) end = Number(arg.slice(6)) || 25;
  }
  return {
    start: Math.max(1, Math.min(25, start)),
    end: Math.max(1, Math.min(25, end)),
  };
}

function main() {
  const { start, end } = parseCliArgs(process.argv.slice(2));
  let checked = 0;
  let passed = 0;
  let failed = 0;
  let missing = 0;
  let totalEpisodes = 0;
  let totalWords = 0;
  let minWords = Infinity;
  let maxWords = 0;

  console.log(`Validating 25 Prophets Stories (#${start}–#${end})...\n`);

  for (const exp of PROPHET_EXPECTATIONS) {
    if (exp.number < start || exp.number > end) continue;
    checked += 1;
    const filePath = path.join(PROPHETS_DIR, exp.filename);
    if (!fs.existsSync(filePath)) {
      console.log(`○ #${exp.number} ${exp.name}: NOT YET GENERATED`);
      missing += 1;
      continue;
    }
    try {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      const errors = validateProphet(data, exp);
      if (errors.length === 0) {
        const epWords = data.episodes.map(countEpisodeWords);
        const sum = epWords.reduce((a, b) => a + b, 0);
        const pMin = Math.min(...epWords);
        const pMax = Math.max(...epWords);
        totalEpisodes += data.episodes.length;
        totalWords += sum;
        if (pMin < minWords) minWords = pMin;
        if (pMax > maxWords) maxWords = pMax;
        console.log(
          `✓ #${String(exp.number).padStart(2, '0')} ${exp.name}: PASS — ${data.episodes.length}/${exp.episodes} eps, ${sum.toLocaleString()} words (${pMin}–${pMax}/ep)`,
        );
        passed += 1;
      } else {
        console.error(`✗ #${exp.number} ${exp.name}: FAIL (${errors.length} issue(s))`);
        errors.slice(0, 6).forEach((e) => console.error(`   - ${e}`));
        failed += 1;
      }
    } catch (err) {
      console.error(`✗ #${exp.number} ${exp.name}: INVALID JSON (${err.message})`);
      failed += 1;
    }
  }

  const avg = totalEpisodes > 0 ? Math.round(totalWords / totalEpisodes) : 0;
  console.log(
    `\nSummary: ${checked} checked | ${passed} passed | ${failed} failed | ${missing} not yet generated`,
  );
  if (totalEpisodes > 0) {
    console.log(
      `Totals: ${totalEpisodes} episodes | ${totalWords.toLocaleString()} words | min ${minWords} · avg ${avg} · max ${maxWords} words/ep`,
    );
  }
  if (failed > 0 || missing > 0) process.exit(1);
}

const isMain = process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url;
if (isMain) main();
