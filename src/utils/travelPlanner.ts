import { FARD_PRAYERS, FARD_PRAYER_LABELS, type FardPrayer } from '../constants/prayer';
import type { AppSettings, TravelPlanSettings } from '../db/database';
import { addDays, formatClockTime, parseLocalDateKey } from './dates';
import { computeDailyPrayerTimes, type DailyPrayerTimesMap } from './prayerEngine';

export const DEFAULT_TRAVEL_PLAN: TravelPlanSettings = {
  arrivalTime: '20:30',
  travelingAllDay: true,
};

export interface TravelPrayerBreakdownItem {
  prayer: FardPrayer;
  start: Date | null;
  end: Date | null;
  isShortenable: boolean;
  fullRakats: number;
  qasrRakats: number;
  /** True if user arrives home before this prayer's window ends. */
  isAtHome: boolean;
  badgeLabel: string;
  badgeTone: 'qasr' | 'home' | 'no_qasr';
  cardBadgeLabel: string;
}

export interface TravelRecommendation {
  windowLabel: string;
  headline: string;
  detail: string;
  tone: 'qasr' | 'home' | 'info';
}

export interface TravelPlanAnalysis {
  valid: boolean;
  arrivalDate: Date | null;
  arrivalFormatted: string | null;
  breakdown: Record<FardPrayer, TravelPrayerBreakdownItem>;
  orderedItems: TravelPrayerBreakdownItem[];
  canCombineDhuhrAsr: boolean;
  canCombineMaghribIsha: boolean;
  recommendation: TravelRecommendation;
}

const FULL_RAKATS: Record<FardPrayer, number> = {
  fajr: 2,
  dhuhr: 4,
  asr: 4,
  maghrib: 3,
  isha: 4,
};

const QASR_RAKATS: Record<FardPrayer, number> = {
  fajr: 2,
  dhuhr: 2,
  asr: 2,
  maghrib: 3,
  isha: 2,
};

function parseTimeOnDate(dateKey: string, hhmm: string): Date | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (!Number.isFinite(hour) || !Number.isFinite(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return null;
  }
  const base = parseLocalDateKey(dateKey);
  return new Date(base.getFullYear(), base.getMonth(), base.getDate(), hour, minute, 0, 0);
}

function getWindowBounds(
  times: DailyPrayerTimesMap,
  tomorrowFajr: Date | null,
  prayer: FardPrayer,
): { start: Date | null; end: Date | null } {
  switch (prayer) {
    case 'fajr':
      return { start: times.fajr, end: times.sunrise };
    case 'dhuhr':
      return { start: times.dhuhr, end: times.asr };
    case 'asr':
      return { start: times.asr, end: times.maghrib };
    case 'maghrib':
      return { start: times.maghrib, end: times.isha };
    case 'isha': {
      const fallbackEnd =
        times.isha && !Number.isNaN(times.isha.getTime())
          ? new Date(times.isha.getTime() + 8 * 3_600_000)
          : null;
      return { start: times.isha, end: tomorrowFajr ?? fallbackEnd };
    }
  }
}

export function analyzeTravelPlan(
  settings: Pick<AppSettings, 'lat' | 'lng' | 'calcMethod' | 'madhab'>,
  selectedDateKey: string,
  travelPlan: TravelPlanSettings,
  now: Date = new Date(),
): TravelPlanAnalysis {
  const selectedDate = parseLocalDateKey(selectedDateKey);
  const daily = computeDailyPrayerTimes(settings, selectedDate);
  const tomorrow = computeDailyPrayerTimes(settings, addDays(selectedDate, 1));

  const arrivalDate = travelPlan.travelingAllDay
    ? null
    : parseTimeOnDate(selectedDateKey, travelPlan.arrivalTime);
  const arrivalFormatted = arrivalDate ? formatClockTime(arrivalDate) : null;

  const breakdown = {} as Record<FardPrayer, TravelPrayerBreakdownItem>;
  const orderedItems: TravelPrayerBreakdownItem[] = [];

  for (const prayer of FARD_PRAYERS) {
    const bounds = getWindowBounds(daily.times, tomorrow.times.fajr, prayer);
    const fullRakats = FULL_RAKATS[prayer];
    const qasrRakats = QASR_RAKATS[prayer];
    const isShortenable = fullRakats === 4;

    // Arrival before window ends means user reaches home in time to pray in full as a resident
    const isAtHome =
      arrivalDate !== null &&
      bounds.end !== null &&
      arrivalDate.getTime() < bounds.end.getTime();

    let badgeLabel = `Qasr (${qasrRakats})`;
    let badgeTone: TravelPrayerBreakdownItem['badgeTone'] = 'qasr';
    let cardBadgeLabel = `Qasr · ${qasrRakats} Rak'ahs`;

    if (!isShortenable) {
      badgeLabel = `No Qasr (${fullRakats})`;
      badgeTone = 'no_qasr';
      cardBadgeLabel = isAtHome
        ? `Full · ${fullRakats} Rak'ahs (Home)`
        : `No Qasr · ${fullRakats} Rak'ahs`;
    } else if (isAtHome) {
      badgeLabel = `Full at Home (${fullRakats})`;
      badgeTone = 'home';
      cardBadgeLabel = `Full · ${fullRakats} Rak'ahs (Home)`;
    }

    const item: TravelPrayerBreakdownItem = {
      prayer,
      start: bounds.start,
      end: bounds.end,
      isShortenable,
      fullRakats,
      qasrRakats,
      isAtHome,
      badgeLabel,
      badgeTone,
      cardBadgeLabel,
    };

    breakdown[prayer] = item;
    orderedItems.push(item);
  }

  const canCombineDhuhrAsr = !breakdown.dhuhr.isAtHome && !breakdown.asr.isAtHome;
  const canCombineMaghribIsha = !breakdown.maghrib.isAtHome && !breakdown.isha.isAtHome;

  const recommendation = buildRecommendation({
    dailyValid: daily.valid,
    now,
    arrivalDate,
    arrivalFormatted,
    breakdown,
    canCombineDhuhrAsr,
    canCombineMaghribIsha,
  });

  return {
    valid: daily.valid,
    arrivalDate,
    arrivalFormatted,
    breakdown,
    orderedItems,
    canCombineDhuhrAsr,
    canCombineMaghribIsha,
    recommendation,
  };
}

function buildRecommendation(params: {
  dailyValid: boolean;
  now: Date;
  arrivalDate: Date | null;
  arrivalFormatted: string | null;
  breakdown: Record<FardPrayer, TravelPrayerBreakdownItem>;
  canCombineDhuhrAsr: boolean;
  canCombineMaghribIsha: boolean;
}): TravelRecommendation {
  const {
    dailyValid,
    now,
    arrivalDate,
    arrivalFormatted,
    breakdown,
    canCombineDhuhrAsr,
    canCombineMaghribIsha,
  } = params;

  if (!dailyValid) {
    return {
      windowLabel: 'Prayer times unavailable',
      headline: 'Update coordinates in Settings',
      detail: 'Valid offline coordinates are needed to calculate live travel prayer guidance.',
      tone: 'info',
    };
  }

  const nowMs = now.getTime();
  const findActive = (): FardPrayer | 'post_sunrise' => {
    for (const p of FARD_PRAYERS) {
      const item = breakdown[p];
      if (item.start && item.end && nowMs >= item.start.getTime() && nowMs < item.end.getTime()) {
        return p;
      }
    }
    const sunrise = breakdown.fajr.end;
    const dhuhrStart = breakdown.dhuhr.start;
    if (sunrise && dhuhrStart && nowMs >= sunrise.getTime() && nowMs < dhuhrStart.getTime()) {
      return 'post_sunrise';
    }
    return 'isha';
  };

  const active = findActive();

  // If user has already passed arrival time today
  if (arrivalDate && arrivalFormatted && nowMs >= arrivalDate.getTime()) {
    return {
      windowLabel:
        active === 'post_sunrise'
          ? 'Between Sunrise & Dhuhr'
          : `Currently in ${FARD_PRAYER_LABELS[active]} window`,
      headline: `Arrival time passed (${arrivalFormatted})`,
      detail:
        'Once you enter your home city/room, you become a resident again — pray all remaining prayers in full.',
      tone: 'home',
    };
  }

  if (active === 'post_sunrise') {
    return {
      windowLabel: `Next: Dhuhr at ${formatClockTime(breakdown.dhuhr.start)}`,
      headline: 'Between Fajr and Dhuhr',
      detail: canCombineDhuhrAsr
        ? 'When Dhuhr enters, you can combine Dhuhr (2) + Asr (2) early (Jam’ Taqdim) or delay both to Asr time (Jam’ Ta’khir).'
        : arrivalFormatted
          ? `You reach home at ${arrivalFormatted}. Plan Dhuhr based on whether you arrive before Asr or Maghrib.`
          : 'You can shorten Dhuhr, Asr, and Isha to 2 rak’ahs while traveling.',
      tone: 'info',
    };
  }

  const activeItem = breakdown[active];
  const windowLabel = `Currently in ${FARD_PRAYER_LABELS[active]} window: ${formatClockTime(activeItem.start)} – ${formatClockTime(activeItem.end)}`;

  // Case C: Fajr
  if (active === 'fajr') {
    return {
      windowLabel,
      headline: 'Fajr is never shortened (2 Rak’ahs)',
      detail:
        'Pray Fajr as 2 full rak’ahs before sunrise. Fajr cannot be combined with Dhuhr — keep the 2 Sunnah rak’ahs of Fajr as well.',
      tone: 'info',
    };
  }

  // Case C / A / B: Maghrib
  if (active === 'maghrib') {
    if (breakdown.maghrib.isAtHome && arrivalFormatted) {
      return {
        windowLabel,
        headline: `Reaching home at ${arrivalFormatted} (before Isha)`,
        detail:
          'Maghrib (3) is never shortened. Pray Maghrib (3) on time or at home before Isha, then pray Isha in FULL (4 rak’ahs) once you arrive home.',
        tone: 'home',
      };
    }
    if (canCombineMaghribIsha) {
      return {
        windowLabel,
        headline: 'Maghrib is never shortened — can combine with Isha',
        detail:
          'Pray Maghrib (3) + Isha (2 Qasr) together now at a stop (Jam’ Taqdim), or delay Maghrib with intention and pray both during Isha time (Jam’ Ta’khir).',
        tone: 'qasr',
      };
    }
    return {
      windowLabel,
      headline: 'Maghrib is 3 Rak’ahs (never shortened)',
      detail: arrivalFormatted
        ? `You reach home at ${arrivalFormatted} (before Isha ends). Pray Maghrib (3) on the road or combine with intention, and pray Isha in FULL (4) once you arrive home.`
        : 'Maghrib (3) is never shortened. Once you arrive home, pray Isha in full (4 rak’ahs).',
      tone: 'home',
    };
  }

  // Dhuhr / Asr pair
  if (active === 'dhuhr') {
    if (breakdown.dhuhr.isAtHome && arrivalFormatted) {
      return {
        windowLabel,
        headline: `Reaching home at ${arrivalFormatted} (before Asr)`,
        detail:
          'You will reach home before Dhuhr ends. You may pray Dhuhr (4) in FULL at home, and Asr (4) in full later as a resident.',
        tone: 'home',
      };
    }
    if (!breakdown.asr.isAtHome && canCombineDhuhrAsr) {
      return {
        windowLabel,
        headline: 'Combine Dhuhr (2) + Asr (2)',
        detail:
          'Combine Dhuhr (2) + Asr (2) together now at a stop (Jam’ Taqdim), or make intention and delay Dhuhr to pray both together during Asr time (Jam’ Ta’khir).',
        tone: 'qasr',
      };
    }
    return {
      windowLabel,
      headline: arrivalFormatted
        ? `Reaching home at ${arrivalFormatted} (before Maghrib)`
        : 'Dhuhr (2 Qasr) while traveling',
      detail: arrivalFormatted
        ? `You can pray Dhuhr (2 Qasr) on the road, or delay Dhuhr to Asr, and pray Asr in FULL (4 rak’ahs) once you reach home. Once home, even delayed prayers are prayed in full.`
        : 'Pray Dhuhr as 2 Qasr rak’ahs while traveling.',
      tone: 'home',
    };
  }

  if (active === 'asr') {
    if (breakdown.asr.isAtHome && arrivalFormatted) {
      return {
        windowLabel,
        headline: `Reaching home at ${arrivalFormatted} (before Maghrib)`,
        detail:
          'You reach home before Asr ends. Pray Asr in FULL (4 rak’ahs) once you arrive home. If Dhuhr was delayed, pray Dhuhr in FULL (4) too as a resident.',
        tone: 'home',
      };
    }
    return {
      windowLabel,
      headline: 'Pray Asr (2 Qasr) on the road',
      detail:
        'If you delayed Dhuhr earlier (Jam’ Ta’khir), pray Dhuhr (2 Qasr) followed by Asr (2 Qasr) together now before Maghrib.',
      tone: 'qasr',
    };
  }

  // Isha
  if (breakdown.isha.isAtHome && arrivalFormatted) {
    return {
      windowLabel,
      headline: `Reaching home at ${arrivalFormatted} (before Fajr)`,
      detail:
        'You reach home before Isha ends. Pray Isha in FULL (4 rak’ahs) once you arrive home (and if Maghrib was delayed, pray Maghrib 3 first).',
      tone: 'home',
    };
  }

  return {
    windowLabel,
    headline: 'Pray Isha (2 Qasr) while traveling',
    detail:
      'If you delayed Maghrib earlier (Jam’ Ta’khir), pray Maghrib (3 full) followed by Isha (2 Qasr) together now. Witr remains recommended at night.',
    tone: 'qasr',
  };
}
