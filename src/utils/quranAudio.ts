import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { getLocalDateKey } from './dates';

const AUDIO_CACHE_NAME = 'deen-quran-audio-v2';
const AUDIO_DIR = 'audio';
const META_STORAGE_KEY = 'deen_quran_audio_meta_v3';

export interface ReciterInfo {
  id: string;
  name: string;
  shortName: string;
  style: string;
  folder: string;
  bitrateLabel: string;
}

/**
 * Highest available EveryAyah ayah-by-ayah bitrates (all verified live: HTTP 200, ACAO: *).
 */
export const RECITERS: ReciterInfo[] = [
  {
    id: 'alafasy',
    name: 'Mishary Rashid Alafasy',
    shortName: 'Alafasy',
    style: 'Murattal',
    folder: 'Alafasy_128kbps',
    bitrateLabel: '128 kbps',
  },
  {
    id: 'abdulbasit',
    name: "Abdul Basit 'Abd us-Samad",
    shortName: 'Abdul Basit',
    style: 'Murattal',
    folder: 'Abdul_Basit_Murattal_192kbps',
    bitrateLabel: '192 kbps',
  },
  {
    id: 'husary',
    name: 'Mahmoud Khalil Al-Husary',
    shortName: 'Al-Husary',
    style: 'Clear · Ideal for Hifz',
    folder: 'Husary_128kbps',
    bitrateLabel: '128 kbps',
  },
  {
    id: 'maher',
    name: 'Maher Al-Muaiqly',
    shortName: 'Al-Muaiqly',
    style: 'Murattal',
    folder: 'MaherAlMuaiqly128kbps',
    bitrateLabel: '128 kbps',
  },
  {
    id: 'shuraim',
    name: 'Saud Al-Shuraim',
    shortName: 'Al-Shuraim',
    style: 'Murattal',
    folder: 'Saood_ash-Shuraym_128kbps',
    bitrateLabel: '128 kbps',
  },
  {
    id: 'dosari',
    name: 'Yasser Al-Dosari',
    shortName: 'Al-Dosari',
    style: 'Murattal',
    folder: 'Yasser_Ad-Dussary_128kbps',
    bitrateLabel: '128 kbps',
  },
];

export const DEFAULT_RECITER_ID = 'alafasy';

export function getReciterById(id?: string): ReciterInfo {
  return RECITERS.find((r) => r.id === id) ?? RECITERS[0];
}

export interface DownloadedSurahInfo {
  key: string; // e.g., "alafasy-surah-001"
  reciterId: string;
  folder: string;
  surah: number;
  totalAyahs: number;
  bytes: number;
  downloadedAt: string;
}

type AudioMetaMap = Record<string, DownloadedSurahInfo>;

function pad3(n: number): string {
  return String(n).padStart(3, '0');
}

export function getSurahCacheKey(reciterId: string, surah: number): string {
  return `${reciterId}-surah-${pad3(surah)}`;
}

export function getAyahAudioUrl(reciterId: string, surah: number, ayah: number): string {
  const reciter = getReciterById(reciterId);
  return `https://everyayah.com/data/${reciter.folder}/${pad3(surah)}${pad3(ayah)}.mp3`;
}

function getAyahNativePath(reciterId: string, surah: number, ayah: number): string {
  const reciter = getReciterById(reciterId);
  return `${AUDIO_DIR}/${reciter.folder}/${pad3(surah)}${pad3(ayah)}.mp3`;
}

export function isCacheApiAvailable(): boolean {
  return typeof window !== 'undefined' && 'caches' in window;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const comma = res.indexOf(',');
      resolve(comma >= 0 ? res.slice(comma + 1) : res);
    };
    reader.onerror = () => reject(reader.error ?? new Error('Failed to encode audio blob.'));
    reader.readAsDataURL(blob);
  });
}

function readMetaMap(): AudioMetaMap {
  try {
    const raw = window.localStorage.getItem(META_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return typeof parsed === 'object' && parsed !== null ? (parsed as AudioMetaMap) : {};
  } catch {
    return {};
  }
}

function writeMetaMap(map: AudioMetaMap): void {
  try {
    window.localStorage.setItem(META_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function getDownloadedSurahsForReciter(
  reciterId: string,
): Map<number, DownloadedSurahInfo> {
  const reciter = getReciterById(reciterId);
  const map = new Map<number, DownloadedSurahInfo>();
  const raw = readMetaMap();
  for (const val of Object.values(raw)) {
    if (
      val &&
      val.reciterId === reciter.id &&
      val.folder === reciter.folder &&
      typeof val.surah === 'number'
    ) {
      map.set(val.surah, val);
    }
  }
  return map;
}

async function saveAyahBlobPermanently(
  reciterId: string,
  surah: number,
  ayah: number,
  blob: Blob,
  responseClone?: Response,
): Promise<void> {
  // Primary permanent storage on Android: Directory.Data/audio/... (never auto-cleared by OS)
  if (Capacitor.isNativePlatform()) {
    try {
      const base64 = await blobToBase64(blob);
      await Filesystem.writeFile({
        path: getAyahNativePath(reciterId, surah, ayah),
        data: base64,
        directory: Directory.Data,
        recursive: true,
      });
      return;
    } catch {
      // Fall through to Cache API if Filesystem write fails
    }
  }

  // Web / fallback storage: Cache API
  if (isCacheApiAvailable()) {
    const cache = await window.caches.open(AUDIO_CACHE_NAME);
    const url = getAyahAudioUrl(reciterId, surah, ayah);
    if (responseClone) {
      await cache.put(url, responseClone);
    } else {
      await cache.put(url, new Response(blob, { headers: { 'Content-Type': 'audio/mpeg' } }));
    }
  }
}

async function hasLocalAyah(reciterId: string, surah: number, ayah: number): Promise<number | null> {
  if (Capacitor.isNativePlatform()) {
    try {
      const st = await Filesystem.stat({
        path: getAyahNativePath(reciterId, surah, ayah),
        directory: Directory.Data,
      });
      if (st.size > 0) return st.size;
    } catch {
      // Not stored on native filesystem yet
    }
  }

  if (isCacheApiAvailable()) {
    try {
      const cache = await window.caches.open(AUDIO_CACHE_NAME);
      const existing = await cache.match(getAyahAudioUrl(reciterId, surah, ayah));
      if (existing) {
        const blob = await existing.clone().blob();
        if (blob.size > 0) return blob.size;
      }
    } catch {
      // Ignore
    }
  }
  return null;
}

const activeAutoCacheSet = new Set<string>();

/**
 * Quietly caches an individual ayah played while online so repeat offline plays work immediately.
 */
function autoCacheAyahInBackground(reciterId: string, surah: number, ayah: number): void {
  const key = `${reciterId}:${surah}:${ayah}`;
  if (activeAutoCacheSet.has(key)) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  activeAutoCacheSet.add(key);

  void (async () => {
    try {
      const existingSize = await hasLocalAyah(reciterId, surah, ayah);
      if (existingSize !== null) return;
      const res = await fetch(getAyahAudioUrl(reciterId, surah, ayah), { mode: 'cors' });
      if (!res.ok) return;
      const clone = res.clone();
      const blob = await res.blob();
      if (blob.size > 0) {
        await saveAyahBlobPermanently(reciterId, surah, ayah, blob, clone);
      }
    } catch {
      // Silent background caching
    } finally {
      activeAutoCacheSet.delete(key);
    }
  })();
}

export async function downloadSurahAudio(
  reciterId: string,
  surah: number,
  totalAyahs: number,
  onProgress?: (completed: number, total: number) => void,
  signal?: AbortSignal,
): Promise<DownloadedSurahInfo> {
  if (!Capacitor.isNativePlatform() && !isCacheApiAvailable()) {
    throw new Error('Offline audio caching is not supported in this browser.');
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Connect once to download for offline use.');
  }

  const reciter = getReciterById(reciterId);
  let completed = 0;
  let totalBytes = 0;
  const batchSize = 4;
  const newlySavedAyahs: number[] = [];

  try {
    for (let start = 1; start <= totalAyahs; start += batchSize) {
      if (signal?.aborted) {
        throw new Error('Download paused.');
      }

      const batch: number[] = [];
      for (let a = start; a < start + batchSize && a <= totalAyahs; a += 1) {
        batch.push(a);
      }

      await Promise.all(
        batch.map(async (ayah) => {
          const existingSize = await hasLocalAyah(reciter.id, surah, ayah);
          if (existingSize !== null) {
            totalBytes += existingSize;
            completed += 1;
            onProgress?.(completed, totalAyahs);
            return;
          }

          const url = getAyahAudioUrl(reciter.id, surah, ayah);
          let res: Response | null = null;
          let fetchErr: unknown = null;
          // Auto-retry up to 3 times per ayah file on brief network hiccups
          for (let attempt = 1; attempt <= 3; attempt += 1) {
            if (signal?.aborted) throw new Error('Download paused.');
            try {
              const candidate = await fetch(url, { signal, mode: 'cors' });
              if (!candidate.ok) {
                throw new Error(`Audio download failed for ${surah}:${ayah} (HTTP ${candidate.status})`);
              }
              res = candidate;
              fetchErr = null;
              break;
            } catch (err) {
              if (signal?.aborted) throw new Error('Download paused.');
              fetchErr = err;
              if (attempt < 3) {
                await new Promise((r) => window.setTimeout(r, 600 * attempt));
              }
            }
          }
          if (!res) {
            throw fetchErr instanceof Error
              ? fetchErr
              : new Error(`Audio download failed for ${surah}:${ayah}`);
          }
          const clone = res.clone();
          const blob = await res.blob();
          totalBytes += blob.size;
          await saveAyahBlobPermanently(reciter.id, surah, ayah, blob, clone);
          newlySavedAyahs.push(ayah);
          completed += 1;
          onProgress?.(completed, totalAyahs);
        }),
      );
    }
  } catch (err) {
    // Clean up orphaned partial files on hard error/cancel so incomplete Surahs aren't half-stored
    await Promise.all(
      newlySavedAyahs.map(async (ayah) => {
        if (Capacitor.isNativePlatform()) {
          await Filesystem.deleteFile({
            path: getAyahNativePath(reciter.id, surah, ayah),
            directory: Directory.Data,
          }).catch(() => {});
        }
        if (isCacheApiAvailable()) {
          const cache = await window.caches.open(AUDIO_CACHE_NAME).catch(() => null);
          await cache?.delete(getAyahAudioUrl(reciter.id, surah, ayah)).catch(() => false);
        }
      }),
    );
    throw err;
  }

  const key = getSurahCacheKey(reciter.id, surah);
  const info: DownloadedSurahInfo = {
    key,
    reciterId: reciter.id,
    folder: reciter.folder,
    surah,
    totalAyahs,
    bytes: totalBytes,
    downloadedAt: getLocalDateKey(),
  };
  const meta = readMetaMap();
  meta[key] = info;
  writeMetaMap(meta);
  return info;
}

/**
 * Sequentially downloads all 114 Surahs for the selected reciter.
 * Automatically skips already-downloaded Surahs so Pause / Resume is effortless.
 */
export async function downloadAllSurahsAudio(
  reciterId: string,
  surahs: { number: number; numberOfAyahs: number }[],
  onProgress?: (completedSurahs: number, totalSurahs: number, activeSurah: number | null) => void,
  signal?: AbortSignal,
): Promise<{ completed: number; total: number }> {
  const existing = getDownloadedSurahsForReciter(reciterId);
  const total = surahs.length;
  let completed = 0;

  for (const s of surahs) {
    if (signal?.aborted) break;
    if (existing.has(s.number)) {
      completed += 1;
      onProgress?.(completed, total, null);
      continue;
    }
    onProgress?.(completed, total, s.number);
    await downloadSurahAudio(reciterId, s.number, s.numberOfAyahs, undefined, signal);
    completed += 1;
    onProgress?.(completed, total, null);
  }
  return { completed, total };
}

export async function deleteSurahAudio(
  reciterId: string,
  surah: number,
  totalAyahs: number,
): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const ops: Promise<void>[] = [];
    for (let ayah = 1; ayah <= totalAyahs; ayah += 1) {
      ops.push(
        Filesystem.deleteFile({
          path: getAyahNativePath(reciterId, surah, ayah),
          directory: Directory.Data,
        }).catch(() => {}),
      );
    }
    await Promise.all(ops);
  }
  if (isCacheApiAvailable()) {
    const cache = await window.caches.open(AUDIO_CACHE_NAME);
    const deletions: Promise<boolean>[] = [];
    for (let ayah = 1; ayah <= totalAyahs; ayah += 1) {
      deletions.push(cache.delete(getAyahAudioUrl(reciterId, surah, ayah)));
    }
    await Promise.all(deletions);
  }
  const meta = readMetaMap();
  delete meta[getSurahCacheKey(reciterId, surah)];
  writeMetaMap(meta);
}

export async function clearReciterAudioCache(reciterId: string): Promise<void> {
  const reciter = getReciterById(reciterId);
  const meta = readMetaMap();
  const entriesToDelete = Object.values(meta).filter((e) => e.reciterId === reciterId);

  if (Capacitor.isNativePlatform()) {
    try {
      await Filesystem.rmdir({
        path: `${AUDIO_DIR}/${reciter.folder}`,
        directory: Directory.Data,
        recursive: true,
      });
    } catch {
      // Folder may not exist yet
    }
  }

  if (isCacheApiAvailable() && entriesToDelete.length > 0) {
    const cache = await window.caches.open(AUDIO_CACHE_NAME);
    const deletions: Promise<boolean>[] = [];
    for (const entry of entriesToDelete) {
      for (let ayah = 1; ayah <= entry.totalAyahs; ayah += 1) {
        deletions.push(cache.delete(getAyahAudioUrl(reciterId, entry.surah, ayah)));
      }
    }
    await Promise.all(deletions);
  }

  for (const entry of entriesToDelete) {
    delete meta[entry.key];
  }
  writeMetaMap(meta);
}

export interface AudioCacheUsage {
  totalBytes: number;
  totalSurahCount: number;
  reciterBytes: number;
  reciterSurahCount: number;
}

export function getAudioCacheUsage(reciterId: string): AudioCacheUsage {
  const reciter = getReciterById(reciterId);
  const meta = readMetaMap();
  let totalBytes = 0;
  let totalSurahCount = 0;
  let reciterBytes = 0;
  let reciterSurahCount = 0;

  for (const entry of Object.values(meta)) {
    if (!entry || typeof entry.bytes !== 'number') continue;
    totalBytes += entry.bytes;
    totalSurahCount += 1;
    if (entry.reciterId === reciter.id && entry.folder === reciter.folder) {
      reciterBytes += entry.bytes;
      reciterSurahCount += 1;
    }
  }

  return { totalBytes, totalSurahCount, reciterBytes, reciterSurahCount };
}

export async function clearAllAudioCache(): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    try {
      await Filesystem.rmdir({
        path: AUDIO_DIR,
        directory: Directory.Data,
        recursive: true,
      });
    } catch {
      // Folder may not exist yet
    }
  }

  if (isCacheApiAvailable()) {
    await Promise.all([
      window.caches.delete(AUDIO_CACHE_NAME),
      window.caches.delete('deen-quran-audio-v1'),
    ]);
  }
  try {
    window.localStorage.removeItem(META_STORAGE_KEY);
    window.localStorage.removeItem('deen_quran_audio_meta_v2');
    window.localStorage.removeItem('deen_quran_audio_meta_v1');
  } catch {
    // Ignore
  }
}

export interface PlayableAyahResult {
  src: string | null;
  isObjectUrl: boolean;
  cached: boolean;
}

export async function resolvePlayableAyahSrc(
  reciterId: string,
  surah: number,
  ayah: number,
): Promise<PlayableAyahResult> {
  // 1. Always check permanent Android Directory.Data first
  if (Capacitor.isNativePlatform()) {
    try {
      const path = getAyahNativePath(reciterId, surah, ayah);
      const st = await Filesystem.stat({ path, directory: Directory.Data });
      if (st.size > 0 && st.uri) {
        return {
          src: Capacitor.convertFileSrc(st.uri),
          isObjectUrl: false,
          cached: true,
        };
      }
    } catch {
      // Fall through to Cache API / online stream
    }
  }

  const url = getAyahAudioUrl(reciterId, surah, ayah);

  // 2. Check Cache API fallback
  if (isCacheApiAvailable()) {
    try {
      const cache = await window.caches.open(AUDIO_CACHE_NAME);
      const match = await cache.match(url);
      if (match) {
        const blob = await match.blob();
        return { src: URL.createObjectURL(blob), isObjectUrl: true, cached: true };
      }
    } catch {
      // Fall through to online stream check
    }
  }

  // 3. Offline & not downloaded yet -> caller shows toast
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { src: null, isObjectUrl: false, cached: false };
  }

  // 4. Online stream + quiet background cache for future offline play
  autoCacheAyahInBackground(reciterId, surah, ayah);
  return { src: url, isObjectUrl: false, cached: false };
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0.0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb < 0.1) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${mb.toFixed(1)} MB`;
}
