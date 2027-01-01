import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { loadQuranFull, type SurahContent } from './offlineData';
import { getLocalDateKey } from './dates';

const SUBTITLES_CACHE_NAME = 'deen-quran-subtitles-v1';
const SUBTITLES_META_KEY = 'deen_quran_subtitles_meta_v1';
const SUBTITLES_DIR = 'subtitles';

export interface SavedSubtitleInfo {
  surah: number;
  bytes: number;
  ayahs: number;
  savedAt: string;
}

type SubtitleMetaMap = Record<string, SavedSubtitleInfo>;

function pad3(n: number): string {
  return String(n).padStart(3, '0');
}

function getSubtitleFilePath(surah: number): string {
  return `${SUBTITLES_DIR}/surah_${pad3(surah)}.json`;
}

function getSubtitleCacheUrl(surah: number): string {
  return `https://local.deengym.app/subtitles/surah_${pad3(surah)}.json`;
}

function readMeta(): SubtitleMetaMap {
  try {
    const raw = window.localStorage.getItem(SUBTITLES_META_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return typeof parsed === 'object' && parsed !== null ? (parsed as SubtitleMetaMap) : {};
  } catch {
    return {};
  }
}

function writeMeta(map: SubtitleMetaMap): void {
  try {
    window.localStorage.setItem(SUBTITLES_META_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota errors cleanly
  }
}

export function isSurahSubtitlesSaved(surah: number): boolean {
  const meta = readMeta();
  return Boolean(meta[String(surah)]);
}

export function getSavedSubtitlesSet(): Set<number> {
  const meta = readMeta();
  const set = new Set<number>();
  for (const val of Object.values(meta)) {
    if (val && typeof val.surah === 'number') set.add(val.surah);
  }
  return set;
}

export interface SubtitleCacheUsage {
  savedCount: number;
  totalBytes: number;
}

export function getSubtitleCacheUsage(): SubtitleCacheUsage {
  const meta = readMeta();
  let savedCount = 0;
  let totalBytes = 0;
  for (const entry of Object.values(meta)) {
    if (!entry || typeof entry.bytes !== 'number') continue;
    savedCount += 1;
    totalBytes += entry.bytes;
  }
  return { savedCount, totalBytes };
}

async function persistSurahPayload(surah: number, payload: SurahContent): Promise<number> {
  const jsonText = JSON.stringify(payload);
  const bytes = new Blob([jsonText]).size;

  if (Capacitor.isNativePlatform()) {
    try {
      await Filesystem.writeFile({
        path: getSubtitleFilePath(surah),
        data: jsonText,
        directory: Directory.Data,
        encoding: Encoding.UTF8,
        recursive: true,
      });
    } catch {
      // Fall back to Cache API if Filesystem write fails
    }
  }

  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(SUBTITLES_CACHE_NAME);
      await cache.put(
        getSubtitleCacheUrl(surah),
        new Response(jsonText, { headers: { 'Content-Type': 'application/json' } }),
      );
    } catch {
      // Ignore Cache API errors cleanly
    }
  }

  return bytes;
}

/**
 * Permanently caches a single Surah's Arabic text, English & Simple English translations,
 * plus Juz/Page sync metadata in Directory.Data/subtitles (Android) and Cache API (web).
 */
export async function cacheSurahSubtitles(surah: number): Promise<SavedSubtitleInfo> {
  const full = await loadQuranFull();
  const entry = full.surahs.find((s) => s.n === surah);
  if (!entry) {
    throw new Error(`Surah ${surah} content not found.`);
  }
  const bytes = await persistSurahPayload(surah, entry);
  const info: SavedSubtitleInfo = {
    surah,
    bytes,
    ayahs: entry.ar.length,
    savedAt: getLocalDateKey(),
  };
  const meta = readMeta();
  meta[String(surah)] = info;
  writeMeta(meta);
  return info;
}

/**
 * Loads a Surah's cached subtitles & sync metadata from persistent local storage first.
 */
export async function readCachedSurahSubtitles(surah: number): Promise<SurahContent | null> {
  if (Capacitor.isNativePlatform()) {
    try {
      const file = await Filesystem.readFile({
        path: getSubtitleFilePath(surah),
        directory: Directory.Data,
        encoding: Encoding.UTF8,
      });
      if (typeof file.data === 'string' && file.data.length > 0) {
        return JSON.parse(file.data) as SurahContent;
      }
    } catch {
      // Fall through to Cache API
    }
  }

  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(SUBTITLES_CACHE_NAME);
      const match = await cache.match(getSubtitleCacheUrl(surah));
      if (match) {
        return (await match.json()) as SurahContent;
      }
    } catch {
      // Ignore
    }
  }

  return null;
}

/**
 * Downloads & saves all 114 Surahs' subtitles, translations, and sync metadata permanently.
 * Skips already-saved Surahs and supports cancellation cleanly via AbortSignal.
 */
export async function downloadAllSubtitles(
  totalSurahs = 114,
  onProgress?: (completed: number, total: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  const full = await loadQuranFull();
  const meta = readMeta();
  let completed = 0;

  for (let n = 1; n <= totalSurahs; n += 1) {
    if (signal?.aborted) break;
    if (meta[String(n)]) {
      completed += 1;
      onProgress?.(completed, totalSurahs);
      continue;
    }
    const entry = full.surahs.find((s) => s.n === n);
    if (entry) {
      const bytes = await persistSurahPayload(n, entry);
      meta[String(n)] = {
        surah: n,
        bytes,
        ayahs: entry.ar.length,
        savedAt: getLocalDateKey(),
      };
      // Write metadata in small chunks so interrupted runs keep saved progress
      if (n % 10 === 0 || n === totalSurahs) {
        writeMeta(meta);
      }
    }
    completed += 1;
    onProgress?.(completed, totalSurahs);
  }
  writeMeta(meta);
}

export async function clearAllSubtitles(): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    try {
      await Filesystem.rmdir({
        path: SUBTITLES_DIR,
        directory: Directory.Data,
        recursive: true,
      });
    } catch {
      // Directory may not exist yet
    }
  }

  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      await window.caches.delete(SUBTITLES_CACHE_NAME);
    } catch {
      // Ignore
    }
  }

  try {
    window.localStorage.removeItem(SUBTITLES_META_KEY);
  } catch {
    // Ignore
  }
}
