import type { AyahRange, KhatamState } from '../db/database';
import type { QuranFullFile, QuranMetaFile } from './offlineData';

export const TOTAL_QURAN_AYAHS = 6236;
export const TOTAL_QURAN_SURAHS = 114;
export const TOTAL_QURAN_JUZ = 30;

/**
 * Merges overlapping or adjacent [start, end] inclusive Ayah ranges.
 * Guarantees ZERO double-counting and minimal IndexedDB footprint.
 */
export function mergeRanges(ranges: AyahRange[]): AyahRange[] {
  if (ranges.length <= 1) return ranges.map(([s, e]) => [s, e]);
  const sorted = ranges
    .map(([s, e]): AyahRange => (s <= e ? [s, e] : [e, s]))
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const out: AyahRange[] = [sorted[0]];
  for (let i = 1; i < sorted.length; i++) {
    const [s, e] = sorted[i];
    const last = out[out.length - 1];
    if (s <= last[1] + 1) {
      if (e > last[1]) last[1] = e;
    } else {
      out.push([s, e]);
    }
  }
  return out;
}

export function addAyahRange(
  existing: AyahRange[] | undefined,
  start: number,
  end: number,
): AyahRange[] {
  const s = Math.max(1, Math.min(start, end));
  const e = Math.max(1, Math.max(start, end));
  return mergeRanges([...(existing ?? []), [s, e]]);
}

export function removeAyahRange(
  existing: AyahRange[] | undefined,
  start: number,
  end: number,
): AyahRange[] {
  if (!existing || existing.length === 0) return [];
  const s = Math.min(start, end);
  const e = Math.max(start, end);
  const out: AyahRange[] = [];
  for (const [rs, re] of existing) {
    if (re < s || rs > e) {
      out.push([rs, re]);
    } else {
      if (rs < s) out.push([rs, s - 1]);
      if (re > e) out.push([e + 1, re]);
    }
  }
  return mergeRanges(out);
}

export function isAyahCompleted(
  existing: AyahRange[] | undefined,
  ayah: number,
): boolean {
  if (!existing) return false;
  for (const [s, e] of existing) {
    if (ayah >= s && ayah <= e) return true;
    if (ayah < s) return false;
  }
  return false;
}

export function countRangeAyahs(existing: AyahRange[] | undefined): number {
  if (!existing || existing.length === 0) return 0;
  let total = 0;
  for (const [s, e] of mergeRanges(existing)) {
    total += e - s + 1;
  }
  return total;
}

export type JuzStatus = 'done' | 'partial' | 'empty';

export interface KhatamProgressStats {
  completedAyahs: number;
  totalAyahs: number;
  completedSurahs: number;
  totalSurahs: number;
  completedJuzCount: number;
  juzStatuses: JuzStatus[]; // length 30, index 0 = Juz 1
  pct: number;
  currentJuz: number;
}

/**
 * Computes exact, zero-double-count Khatam progress across all Surahs / Ayahs / Juz.
 * Uses exact per-ayah Juz boundaries from `quran-full.json` when available; falls back
 * gracefully to proportional `meta.juzs` estimation before full data loads.
 */
export function computeKhatamStats(
  khatam: KhatamState,
  meta: QuranMetaFile | null,
  fullData?: QuranFullFile | null,
): KhatamProgressStats {
  const bySurah = khatam.completedBySurah ?? {};
  let completedAyahs = 0;
  let completedSurahs = 0;

  const totalSurahs = fullData?.surahs.length ?? meta?.totalSurahs ?? meta?.surahs.length ?? TOTAL_QURAN_SURAHS;
  const totalAyahs = meta
    ? meta.surahs.reduce((sum, s) => sum + s.numberOfAyahs, 0)
    : fullData
      ? fullData.surahs.reduce((sum, s) => sum + s.ar.length, 0)
      : TOTAL_QURAN_AYAHS;

  if (fullData) {
    for (const sc of fullData.surahs) {
      const sNum = sc.n;
      const len = sc.ar.length;
      const ranges = bySurah[sNum];
      if (!ranges || ranges.length === 0) continue;
      const cnt = Math.min(len, countRangeAyahs(ranges));
      completedAyahs += cnt;
      if (cnt >= len) completedSurahs += 1;
    }
  } else if (meta) {
    for (const s of meta.surahs) {
      const ranges = bySurah[s.number];
      if (!ranges || ranges.length === 0) continue;
      const cnt = Math.min(s.numberOfAyahs, countRangeAyahs(ranges));
      completedAyahs += cnt;
      if (cnt >= s.numberOfAyahs) completedSurahs += 1;
    }
  } else {
    for (const ranges of Object.values(bySurah)) {
      completedAyahs += countRangeAyahs(ranges);
    }
  }

  const juzStatuses: JuzStatus[] = new Array<JuzStatus>(TOTAL_QURAN_JUZ).fill('empty');
  if (fullData) {
    const juzTotals = new Array<number>(TOTAL_QURAN_JUZ).fill(0);
    const juzDone = new Array<number>(TOTAL_QURAN_JUZ).fill(0);

    for (const sc of fullData.surahs) {
      const ranges = mergeRanges(bySurah[sc.n] ?? []);
      const len = sc.juz.length;
      for (let i = 0; i < len; i += 1) {
        const j = sc.juz[i];
        if (j >= 1 && j <= TOTAL_QURAN_JUZ) {
          juzTotals[j - 1] += 1;
        }
      }
      for (const [rs, re] of ranges) {
        const lo = Math.max(1, rs);
        const hi = Math.min(len, re);
        for (let ayah = lo; ayah <= hi; ayah += 1) {
          const j = sc.juz[ayah - 1];
          if (j >= 1 && j <= TOTAL_QURAN_JUZ) {
            juzDone[j - 1] += 1;
          }
        }
      }
    }

    for (let i = 0; i < TOTAL_QURAN_JUZ; i += 1) {
      if (juzDone[i] === 0) juzStatuses[i] = 'empty';
      else if (juzTotals[i] > 0 && juzDone[i] >= juzTotals[i]) juzStatuses[i] = 'done';
      else juzStatuses[i] = 'partial';
    }
  } else if (meta) {
    const juzTotals = new Array<number>(TOTAL_QURAN_JUZ).fill(0);
    const juzDone = new Array<number>(TOTAL_QURAN_JUZ).fill(0);

    for (const s of meta.surahs) {
      const sCount = Math.min(s.numberOfAyahs, countRangeAyahs(bySurah[s.number]));
      const juzList = s.juzs && s.juzs.length > 0 ? s.juzs : [s.startJuz];
      const share = s.numberOfAyahs / juzList.length;
      const doneShare = sCount / juzList.length;
      for (const j of juzList) {
        if (j >= 1 && j <= TOTAL_QURAN_JUZ) {
          juzTotals[j - 1] += share;
          juzDone[j - 1] += doneShare;
        }
      }
    }

    for (let i = 0; i < TOTAL_QURAN_JUZ; i += 1) {
      if (juzDone[i] <= 0.01) juzStatuses[i] = 'empty';
      else if (juzTotals[i] > 0 && juzDone[i] >= juzTotals[i] - 0.5) juzStatuses[i] = 'done';
      else juzStatuses[i] = 'partial';
    }
  }

  const completedJuzCount = juzStatuses.filter((st) => st === 'done').length;
  const firstIncomplete = juzStatuses.findIndex((st) => st !== 'done');
  const currentJuz = firstIncomplete === -1 ? TOTAL_QURAN_JUZ : firstIncomplete + 1;
  const pct = Math.min(
    100,
    Math.round((completedAyahs / Math.max(1, totalAyahs)) * 100),
  );

  return {
    completedAyahs: Math.min(totalAyahs, completedAyahs),
    totalAyahs,
    completedSurahs,
    totalSurahs,
    completedJuzCount,
    juzStatuses,
    pct,
    currentJuz,
  };
}
