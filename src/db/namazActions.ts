import {
  db,
  type KhushuRating,
  type NamazLog,
  type NamazStatus,
  type PrayerTimingStatus,
} from './database';
import { FARD_PRAYERS, type FardPrayer } from '../constants/prayer';

export const NAFL_OPTIONS = ['Tahajjud', 'Ishraq', 'Duha', 'Witr'] as const;
export type NaflPrayerTag = (typeof NAFL_OPTIONS)[number];

/**
 * Helper to fetch the existing row for [date+prayer], collapsing any accidental duplicates gracefully.
 */
async function getPrayerRow(date: string, prayer: FardPrayer): Promise<NamazLog | undefined> {
  return db.namazLogs.where('[date+prayer]').equals([date, prayer]).first();
}

async function getDayRows(date: string): Promise<NamazLog[]> {
  return db.namazLogs.where('date').equals(date).toArray();
}

async function getDayMetaDefaults(date: string): Promise<{ isQasr: boolean; naflTags: string[] }> {
  const rows = await getDayRows(date);
  const isQasr = rows.some((row) => row.isQasr);
  const naflSet = new Set<string>();
  for (const row of rows) {
    for (const tag of row.naflTags ?? []) {
      naflSet.add(tag);
    }
  }
  return { isQasr, naflTags: Array.from(naflSet) };
}

/**
 * Atomic Dexie transaction that updates a Fard prayer's status and keeps `qazaBank` strictly in sync:
 * - Transitioning INTO `'missed'` increments `qazaBank[prayer].count` by 1.
 * - Transitioning OUT OF `'missed'` decrements `qazaBank[prayer].count` by 1 (min 0).
 * - Repeated saves on an already-missed prayer never double-count.
 */
export async function setNamazStatus(
  date: string,
  prayer: FardPrayer,
  nextStatus: NamazStatus,
  timingStatus?: PrayerTimingStatus,
  options?: { skipQazaSync?: boolean; clearIfLogged?: boolean },
): Promise<void> {
  await db.transaction('rw', [db.namazLogs, db.qazaBank], async () => {
    const existing = await getPrayerRow(date, prayer);
    const prevStatus: NamazStatus = existing?.status ?? 'unlogged';
    const isAlreadyPrayed =
      prevStatus === 'on_time' || prevStatus === 'jamaah' || prevStatus === 'delayed';
    const resolvedStatus: NamazStatus = options?.clearIfLogged && isAlreadyPrayed
      ? 'unlogged'
      : prevStatus === nextStatus
        ? 'unlogged'
        : nextStatus;

    if (existing && existing.id !== undefined) {
      await db.namazLogs.update(existing.id, {
        status: resolvedStatus,
        timingStatus: resolvedStatus === 'unlogged' ? undefined : timingStatus,
      });
    } else {
      const defaults = await getDayMetaDefaults(date);
      await db.namazLogs.add({
        date,
        prayer,
        status: resolvedStatus,
        sunnahDone: false,
        naflTags: prayer === 'fajr' ? defaults.naflTags : [],
        khushuRating: null,
        isQasr: defaults.isQasr,
        timingStatus: resolvedStatus === 'unlogged' ? undefined : timingStatus,
      });
    }

    if (options?.skipQazaSync) return;

    const enteredMissed = prevStatus !== 'missed' && resolvedStatus === 'missed';
    const leftMissed = prevStatus === 'missed' && resolvedStatus !== 'missed';

    if (enteredMissed || leftMissed) {
      const currentQaza = await db.qazaBank.get(prayer);
      const currentCount = currentQaza?.count ?? 0;
      const nextCount = enteredMissed
        ? currentCount + 1
        : Math.max(0, currentCount - 1);
      await db.qazaBank.put({ prayer, count: nextCount });
    }
  });
}

export async function setNamazTimingStatus(
  date: string,
  prayer: FardPrayer,
  timingStatus: PrayerTimingStatus,
): Promise<void> {
  const existing = await getPrayerRow(date, prayer);
  if (existing && existing.id !== undefined) {
    // Keep `status` consistent with 1-tap `On Time` <-> `Delayed` override when not Jama'ah/missed
    let nextStatus = existing.status;
    if (timingStatus === 'delayed' && existing.status === 'on_time') {
      nextStatus = 'delayed';
    } else if (timingStatus === 'on-time' && existing.status === 'delayed') {
      nextStatus = 'on_time';
    }
    await db.namazLogs.update(existing.id, { timingStatus, status: nextStatus });
  }
}

export async function toggleNamazSunnah(
  date: string,
  prayer: FardPrayer,
): Promise<void> {
  await db.transaction('rw', db.namazLogs, async () => {
    const existing = await getPrayerRow(date, prayer);
    if (existing && existing.id !== undefined) {
      await db.namazLogs.update(existing.id, { sunnahDone: !existing.sunnahDone });
      return;
    }
    const defaults = await getDayMetaDefaults(date);
    await db.namazLogs.add({
      date,
      prayer,
      status: 'unlogged',
      sunnahDone: true,
      naflTags: prayer === 'fajr' ? defaults.naflTags : [],
      khushuRating: null,
      isQasr: defaults.isQasr,
      combined: false,
    });
  });
}

export async function toggleNamazCombined(
  date: string,
  prayer: FardPrayer,
): Promise<void> {
  await db.transaction('rw', db.namazLogs, async () => {
    const existing = await getPrayerRow(date, prayer);
    if (existing && existing.id !== undefined) {
      await db.namazLogs.update(existing.id, { combined: !existing.combined });
      return;
    }
    const defaults = await getDayMetaDefaults(date);
    await db.namazLogs.add({
      date,
      prayer,
      status: 'unlogged',
      sunnahDone: false,
      naflTags: prayer === 'fajr' ? defaults.naflTags : [],
      khushuRating: null,
      isQasr: true,
      combined: true,
    });
  });
}

export async function setNamazKhushu(
  date: string,
  prayer: FardPrayer,
  rating: KhushuRating,
): Promise<void> {
  await db.transaction('rw', db.namazLogs, async () => {
    const existing = await getPrayerRow(date, prayer);
    const nextRating: KhushuRating =
      existing?.khushuRating === rating ? null : rating;

    if (existing && existing.id !== undefined) {
      await db.namazLogs.update(existing.id, { khushuRating: nextRating });
      return;
    }
    const defaults = await getDayMetaDefaults(date);
    await db.namazLogs.add({
      date,
      prayer,
      status: 'unlogged',
      sunnahDone: false,
      naflTags: prayer === 'fajr' ? defaults.naflTags : [],
      khushuRating: nextRating,
      isQasr: defaults.isQasr,
    });
  });
}

/**
 * Traveler (Qasr) toggle persisted per day inside `namazLogs`.
 */
export async function setDayQasrMode(
  date: string,
  isQasr: boolean,
): Promise<void> {
  await db.transaction('rw', db.namazLogs, async () => {
    const rows = await getDayRows(date);
    if (rows.length === 0) {
      await db.namazLogs.add({
        date,
        prayer: 'fajr',
        status: 'unlogged',
        sunnahDone: false,
        naflTags: [],
        khushuRating: null,
        isQasr,
      });
      return;
    }
    await Promise.all(
      rows
        .filter((row): row is NamazLog & { id: number } => row.id !== undefined)
        .map((row) => db.namazLogs.update(row.id, { isQasr })),
    );
  });
}

/**
 * Toggles a daily Nafl tag stored canonically on the day's `fajr` `namazLogs` record
 * (zero extra tables needed, 100% preserved across reloads & JSON backups).
 */
export async function toggleDayNaflTag(
  date: string,
  tag: NaflPrayerTag,
): Promise<void> {
  await db.transaction('rw', db.namazLogs, async () => {
    const rows = await getDayRows(date);
    const allTags = new Set<string>();
    for (const row of rows) {
      for (const existingTag of row.naflTags ?? []) {
        allTags.add(existingTag);
      }
    }

    if (allTags.has(tag)) {
      allTags.delete(tag);
    } else {
      allTags.add(tag);
    }
    const nextTags = Array.from(allTags);

    const anchorRow = rows.find((row) => row.prayer === 'fajr');
    if (anchorRow && anchorRow.id !== undefined) {
      await db.namazLogs.update(anchorRow.id, { naflTags: nextTags });
    } else {
      await db.namazLogs.add({
        date,
        prayer: 'fajr',
        status: 'unlogged',
        sunnahDone: false,
        naflTags: nextTags,
        khushuRating: null,
        isQasr: rows.some((row) => row.isQasr),
      });
    }

    // Clear stale duplicate naflTags on other rows so toggling off works deterministically
    await Promise.all(
      rows
        .filter(
          (row): row is NamazLog & { id: number } =>
            row.id !== undefined && row.prayer !== 'fajr' && (row.naflTags?.length ?? 0) > 0,
        )
        .map((row) => db.namazLogs.update(row.id, { naflTags: [] })),
    );
  });
}

export async function adjustQazaCount(
  prayer: FardPrayer,
  delta: number,
): Promise<void> {
  await db.transaction('rw', db.qazaBank, async () => {
    const existing = await db.qazaBank.get(prayer);
    const next = Math.max(0, (existing?.count ?? 0) + delta);
    await db.qazaBank.put({ prayer, count: next });
  });
}

export function extractDayNamazState(rows: NamazLog[]) {
  const byPrayer = new Map<FardPrayer, NamazLog>();
  const naflSet = new Set<string>();
  let isQasr = false;

  for (const row of rows) {
    if (FARD_PRAYERS.includes(row.prayer)) {
      byPrayer.set(row.prayer, row);
    }
    if (row.isQasr) isQasr = true;
    for (const tag of row.naflTags ?? []) {
      naflSet.add(tag);
    }
  }

  return {
    byPrayer,
    isQasr,
    naflTags: naflSet,
  };
}
