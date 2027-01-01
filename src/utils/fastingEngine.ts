import type { FastingSession } from '../db/database';
import { getLocalDateKey } from './dates';
import { round1 } from './fitnessEngine';
import { getHijriParts, type HijriCalendarConfig } from './hijriCalendar';

export interface FastingStage {
  hours: number;
  label: string;
  description: string;
}

export const FASTING_STAGES: FastingStage[] = [
  { hours: 12, label: 'Fat Burning', description: 'Glycogen dipping, body begins drawing on stored fat.' },
  { hours: 18, label: 'Ketosis', description: 'Steady fat oxidation and ketone fuel rising.' },
  { hours: 24, label: 'Autophagy', description: 'Deep cellular cleanup and metabolic reset.' },
  { hours: 32, label: 'Deep Fast', description: 'Extended fast territory — prioritize calm rest & electrolytes.' },
];

export const FAST_PRESETS = [14, 16, 24, 32, 36] as const;

export function getFastElapsedHours(session: FastingSession, nowMs: number = Date.now()): number {
  const startMs = new Date(session.startTime).getTime();
  const endMs = session.actualEndTime ? new Date(session.actualEndTime).getTime() : nowMs;
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) return 0;
  return (endMs - startMs) / 3_600_000;
}

export function getFastCurrentStage(hours: number): {
  current: FastingStage | null;
  next: FastingStage | null;
} {
  let current: FastingStage | null = null;
  let next: FastingStage | null = FASTING_STAGES[0];
  for (let i = 0; i < FASTING_STAGES.length; i += 1) {
    if (hours >= FASTING_STAGES[i].hours) {
      current = FASTING_STAGES[i];
      next = FASTING_STAGES[i + 1] ?? null;
    }
  }
  return { current, next };
}

export function formatDurationHms(ms: number): string {
  const safe = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function getThreePointDeltas(session: FastingSession): {
  fastDropKg: number | null;
  reboundKg: number | null;
  netDeltaKg: number | null;
} {
  const pre = session.preFastWeightKg;
  const post = session.postFastWeightKg;
  const refeed = session.postRefeedWeightKg;
  return {
    fastDropKg: pre !== null && post !== null ? round1(post - pre) : null,
    reboundKg: post !== null && refeed !== null ? round1(refeed - post) : null,
    netDeltaKg: pre !== null && refeed !== null ? round1(refeed - pre) : null,
  };
}

/**
 * Checks if a local date is a recommended Sunnah fast day:
 * Mondays, Thursdays, or White Days (13th, 14th, 15th of the Hijri month).
 * Uses the unified Date-Anchored Hijri resolver.
 */
export function checkSunnahFastDay(
  date: Date = new Date(),
  hijriConfig?: HijriCalendarConfig,
): {
  isSunnah: boolean;
  reasons: string[];
} {
  const reasons: string[] = [];
  const dow = date.getDay();
  if (dow === 1) reasons.push('Monday Sunnah Fast');
  if (dow === 4) reasons.push('Thursday Sunnah Fast');

  const h = getHijriParts(date, hijriConfig);
  if (h && (h.day === 13 || h.day === 14 || h.day === 15)) {
    reasons.push(`White Day (${h.day}th ${h.monthName})`);
  }
  return { isSunnah: reasons.length > 0, reasons };
}

export function computeMonthlyFastingStats(
  sessions: FastingSession[],
  year: number,
  monthIndex: number,
): {
  totalHours: number;
  avgHours: number;
  longestHours: number;
  count: number;
  hoursByDate: Map<string, number>;
} {
  const prefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  const hoursByDate = new Map<string, number>();
  let totalHours = 0;
  let longestHours = 0;
  let count = 0;

  for (const s of sessions) {
    if (!s.completed && !s.actualEndTime) continue;
    const endDate = s.actualEndTime ? new Date(s.actualEndTime) : new Date(s.startTime);
    const endKey = getLocalDateKey(endDate);
    if (!endKey.startsWith(prefix)) continue;

    const hrs = round1(getFastElapsedHours(s));
    totalHours += hrs;
    if (hrs > longestHours) longestHours = hrs;
    count += 1;
    hoursByDate.set(endKey, Math.max(hoursByDate.get(endKey) ?? 0, hrs));
  }

  return {
    totalHours: round1(totalHours),
    avgHours: count > 0 ? round1(totalHours / count) : 0,
    longestHours: round1(longestHours),
    count,
    hoursByDate,
  };
}
