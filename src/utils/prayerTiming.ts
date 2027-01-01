import type { FardPrayer } from '../constants/prayer';
import type { AppSettings, NamazStatus, PrayerTimingStatus } from '../db/database';
import { addDays } from './dates';
import { computeDailyPrayerTimes, type DailyPrayerTimesMap } from './prayerEngine';

export interface LivePrayerTimingBadge {
  state: 'upcoming' | 'on-time' | 'delayed' | 'missed';
  label: string;
  shortLabel: string;
  delayedMins?: number;
}

export interface PrayerTimingContext {
  tomorrowFajr?: Date | null;
  yesterdayIsha?: Date | null;
  settings?: Pick<AppSettings, 'lat' | 'lng' | 'calcMethod' | 'madhab'>;
}

export function getGraceMinutesForPrayer(
  settings: Pick<AppSettings, 'prayerGraceMinutes' | 'perPrayerGraceMinutes'>,
  prayer: FardPrayer,
): number {
  const custom = settings.perPrayerGraceMinutes?.[prayer];
  if (typeof custom === 'number' && Number.isFinite(custom) && custom >= 0) {
    return custom;
  }
  return settings.prayerGraceMinutes ?? 15;
}

function resolveTomorrowFajr(
  times: DailyPrayerTimesMap,
  now: Date,
  ctx?: PrayerTimingContext,
): Date | null {
  if (ctx?.tomorrowFajr && !Number.isNaN(ctx.tomorrowFajr.getTime())) {
    return ctx.tomorrowFajr;
  }
  if (ctx?.settings) {
    const tomorrow = computeDailyPrayerTimes(ctx.settings, addDays(now, 1));
    if (tomorrow.valid && tomorrow.times.fajr) {
      return tomorrow.times.fajr;
    }
  }
  // Pure astronomical fallback relative to today's calculated fajr (+24h), zero hardcoded clock string
  if (times.fajr && !Number.isNaN(times.fajr.getTime())) {
    return new Date(times.fajr.getTime() + 24 * 3_600_000);
  }
  return null;
}

function resolveYesterdayIsha(
  times: DailyPrayerTimesMap,
  now: Date,
  ctx?: PrayerTimingContext,
): Date | null {
  if (ctx?.yesterdayIsha && !Number.isNaN(ctx.yesterdayIsha.getTime())) {
    return ctx.yesterdayIsha;
  }
  if (ctx?.settings) {
    const yesterday = computeDailyPrayerTimes(ctx.settings, addDays(now, -1));
    if (yesterday.valid && yesterday.times.isha) {
      return yesterday.times.isha;
    }
  }
  // Pure relative fallback (-24h from today's calculated Isha), zero hardcoded clock string
  if (times.isha && !Number.isNaN(times.isha.getTime())) {
    return new Date(times.isha.getTime() - 24 * 3_600_000);
  }
  return null;
}

function getPrayerWindowEnd(
  prayer: FardPrayer,
  times: DailyPrayerTimesMap,
  now: Date,
  ctx?: PrayerTimingContext,
): Date | null {
  switch (prayer) {
    case 'fajr':
      return times.sunrise;
    case 'dhuhr':
      return times.asr;
    case 'asr':
      return times.maghrib;
    case 'maghrib':
      return times.isha;
    case 'isha':
      return resolveTomorrowFajr(times, now, ctx);
  }
}

/**
 * Calculates the live compact On Time / Delayed / Missed indicator for a single Fard prayer
 * relative to `adhan` prayer times and the user's configured grace window.
 * Properly handles post-midnight Isha (e.g., 12:30 AM before Fajr) by checking last night's Isha!
 */
export function getLivePrayerTimingBadge(
  prayer: FardPrayer,
  times: DailyPrayerTimesMap,
  settings: Pick<AppSettings, 'prayerGraceMinutes' | 'perPrayerGraceMinutes'>,
  now: Date = new Date(),
  ctx?: PrayerTimingContext,
): LivePrayerTimingBadge {
  const start = times[prayer];
  if (!start) {
    return { state: 'upcoming', label: '', shortLabel: '' };
  }

  const nowMs = now.getTime();
  const graceMins = getGraceMinutesForPrayer(settings, prayer);

  // Post-midnight Isha rollover: between 00:00 and today's Fajr, evaluate against yesterday's Isha -> today's Fajr
  if (
    prayer === 'isha' &&
    times.fajr &&
    nowMs < times.fajr.getTime()
  ) {
    const prevIsha = resolveYesterdayIsha(times, now, ctx);
    if (prevIsha && nowMs >= prevIsha.getTime()) {
      const prevGraceEndMs = prevIsha.getTime() + graceMins * 60_000;
      if (nowMs <= prevGraceEndMs) {
        return { state: 'on-time', label: 'On Time', shortLabel: 'On Time' };
      }
      const delayedMins = Math.max(1, Math.floor((nowMs - prevGraceEndMs) / 60_000));
      const suffix = delayedMins >= 60 ? `${Math.floor(delayedMins / 60)}h+` : `+${delayedMins}m`;
      return {
        state: 'delayed',
        label: `Delayed ${suffix}`,
        shortLabel: suffix,
        delayedMins,
      };
    }
  }

  const startMs = start.getTime();
  // Before Adhan -> upcoming (no badge)
  if (nowMs < startMs) {
    return { state: 'upcoming', label: '', shortLabel: '' };
  }

  const graceEndMs = startMs + graceMins * 60_000;
  const end = getPrayerWindowEnd(prayer, times, now, ctx);
  const endMs = end ? end.getTime() : graceEndMs + 4 * 3_600_000;

  // Window ended (unlogged) -> Missed / Qada
  if (nowMs >= endMs) {
    return { state: 'missed', label: 'Missed', shortLabel: 'Qada' };
  }

  // Within grace window -> On Time
  if (nowMs <= graceEndMs) {
    return { state: 'on-time', label: 'On Time', shortLabel: 'On Time' };
  }

  // Past grace window, before end -> Delayed (+Xm)
  const delayedMins = Math.max(1, Math.floor((nowMs - graceEndMs) / 60_000));
  const suffix = delayedMins >= 60 ? `${Math.floor(delayedMins / 60)}h+` : `+${delayedMins}m`;
  return {
    state: 'delayed',
    label: `Delayed ${suffix}`,
    shortLabel: suffix,
    delayedMins,
  };
}

/**
 * Auto-determines `timingStatus` when logging a prayer right now.
 */
export function inferTimingStatusForLog(
  prayer: FardPrayer,
  status: NamazStatus,
  times: DailyPrayerTimesMap,
  settings: Pick<AppSettings, 'prayerGraceMinutes' | 'perPrayerGraceMinutes'>,
  isToday: boolean,
  now: Date = new Date(),
  ctx?: PrayerTimingContext,
): PrayerTimingStatus | undefined {
  if (status === 'missed') return 'qada';
  if (status === 'delayed') return 'delayed';
  if (status === 'unlogged') return undefined;
  if (!isToday) return 'on-time';
  const live = getLivePrayerTimingBadge(prayer, times, settings, now, ctx);
  if (live.state === 'missed') return 'qada';
  if (live.state === 'delayed') return 'delayed';
  return 'on-time';
}
