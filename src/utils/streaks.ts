import type { GymLog, Habit, HabitLog, NamazLog } from '../db/database';
import {
  addDaysToKey,
  diffLocalDays,
  getLastNDaysKeys,
  getLocalDateKey,
  normalizeToLocalDateKey,
} from './dates';

export interface StreakSummary {
  current: number;
  longest: number;
  completion30d: number; // 0..100 integer
}

/**
 * Gym streak where `went` increments, `rest` and `sick` preserve/bridge the streak,
 * and `skipped` or unlogged gaps break it.
 */
export function computeGymStats(logs: GymLog[], todayKey: string = getLocalDateKey()): StreakSummary {
  const byDate = new Map<string, GymLog>();
  for (const log of logs) {
    byDate.set(log.date, log);
  }

  // Current streak: start at today if logged, otherwise allow today to still be open (start at yesterday)
  let current = 0;
  let cursor = byDate.has(todayKey) ? todayKey : addDaysToKey(todayKey, -1);

  for (let guard = 0; guard < 400; guard += 1) {
    const entry = byDate.get(cursor);
    if (!entry) break;
    if (entry.status === 'went') {
      current += 1;
      cursor = addDaysToKey(cursor, -1);
    } else if (entry.status === 'rest' || entry.status === 'recovery' || entry.status === 'sick') {
      // Preserves streak without breaking or inflating gym count
      cursor = addDaysToKey(cursor, -1);
    } else {
      break;
    }
  }

  // Longest streak across 365-day window
  const keys365 = getLastNDaysKeys(365);
  let longest = 0;
  let running = 0;
  for (const key of keys365) {
    const entry = byDate.get(key);
    if (!entry) {
      running = 0;
      continue;
    }
    if (entry.status === 'went') {
      running += 1;
      if (running > longest) longest = running;
    } else if (entry.status === 'rest' || entry.status === 'recovery' || entry.status === 'sick') {
      // preserve running streak
    } else {
      running = 0;
    }
  }

  // 30-day completion %: went / (30 - rest/sick excused days, min 1)
  const keys30 = getLastNDaysKeys(30);
  let went30 = 0;
  let protected30 = 0;
  for (const key of keys30) {
    const status = byDate.get(key)?.status;
    if (status === 'went') went30 += 1;
    else if (status === 'rest' || status === 'recovery' || status === 'sick') protected30 += 1;
  }
  const denom = Math.max(1, 30 - protected30);
  const completion30d = Math.min(100, Math.round((went30 / denom) * 100));

  return { current, longest, completion30d };
}

/**
 * Namaz daily score (0..5): count of Fard prayers prayed `jamaah` or `on_time`.
 */
export function buildNamazDailyScores(logs: NamazLog[]): Map<string, number> {
  const scores = new Map<string, number>();
  const seen = new Set<string>();

  for (const log of logs) {
    if (log.status === 'unlogged') continue;
    const dedupeKey = `${log.date}:${log.prayer}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    if (log.status === 'jamaah' || log.status === 'on_time') {
      scores.set(log.date, (scores.get(log.date) ?? 0) + 1);
    } else if (!scores.has(log.date)) {
      scores.set(log.date, 0);
    }
  }
  return scores;
}

export function computeNamazStats(
  scores: Map<string, number>,
  todayKey: string = getLocalDateKey(),
): StreakSummary {
  const hasAnyToday = scores.has(todayKey);
  let current = 0;
  let cursor = hasAnyToday ? todayKey : addDaysToKey(todayKey, -1);

  for (let guard = 0; guard < 400; guard += 1) {
    const score = scores.get(cursor) ?? 0;
    if (score >= 5) {
      current += 1;
      cursor = addDaysToKey(cursor, -1);
    } else {
      break;
    }
  }

  const keys365 = getLastNDaysKeys(365);
  let longest = 0;
  let running = 0;
  for (const key of keys365) {
    if ((scores.get(key) ?? 0) >= 5) {
      running += 1;
      if (running > longest) longest = running;
    } else {
      running = 0;
    }
  }

  const keys30 = getLastNDaysKeys(30);
  let totalPoints = 0;
  for (const key of keys30) {
    totalPoints += Math.min(5, scores.get(key) ?? 0);
  }
  const completion30d = Math.round((totalPoints / (30 * 5)) * 100);

  return { current, longest, completion30d };
}

/**
 * Days clean for an `'avoid'` habit: days since latest `'missed'` reset log or `createdAt`.
 */
export function computeAvoidDaysClean(
  habit: Habit,
  logs: HabitLog[],
  todayKey: string = getLocalDateKey(),
): number {
  let latestResetKey: string | null = null;
  for (const log of logs) {
    if (log.habitId !== habit.id || log.status !== 'missed') continue;
    if (!latestResetKey || log.date > latestResetKey) {
      latestResetKey = log.date;
    }
  }
  const baseline = latestResetKey ?? normalizeToLocalDateKey(habit.createdAt);
  return Math.max(0, diffLocalDays(baseline, todayKey));
}

export function computeHabitStats(
  habit: Habit,
  logs: HabitLog[],
  todayKey: string = getLocalDateKey(),
): StreakSummary {
  const byDate = new Map<string, HabitLog['status']>();
  for (const log of logs) {
    if (log.habitId === habit.id) {
      byDate.set(log.date, log.status);
    }
  }

  const createdKey = normalizeToLocalDateKey(habit.createdAt);

  if (habit.type === 'avoid') {
    const current = computeAvoidDaysClean(habit, logs, todayKey);
    const keys365 = getLastNDaysKeys(365);
    let longest = 0;
    let running = 0;
    let cleanDays30 = 0;
    let activeDays30 = 0;
    const thirtyStart = addDaysToKey(todayKey, -29);

    for (const key of keys365) {
      if (key < createdKey) continue;
      const isSlip = byDate.get(key) === 'missed';
      if (isSlip) {
        running = 0;
      } else {
        running += 1;
        if (running > longest) longest = running;
        if (key >= thirtyStart) cleanDays30 += 1;
      }
      if (key >= thirtyStart) activeDays30 += 1;
    }

    const completion30d =
      activeDays30 > 0 ? Math.round((cleanDays30 / activeDays30) * 100) : 100;
    return { current, longest, completion30d };
  }

  // Build habit: `done` increments, `excused` preserves streak, `missed`/gap breaks
  let current = 0;
  let cursor = byDate.has(todayKey) ? todayKey : addDaysToKey(todayKey, -1);

  for (let guard = 0; guard < 400; guard += 1) {
    const status = byDate.get(cursor);
    if (status === 'done') {
      current += 1;
      cursor = addDaysToKey(cursor, -1);
    } else if (status === 'excused') {
      cursor = addDaysToKey(cursor, -1);
    } else {
      break;
    }
  }

  const keys365 = getLastNDaysKeys(365);
  let longest = 0;
  let running = 0;
  for (const key of keys365) {
    const status = byDate.get(key);
    if (status === 'done') {
      running += 1;
      if (running > longest) longest = running;
    } else if (status === 'excused') {
      // preserve streak
    } else {
      running = 0;
    }
  }

  const keys30 = getLastNDaysKeys(30);
  let done30 = 0;
  let excused30 = 0;
  for (const key of keys30) {
    const status = byDate.get(key);
    if (status === 'done') done30 += 1;
    else if (status === 'excused') excused30 += 1;
  }
  const denom = Math.max(1, 30 - excused30);
  const completion30d = Math.min(100, Math.round((done30 / denom) * 100));

  return { current, longest, completion30d };
}
