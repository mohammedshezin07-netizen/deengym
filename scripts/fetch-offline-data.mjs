import fs from 'node:fs/promises';
import path from 'node:path';

const OUT_DIR = path.resolve(process.cwd(), 'public', 'data');

async function fetchJson(url) {
  console.log(`Fetching ${url} ...`);
  const res = await fetch(url, { headers: { 'User-Agent': 'DeenAndDiscipline-Builder/1.0' } });
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: HTTP ${res.status}`);
  }
  return res.json();
}

function parseRepeatCount(dua) {
  const haystack = `${dua.benefits ?? ''} ${dua.translation ?? ''} ${dua.source ?? ''}`;
  const patterns = [
    /(?:recite|say|repeat)[^.]{0,30}?\b(100|34|33|10|7|4|3)\s*(?:times|x)\b/i,
    /\b(100|34|33|10|7|4|3)\s*(?:times|x)\b/i,
    /\b(three|four|seven|ten|hundred)\s+times\b/i,
  ];
  const wordMap = { three: 3, four: 4, seven: 7, ten: 10, hundred: 100 };
  for (const re of patterns) {
    const match = re.exec(haystack);
    if (match) {
      const raw = match[1].toLowerCase();
      if (raw in wordMap) return wordMap[raw];
      const num = Number(raw);
      if (Number.isFinite(num) && num >= 1 && num <= 100) return num;
    }
  }
  return 1;
}

async function buildQuranData() {
  const [arRes, enRes, simpleRes] = await Promise.all([
    fetchJson('https://api.alquran.cloud/v1/quran/quran-uthmani'),
    fetchJson('https://api.alquran.cloud/v1/quran/en.sahih'),
    fetchJson('https://api.alquran.cloud/v1/quran/en.itani'),
  ]);

  const arSurahs = arRes.data.surahs;
  const enSurahs = enRes.data.surahs;
  const simpleSurahs = simpleRes.data.surahs;

  if (arSurahs.length !== 114 || enSurahs.length !== 114 || simpleSurahs.length !== 114) {
    throw new Error('Expected 114 surahs in each Quran dataset');
  }

  const juzStarts = new Array(30).fill(null);
  const metaSurahs = [];
  const fullSurahs = [];

  for (let i = 0; i < 114; i += 1) {
    const ar = arSurahs[i];
    const en = enSurahs[i];
    const simple = simpleSurahs[i];

    if (ar.ayahs.length !== en.ayahs.length || ar.ayahs.length !== simple.ayahs.length) {
      throw new Error(`Ayah count mismatch in Surah ${ar.number}`);
    }

    const juzSet = new Set();
    const arTexts = [];
    const enTexts = [];
    const simpleTexts = [];
    const juzNums = [];
    const pageNums = [];

    for (let j = 0; j < ar.ayahs.length; j += 1) {
      const a = ar.ayahs[j];
      arTexts.push(a.text);
      enTexts.push(en.ayahs[j].text);
      simpleTexts.push(simple.ayahs[j].text);
      juzNums.push(a.juz);
      pageNums.push(a.page);
      juzSet.add(a.juz);

      if (a.juz >= 1 && a.juz <= 30 && juzStarts[a.juz - 1] === null) {
        juzStarts[a.juz - 1] = {
          juz: a.juz,
          surah: ar.number,
          ayah: a.numberInSurah,
          page: a.page,
        };
      }
    }

    metaSurahs.push({
      number: ar.number,
      name: ar.name,
      englishName: ar.englishName,
      englishNameTranslation: ar.englishNameTranslation,
      revelationType: ar.revelationType,
      numberOfAyahs: ar.ayahs.length,
      startPage: pageNums[0],
      startJuz: juzNums[0],
      juzs: Array.from(juzSet),
    });

    fullSurahs.push({
      n: ar.number,
      ar: arTexts,
      en: enTexts,
      simple: simpleTexts,
      juz: juzNums,
      page: pageNums,
    });
  }

  await fs.writeFile(
    path.join(OUT_DIR, 'quran-meta.json'),
    JSON.stringify({
      source: 'alquran.cloud (quran-uthmani, en.sahih, en.itani)',
      totalSurahs: 114,
      totalPages: 604,
      surahs: metaSurahs,
      juzStarts,
    }),
    'utf8',
  );

  await fs.writeFile(
    path.join(OUT_DIR, 'quran-full.json'),
    JSON.stringify({
      source: 'alquran.cloud (quran-uthmani, en.sahih, en.itani)',
      surahs: fullSurahs,
    }),
    'utf8',
  );

  console.log('Saved quran-meta.json and quran-full.json');
}

async function buildDuasData() {
  const raw = await fetchJson(
    'https://raw.githubusercontent.com/sehalhussain/Hadith-Dua-assets/main/duas-adhkar-hisnul-muslim.json',
  );

  const categories = [];
  const morningAdhkar = [];
  const eveningAdhkar = [];

  for (const segment of raw.segments ?? []) {
    for (const cat of segment.categories ?? []) {
      const items = [];
      for (const title of cat.titles ?? []) {
        for (const dua of title.duas ?? []) {
          if (!dua.arabic && !dua.translation) continue;
          const normalized = {
            id: `${cat.category_id}-${title.title_id}-${dua.id}`,
            title: title.title_name || cat.category_name,
            arabic: (dua.arabic ?? '').trim(),
            transliteration: (dua.latin ?? '').trim(),
            translation: (dua.translation ?? '').trim(),
            reference: (dua.source ?? '').trim(),
            benefits: dua.benefits ? String(dua.benefits).trim() : '',
            targetCount: parseRepeatCount(dua),
          };
          items.push(normalized);

          const titleLower = (title.title_name ?? '').toLowerCase();
          if (cat.category_id === 11 && titleLower.includes('morning')) {
            morningAdhkar.push(normalized);
          } else if (cat.category_id === 11 && titleLower.includes('evening')) {
            eveningAdhkar.push(normalized);
          }
        }
      }

      if (items.length > 0) {
        categories.push({
          id: String(cat.category_id),
          segment: segment.segment_name,
          name: cat.category_name,
          duas: items,
        });
      }
    }
  }

  await fs.writeFile(
    path.join(OUT_DIR, 'hisn-duas.json'),
    JSON.stringify({
      source: 'sehalhussain/Hadith-Dua-assets (Hisnul Muslim JSON)',
      categories,
      morningAdhkar,
      eveningAdhkar,
    }),
    'utf8',
  );

  console.log(
    `Saved hisn-duas.json (${categories.length} categories, ${morningAdhkar.length} morning adhkar, ${eveningAdhkar.length} evening adhkar)`,
  );
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  await Promise.all([buildQuranData(), buildDuasData()]);
  const files = await fs.readdir(OUT_DIR);
  for (const file of files) {
    const stat = await fs.stat(path.join(OUT_DIR, file));
    console.log(`  ${file}: ${(stat.size / 1024).toFixed(1)} KB`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
