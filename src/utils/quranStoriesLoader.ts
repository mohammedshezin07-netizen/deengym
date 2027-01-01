import type {
  QuranStoryIndexFile,
  QuranStorySurah,
} from '../types/quranStories';

let indexCache: QuranStoryIndexFile | null = null;
const surahCache = new Map<number, QuranStorySurah>();

function pad3(n: number): string {
  return String(n).padStart(3, '0');
}

export function getQuranStoryEpisodeId(
  surahNumber: number,
  episodeNumber: number,
): string {
  return `s${pad3(surahNumber)}_e${episodeNumber}`;
}

export async function loadQuranStoriesIndex(): Promise<QuranStoryIndexFile> {
  if (indexCache) return indexCache;
  const res = await fetch('/data/quranStories/index.json');
  if (!res.ok) {
    throw new Error('Could not load offline Quran Stories index.');
  }
  indexCache = (await res.json()) as QuranStoryIndexFile;
  return indexCache;
}

export async function loadQuranStorySurah(
  surahNumber: number,
): Promise<QuranStorySurah> {
  const cached = surahCache.get(surahNumber);
  if (cached) return cached;
  const res = await fetch(`/data/quranStories/surah_${pad3(surahNumber)}.json`);
  if (!res.ok) {
    throw new Error(`Story for Surah ${surahNumber} is not yet bundled.`);
  }
  const data = (await res.json()) as QuranStorySurah;
  surahCache.set(surahNumber, data);
  return data;
}
