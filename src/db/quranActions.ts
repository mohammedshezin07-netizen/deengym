import { DEFAULT_QURAN_STATE, db, type QuranState } from './database';
import { getLocalDateKey } from '../utils/dates';

export async function ensureQuranStateRow(): Promise<QuranState> {
  const existing = await db.quranState.get('default');
  if (existing) {
    if (existing.khatmNumber === undefined || !existing.startedAt) {
      const patched: QuranState = {
        ...existing,
        khatmNumber: existing.khatmNumber ?? 1,
        startedAt: existing.startedAt ?? getLocalDateKey(),
      };
      await db.quranState.put(patched);
      return patched;
    }
    return existing;
  }

  const fresh: QuranState = {
    ...DEFAULT_QURAN_STATE,
    completedJuz: [],
    bookmarks: [],
    memorizedAyahs: [],
    memorizedSurahs: [],
    lastReadDate: getLocalDateKey(),
    khatmNumber: 1,
    startedAt: getLocalDateKey(),
  };
  await db.quranState.put(fresh);
  return fresh;
}

/**
 * Clears current 30-Juz checkmarks and restarts `startedAt` WITHOUT counting as a finished Khatam.
 */
export async function resetCurrentKhatam(): Promise<void> {
  const todayKey = getLocalDateKey();
  await db.transaction('rw', db.quranState, async () => {
    const row = await ensureQuranStateRow();
    await db.quranState.put({
      ...row,
      completedJuz: [],
      startedAt: todayKey,
    });
  });
}
