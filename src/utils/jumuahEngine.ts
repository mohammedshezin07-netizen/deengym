import type { AppSettings } from '../db/database';
import { getLocalDateKey, addDaysToKey } from './dates';
import { computeDailyPrayerTimes } from './prayerEngine';

export type JumuahPhase = 'eve' | 'morning' | 'golden';

export interface JumuahWindowStatus {
  active: boolean;
  isPreview: boolean;
  phase: JumuahPhase;
  /** Local YYYY-MM-DD key anchored to the Thursday of this Jumu'ah cycle (resets Thu Maghrib). */
  cycleKey: string;
  /** Countdown target timestamp (Jumu'ah/Dhuhr for morning, Maghrib for golden, Fri Fajr for eve). */
  countdownTarget: Date | null;
  countdownLabel: string;
}

export interface KahfSegment {
  id: number;
  title: string;
  range: string;
  startAyah: number;
  endAyah: number;
}

export const KAHF_SEGMENTS: KahfSegment[] = [
  { id: 1, title: 'People of the Cave', range: '1–31', startAyah: 1, endAyah: 31 },
  { id: 2, title: 'The Two Gardens', range: '32–59', startAyah: 32, endAyah: 59 },
  { id: 3, title: 'Musa & Al-Khidr', range: '60–82', startAyah: 60, endAyah: 82 },
  { id: 4, title: 'Dhul-Qarnayn', range: '83–110', startAyah: 83, endAyah: 110 },
];

export const JUMUAH_SUNNAH_PILLS = [
  { id: 'ghusl', label: 'Ghusl' },
  { id: 'nails_miswak', label: 'Trim Nails / Miswak' },
  { id: 'best_clothes', label: 'Best Clothes' },
  { id: 'perfume', label: 'Perfume' },
  { id: 'arrive_early', label: 'Arrive Early' },
  { id: 'kahf', label: 'Surah Al-Kahf' },
] as const;

export function isFridayLocal(dateOrKey: Date | string): boolean {
  if (typeof dateOrKey === 'string') {
    const [y, m, d] = dateOrKey.split('-').map(Number);
    if (!y || !m || !d) return false;
    return new Date(y, m - 1, d).getDay() === 5;
  }
  return dateOrKey.getDay() === 5;
}

/**
 * Computes whether Automatic Jumu'ah Mode is active right now
 * (Thursday Maghrib → Friday Maghrib) based on local `adhan` prayer times.
 */
export function getJumuahWindowStatus(
  settings: AppSettings,
  now: Date = new Date(),
): JumuahWindowStatus {
  const previewPhase = settings.jumuahPreviewMode;
  const enabled = settings.jumuahModeEnabled !== false;
  const day = now.getDay(); // 0=Sun ... 4=Thu, 5=Fri, 6=Sat
  const todayKey = getLocalDateKey(now);

  const todayTimes = computeDailyPrayerTimes(settings, now);

  // Compute the active Jumu'ah cycle key anchored to Thursday Maghrib.
  // Before Thursday Maghrib, we are STILL in the previous Thursday's cycle (no early bleed).
  const isThuBeforeMaghrib =
    day === 4 &&
    todayTimes.valid &&
    todayTimes.times.maghrib !== null &&
    now.getTime() < todayTimes.times.maghrib.getTime();
  const daysBackToThu = isThuBeforeMaghrib ? 7 : (day - 4 + 7) % 7;
  const thuCycleKey = addDaysToKey(todayKey, -daysBackToThu);

  if (previewPhase) {
    const target =
      previewPhase === 'golden'
        ? todayTimes.valid && todayTimes.times.maghrib && todayTimes.times.maghrib.getTime() > now.getTime()
          ? todayTimes.times.maghrib
          : new Date(now.getTime() + 45 * 60 * 1000)
        : previewPhase === 'morning'
          ? todayTimes.valid && todayTimes.times.dhuhr && todayTimes.times.dhuhr.getTime() > now.getTime()
            ? todayTimes.times.dhuhr
            : new Date(now.getTime() + 90 * 60 * 1000)
          : new Date(now.getTime() + 5 * 60 * 60 * 1000);
    return {
      active: true,
      isPreview: true,
      phase: previewPhase,
      cycleKey: thuCycleKey,
      countdownTarget: target,
      countdownLabel:
        previewPhase === 'golden'
          ? 'Until Maghrib'
          : previewPhase === 'morning'
            ? "Until Jumu'ah"
            : 'Until Friday Fajr',
    };
  }

  if (!enabled) {
    return {
      active: false,
      isPreview: false,
      phase: 'eve',
      cycleKey: thuCycleKey,
      countdownTarget: null,
      countdownLabel: '',
    };
  }

  // Thursday after Maghrib -> Eve of Jumu'ah
  if (
    day === 4 &&
    todayTimes.valid &&
    todayTimes.times.maghrib &&
    now.getTime() >= todayTimes.times.maghrib.getTime()
  ) {
    const fri = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const friTimes = computeDailyPrayerTimes(settings, fri);
    return {
      active: true,
      isPreview: false,
      phase: 'eve',
      cycleKey: todayKey,
      countdownTarget: friTimes.valid ? friTimes.times.fajr : null,
      countdownLabel: 'Until Friday Fajr',
    };
  }

  // Friday before Maghrib -> Eve (before Fajr), Morning & Prayer (Fajr–Asr), Golden Hour (Asr–Maghrib)
  if (
    day === 5 &&
    todayTimes.valid &&
    todayTimes.times.fajr &&
    todayTimes.times.dhuhr &&
    todayTimes.times.asr &&
    todayTimes.times.maghrib &&
    now.getTime() < todayTimes.times.maghrib.getTime()
  ) {
    const ms = now.getTime();
    if (ms < todayTimes.times.fajr.getTime()) {
      return {
        active: true,
        isPreview: false,
        phase: 'eve',
        cycleKey: addDaysToKey(todayKey, -1),
        countdownTarget: todayTimes.times.fajr,
        countdownLabel: 'Until Friday Fajr',
      };
    }
    if (ms < todayTimes.times.asr.getTime()) {
      return {
        active: true,
        isPreview: false,
        phase: 'morning',
        cycleKey: addDaysToKey(todayKey, -1),
        countdownTarget:
          ms < todayTimes.times.dhuhr.getTime() ? todayTimes.times.dhuhr : todayTimes.times.asr,
        countdownLabel:
          ms < todayTimes.times.dhuhr.getTime() ? "Until Jumu'ah" : 'Until Golden Hour',
      };
    }
    return {
      active: true,
      isPreview: false,
      phase: 'golden',
      cycleKey: addDaysToKey(todayKey, -1),
      countdownTarget: todayTimes.times.maghrib,
      countdownLabel: 'Until Maghrib',
    };
  }

  return {
    active: false,
    isPreview: false,
    phase: 'eve',
    cycleKey: thuCycleKey,
    countdownTarget: null,
    countdownLabel: '',
  };
}
