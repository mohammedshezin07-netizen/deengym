import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const BOOKS_DIR = path.resolve(process.cwd(), 'public', 'data', 'books');
export const MIN_CHAPTER_WORDS = 1200;
export const EXPECTED_CHAPTER_COUNT = 5;
export const VALID_SCENES = new Set([
  'moon_stars',
  'ark_waves',
  'desert_sunset',
  'lantern_cave',
  'olive_tree',
  'makkah_hills',
  'open_book',
  'madinah_palms',
  'sinai_light',
  'zamzam_spring',
]);

export const EXPECTED_BOOKS = [
  { id: 'seerah-vol-1', filename: 'seerah-vol-1.json' },
  { id: 'seerah-vol-2', filename: 'seerah-vol-2.json' },
  { id: 'seerah-vol-3', filename: 'seerah-vol-3.json' },
  { id: 'seerah-vol-4', filename: 'seerah-vol-4.json' },
  { id: 'quran-story-book', filename: 'quran-story-book.json' },
];

export function countWords(text) {
  if (!text || typeof text !== 'string') return 0;
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function countChapterWords(chapter) {
  if (!chapter || !Array.isArray(chapter.pages)) return 0;
  let total = countWords(chapter.title) + countWords(chapter.subtitle);
  for (const page of chapter.pages) {
    total += countWords(page?.title);
    total += countWords(page?.body);
    if (page?.quoteBox) {
      total += countWords(page.quoteBox.text);
      total += countWords(page.quoteBox.source);
    }
  }
  return total;
}

export function validateChapter(chapter, expectedChapterNumber) {
  const errors = [];
  if (!chapter || typeof chapter !== 'object') {
    return [`Ch ${expectedChapterNumber}: Chapter is not an object`];
  }
  const label = `Ch ${expectedChapterNumber}`;

  if (chapter.chapterNumber !== expectedChapterNumber) {
    errors.push(`${label}: chapterNumber is ${chapter.chapterNumber}, expected ${expectedChapterNumber}`);
  }
  if (!chapter.title || !String(chapter.title).trim()) {
    errors.push(`${label}: Missing title`);
  }
  if (!VALID_SCENES.has(chapter.illustrationId)) {
    errors.push(`${label}: Invalid illustrationId "${chapter.illustrationId}"`);
  }
  if (!Array.isArray(chapter.pages) || chapter.pages.length < 5 || chapter.pages.length > 6) {
    errors.push(`${label}: Expected 5–6 pages, got ${Array.isArray(chapter.pages) ? chapter.pages.length : 0}`);
  }

  let quoteCount = 0;
  if (Array.isArray(chapter.pages)) {
    chapter.pages.forEach((p, idx) => {
      if (!p || typeof p !== 'object') {
        errors.push(`${label} p${idx + 1}: Not an object`);
        return;
      }
      if (p.pageNumber !== idx + 1) {
        errors.push(`${label} p${idx + 1}: pageNumber is ${p.pageNumber}, expected ${idx + 1}`);
      }
      if (!p.title || !String(p.title).trim()) {
        errors.push(`${label} p${idx + 1}: Missing page title`);
      }
      const pw = countWords(p.body);
      if (pw < 150) {
        errors.push(`${label} p${idx + 1}: Page body too short (${pw} words, need >= 150)`);
      }
      if (p.quoteBox) {
        if (!p.quoteBox.text?.trim() || !p.quoteBox.source?.trim()) {
          errors.push(`${label} p${idx + 1}: quoteBox missing text or source`);
        } else {
          quoteCount += 1;
        }
      }
    });
  }

  if (quoteCount < 2) {
    errors.push(`${label}: Only ${quoteCount} quoteBox(es) (need >= 2 authentic Quran/Hadith references)`);
  }

  const words = countChapterWords(chapter);
  if (words < MIN_CHAPTER_WORDS) {
    errors.push(`${label}: Word count ${words} < ${MIN_CHAPTER_WORDS}`);
  }

  if (!Array.isArray(chapter.quiz) || chapter.quiz.length !== 4) {
    errors.push(`${label}: Expected exactly 4 quiz questions, got ${Array.isArray(chapter.quiz) ? chapter.quiz.length : 0}`);
  } else {
    chapter.quiz.forEach((q, idx) => {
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

export function validateBook(book, expectedId) {
  const errors = [];
  if (!book || typeof book !== 'object') return ['Book is not an object'];
  if (book.id !== expectedId) errors.push(`id is "${book.id}", expected "${expectedId}"`);
  if (!book.title?.trim()) errors.push('Missing book title');
  if (!VALID_SCENES.has(book.coverScene)) errors.push(`Invalid coverScene "${book.coverScene}"`);
  if (!Array.isArray(book.chapters) || book.chapters.length !== EXPECTED_CHAPTER_COUNT) {
    errors.push(`Expected ${EXPECTED_CHAPTER_COUNT} chapters, got ${Array.isArray(book.chapters) ? book.chapters.length : 0}`);
  } else {
    book.chapters.forEach((ch, idx) => {
      errors.push(...validateChapter(ch, idx + 1));
    });
  }
  return errors;
}

function main() {
  let passed = 0;
  let failed = 0;
  let missing = 0;
  let totalWords = 0;

  console.log('Validating Full-Length Books (4 Books · 20 Chapters)...\n');

  for (const spec of EXPECTED_BOOKS) {
    const filePath = path.join(BOOKS_DIR, spec.filename);
    if (!fs.existsSync(filePath)) {
      console.log(`○ ${spec.filename}: NOT YET GENERATED`);
      missing += 1;
      continue;
    }
    try {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      const errors = validateBook(data, spec.id);
      if (errors.length === 0) {
        const chWords = data.chapters.map(countChapterWords);
        const bookTotal = chWords.reduce((a, b) => a + b, 0);
        totalWords += bookTotal;
        console.log(
          `✓ ${spec.filename} (${data.title}): PASS — ${data.chapters.length} ch, ${bookTotal} words (${Math.min(...chWords)}–${Math.max(...chWords)}/ch)`,
        );
        passed += 1;
      } else {
        console.error(`✗ ${spec.filename}: FAIL (${errors.length} issue(s))`);
        errors.slice(0, 6).forEach((e) => console.error(`   - ${e}`));
        failed += 1;
      }
    } catch (err) {
      console.error(`✗ ${spec.filename}: INVALID JSON (${err.message})`);
      failed += 1;
    }
  }

  console.log(
    `\nSummary: ${EXPECTED_BOOKS.length} books | ${passed} passed | ${failed} failed | ${missing} not yet generated | ${totalWords} total words`,
  );
  if (failed > 0 || missing > 0) process.exit(1);
}

const isMain = process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url;
if (isMain) main();
