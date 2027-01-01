import { useSyncExternalStore } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { loadQuranMeta } from './offlineData';
import {
  clearAllAudioCache,
  clearReciterAudioCache,
  downloadSurahAudio,
  getDownloadedSurahsForReciter,
  getReciterById,
} from './quranAudio';
import {
  clearAllSubtitles,
  downloadAllSubtitles,
  getSubtitleCacheUsage,
} from './quranSubtitles';

interface DownloadForegroundBridge {
  start(opts: { title: string; text: string; progress: number; max: number }): Promise<void>;
  update(opts: { title: string; text: string; progress: number; max: number }): Promise<void>;
  stop(): Promise<void>;
}

const DownloadForeground = registerPlugin<DownloadForegroundBridge>('DownloadForeground');

export interface OfflineDownloadSnapshot {
  audioRunning: boolean;
  audioPaused: boolean;
  audioReciterId: string | null;
  audioCompleted: number;
  audioTotal: number;
  audioActiveSurah: number | null;
  subRunning: boolean;
  subCompleted: number;
  subTotal: number;
  notice: string | null;
  /** Bumps whenever cached files change so headers & Surah rows refresh immediately. */
  revision: number;
}

type Listener = () => void;

const listeners = new Set<Listener>();
let audioAbort: AbortController | null = null;

let snapshot: OfflineDownloadSnapshot = {
  audioRunning: false,
  audioPaused: false,
  audioReciterId: null,
  audioCompleted: 0,
  audioTotal: 114,
  audioActiveSurah: null,
  subRunning: false,
  subCompleted: 0,
  subTotal: 114,
  notice: null,
  revision: 0,
};

function emit(patch: Partial<OfflineDownloadSnapshot>): void {
  snapshot = { ...snapshot, ...patch };
  for (const listener of listeners) {
    listener();
  }
}

export function bumpOfflineRevision(): void {
  emit({ revision: snapshot.revision + 1 });
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): OfflineDownloadSnapshot {
  return snapshot;
}

/**
 * Lightweight React hook backed by module-level singleton state.
 * Subscribing/unsubscribing across tab switches or sheet closes NEVER stops or resets downloads.
 */
export function useOfflineDownloads(): OfflineDownloadSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

async function nativeStart(title: string, text: string, progress: number, max: number): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await DownloadForeground.start({ title, text, progress, max });
  } catch {
    // Safe fallback
  }
}

async function nativeUpdate(title: string, text: string, progress: number, max: number): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await DownloadForeground.update({ title, text, progress, max });
  } catch {
    // Safe fallback
  }
}

async function nativeStop(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await DownloadForeground.stop();
  } catch {
    // Safe fallback
  }
}

function isAbortError(err: unknown): boolean {
  if (err instanceof Error) {
    if (err.name === 'AbortError') return true;
    const msg = err.message.toLowerCase();
    return msg.includes('paused') || msg.includes('aborted') || msg.includes('cancelled');
  }
  return false;
}

export async function startAudioBatchDownload(reciterId: string): Promise<void> {
  if (snapshot.audioRunning) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    emit({ notice: 'Connect once to download for offline use.' });
    return;
  }

  let surahs: { number: number; numberOfAyahs: number }[] = [];
  try {
    const meta = await loadQuranMeta();
    surahs = meta.surahs;
  } catch {
    emit({ notice: 'Unable to load Quran metadata.' });
    return;
  }

  const total = surahs.length || 114;
  const existing = getDownloadedSurahsForReciter(reciterId);
  const reciter = getReciterById(reciterId);
  const ctrl = new AbortController();
  audioAbort = ctrl;

  emit({
    audioRunning: true,
    audioPaused: false,
    audioReciterId: reciterId,
    audioCompleted: existing.size,
    audioTotal: total,
    audioActiveSurah: null,
    notice: null,
  });

  await nativeStart(
    'Downloading Quran Audio',
    `${reciter.shortName} — ${existing.size} / ${total} Surahs`,
    existing.size,
    total,
  );

  let completed = 0;

  try {
    for (const s of surahs) {
      if (ctrl.signal.aborted) break;
      if (existing.has(s.number)) {
        completed += 1;
        emit({ audioCompleted: completed, audioActiveSurah: null });
        continue;
      }

      emit({ audioCompleted: completed, audioActiveSurah: s.number });
      await nativeUpdate(
        'Downloading Quran Audio',
        `${reciter.shortName} — ${completed} / ${total} Surahs (Surah ${s.number})`,
        completed,
        total,
      );

      // Resilience: up to 3 automatic attempts per Surah on transient network hiccups
      let lastErr: unknown = null;
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        if (ctrl.signal.aborted) break;
        try {
          await downloadSurahAudio(reciterId, s.number, s.numberOfAyahs, undefined, ctrl.signal);
          lastErr = null;
          break;
        } catch (err) {
          if (ctrl.signal.aborted || isAbortError(err)) {
            lastErr = err;
            break;
          }
          lastErr = err;
          if (attempt < 3) {
            await new Promise((r) => window.setTimeout(r, 900 * attempt));
          }
        }
      }

      if (ctrl.signal.aborted || isAbortError(lastErr)) {
        break;
      }
      if (lastErr) {
        throw lastErr;
      }

      completed += 1;
      emit({
        audioCompleted: completed,
        audioActiveSurah: null,
        revision: snapshot.revision + 1,
      });
      await nativeUpdate(
        'Downloading Quran Audio',
        `${reciter.shortName} — ${completed} / ${total} Surahs`,
        completed,
        total,
      );
    }

    if (ctrl.signal.aborted) {
      emit({
        audioPaused: true,
        notice: `Paused at ${completed}/${total}. Tap Resume anytime.`,
      });
    } else if (completed >= total) {
      emit({
        audioPaused: false,
        notice: `All ${total} Surahs audio saved for ${reciter.shortName}.`,
      });
    }
  } catch (err) {
    emit({
      audioPaused: true,
      notice:
        err instanceof Error
          ? `${err.message} — paused at ${completed}/${total}.`
          : 'Connection lost — paused safely. Tap Resume when online.',
    });
  } finally {
    audioAbort = null;
    emit({
      audioRunning: false,
      audioActiveSurah: null,
      revision: snapshot.revision + 1,
    });
    if (!snapshot.subRunning) {
      await nativeStop();
    }
  }
}

export function pauseAudioBatchDownload(): void {
  if (!audioAbort) return;
  audioAbort.abort();
  emit({ audioPaused: true });
}

export async function startSubtitlesBatchDownload(): Promise<void> {
  if (snapshot.subRunning) return;
  const initialCount = getSubtitleCacheUsage().savedCount;

  emit({
    subRunning: true,
    subCompleted: initialCount,
    subTotal: 114,
    notice: null,
  });

  if (!snapshot.audioRunning) {
    await nativeStart(
      'Saving Quran Subtitles',
      `0 / 114 Surahs`,
      initialCount,
      114,
    );
  }

  try {
    await downloadAllSubtitles(
      114,
      (done, total) => {
        emit({ subCompleted: done, subTotal: total });
      },
    );
    emit({
      notice: 'All 114 Surahs subtitles & sync data saved offline.',
      revision: snapshot.revision + 1,
    });
  } catch {
    emit({ notice: 'Could not finish subtitle download.' });
  } finally {
    emit({
      subRunning: false,
      revision: snapshot.revision + 1,
    });
    if (!snapshot.audioRunning) {
      await nativeStop();
    }
  }
}

export async function clearReciterAudioAndRefresh(reciterId: string): Promise<void> {
  await clearReciterAudioCache(reciterId);
  const reciter = getReciterById(reciterId);
  emit({
    audioPaused: false,
    audioCompleted: 0,
    notice: `Cleared ${reciter.shortName} audio.`,
    revision: snapshot.revision + 1,
  });
}

export async function clearAllAudioAndRefresh(): Promise<void> {
  await clearAllAudioCache();
  emit({
    audioPaused: false,
    audioCompleted: 0,
    notice: 'Cleared all offline audio.',
    revision: snapshot.revision + 1,
  });
}

export async function clearSubtitlesAndRefresh(): Promise<void> {
  await clearAllSubtitles();
  emit({
    subCompleted: 0,
    notice: 'Cleared offline subtitles.',
    revision: snapshot.revision + 1,
  });
}
