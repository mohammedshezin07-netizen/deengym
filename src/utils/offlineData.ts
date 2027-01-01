export interface SurahMeta {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  revelationType: string;
  numberOfAyahs: number;
  startPage: number;
  startJuz: number;
  juzs: number[];
}

export interface JuzStart {
  juz: number;
  surah: number;
  ayah: number;
  page: number;
}

export interface QuranMetaFile {
  source: string;
  totalSurahs: number;
  totalPages: number;
  surahs: SurahMeta[];
  juzStarts: JuzStart[];
}

export interface SurahContent {
  n: number;
  ar: string[];
  en: string[];
  simple: string[];
  juz: number[];
  page: number[];
}

export interface QuranFullFile {
  source: string;
  surahs: SurahContent[];
}

export interface DuaItem {
  id: string;
  title: string;
  arabic: string;
  transliteration: string;
  translation: string;
  reference: string;
  benefits: string;
  targetCount: number;
}

export interface DuaCategory {
  id: string;
  segment: string;
  name: string;
  duas: DuaItem[];
}

export interface HisnDuasFile {
  source: string;
  categories: DuaCategory[];
  morningAdhkar: DuaItem[];
  eveningAdhkar: DuaItem[];
}

let metaCache: QuranMetaFile | null = null;
let fullCache: QuranFullFile | null = null;
let duasCache: HisnDuasFile | null = null;

export async function loadQuranMeta(): Promise<QuranMetaFile> {
  if (metaCache) return metaCache;
  const res = await fetch('/data/quran-meta.json');
  if (!res.ok) throw new Error('Failed to load offline Quran metadata.');
  metaCache = (await res.json()) as QuranMetaFile;
  return metaCache;
}

export async function loadQuranFull(): Promise<QuranFullFile> {
  if (fullCache) return fullCache;
  const res = await fetch('/data/quran-full.json');
  if (!res.ok) throw new Error('Failed to load offline Quran dataset.');
  fullCache = (await res.json()) as QuranFullFile;
  return fullCache;
}

export async function loadHisnDuas(): Promise<HisnDuasFile> {
  if (duasCache) return duasCache;
  const res = await fetch('/data/hisn-duas.json');
  if (!res.ok) throw new Error('Failed to load offline Duas & Adhkar dataset.');
  duasCache = (await res.json()) as HisnDuasFile;
  return duasCache;
}
