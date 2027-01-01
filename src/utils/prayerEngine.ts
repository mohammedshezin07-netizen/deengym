import {
  CalculationMethod,
  Coordinates,
  Madhab as AdhanMadhab,
  Prayer,
  PrayerTimes,
  Qibla,
  SunnahTimes,
  type CalculationParameters,
} from 'adhan';
import type { FardPrayer } from '../constants/prayer';
import type { AppSettings } from '../db/database';
import type { Madhab } from '../types/navigation';
import { addDays } from './dates';

export type PrayerSlot = FardPrayer | 'sunrise';

export interface DailyPrayerTimesMap {
  fajr: Date | null;
  sunrise: Date | null;
  dhuhr: Date | null;
  asr: Date | null;
  maghrib: Date | null;
  isha: Date | null;
}

export interface SunnahTimesMap {
  middleOfTheNight: Date | null;
  lastThirdOfTheNight: Date | null;
}

export interface MakruhWindow {
  id: 'sunrise' | 'zawal' | 'sunset';
  label: string;
  start: Date;
  end: Date;
}

export interface LivePrayerSnapshot {
  valid: boolean;
  times: DailyPrayerTimesMap;
  sunnah: SunnahTimesMap;
  qiblaBearing: number | null;
  currentPrayer: PrayerSlot | 'none';
  nextPrayer: PrayerSlot;
  nextPrayerTime: Date | null;
  isNextTomorrow: boolean;
  countdownMs: number;
  makruhWindows: MakruhWindow[];
  activeMakruh: MakruhWindow | null;
}

export const PRAYER_SLOT_LABELS: Record<PrayerSlot | 'none', string> = {
  fajr: 'Fajr',
  sunrise: 'Sunrise',
  dhuhr: 'Dhuhr',
  asr: 'Asr',
  maghrib: 'Maghrib',
  isha: 'Isha',
  none: '—',
};

function safeDate(value: Date | null | undefined): Date | null {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
    return null;
  }
  return value;
}

function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}

function areValidCoordinates(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function resolveCalculationParameters(
  calcMethod: string,
  _madhab?: Madhab,
): CalculationParameters {
  let params: CalculationParameters;
  switch (calcMethod) {
    case 'Egyptian':
      params = CalculationMethod.Egyptian();
      break;
    case 'Karachi':
      params = CalculationMethod.Karachi();
      break;
    case 'UmmAlQura':
      params = CalculationMethod.UmmAlQura();
      break;
    case 'Dubai':
      params = CalculationMethod.Dubai();
      break;
    case 'MoonsightingCommittee':
      params = CalculationMethod.MoonsightingCommittee();
      break;
    case 'NorthAmerica':
      params = CalculationMethod.NorthAmerica();
      break;
    case 'Kuwait':
      params = CalculationMethod.Kuwait();
      break;
    case 'Qatar':
      params = CalculationMethod.Qatar();
      break;
    case 'Singapore':
      params = CalculationMethod.Singapore();
      break;
    case 'Tehran':
      params = CalculationMethod.Tehran();
      break;
    case 'Turkey':
      params = CalculationMethod.Turkey();
      break;
    case 'MuslimWorldLeague':
    default:
      params = CalculationMethod.MuslimWorldLeague();
      break;
  }

  // Shafi'i / Standard only (Hanafi removed in v1.1)
  params.madhab = AdhanMadhab.Shafi;
  return params;
}

export function computeDailyPrayerTimes(
  settings: Pick<AppSettings, 'lat' | 'lng' | 'calcMethod' | 'madhab'>,
  date: Date,
): {
  valid: boolean;
  times: DailyPrayerTimesMap;
  sunnah: SunnahTimesMap;
  qiblaBearing: number | null;
  makruhWindows: MakruhWindow[];
} {
  if (!areValidCoordinates(settings.lat, settings.lng)) {
    return {
      valid: false,
      times: {
        fajr: null,
        sunrise: null,
        dhuhr: null,
        asr: null,
        maghrib: null,
        isha: null,
      },
      sunnah: {
        middleOfTheNight: null,
        lastThirdOfTheNight: null,
      },
      qiblaBearing: null,
      makruhWindows: [],
    };
  }

  try {
    const coordinates = new Coordinates(settings.lat, settings.lng);
    const params = resolveCalculationParameters(settings.calcMethod, settings.madhab);
    const prayerTimes = new PrayerTimes(coordinates, date, params);
    const sunnahRaw = new SunnahTimes(prayerTimes);
    const qiblaRaw = Qibla(coordinates);

    const times: DailyPrayerTimesMap = {
      fajr: safeDate(prayerTimes.fajr),
      sunrise: safeDate(prayerTimes.sunrise),
      dhuhr: safeDate(prayerTimes.dhuhr),
      asr: safeDate(prayerTimes.asr),
      maghrib: safeDate(prayerTimes.maghrib),
      isha: safeDate(prayerTimes.isha),
    };

    const sunnah: SunnahTimesMap = {
      middleOfTheNight: safeDate(sunnahRaw.middleOfTheNight),
      lastThirdOfTheNight: safeDate(sunnahRaw.lastThirdOfTheNight),
    };

    const makruhWindows: MakruhWindow[] = [];
    if (times.sunrise) {
      makruhWindows.push({
        id: 'sunrise',
        label: 'After Sunrise',
        start: times.sunrise,
        end: addMinutes(times.sunrise, 15),
      });
    }
    if (times.dhuhr) {
      makruhWindows.push({
        id: 'zawal',
        label: 'Zawal (Before Dhuhr)',
        start: addMinutes(times.dhuhr, -10),
        end: times.dhuhr,
      });
    }
    if (times.maghrib) {
      makruhWindows.push({
        id: 'sunset',
        label: 'Before Maghrib',
        start: addMinutes(times.maghrib, -15),
        end: times.maghrib,
      });
    }

    const qiblaBearing =
      Number.isFinite(qiblaRaw) ? ((qiblaRaw % 360) + 360) % 360 : null;

    return {
      valid: true,
      times,
      sunnah,
      qiblaBearing,
      makruhWindows,
    };
  } catch {
    return {
      valid: false,
      times: {
        fajr: null,
        sunrise: null,
        dhuhr: null,
        asr: null,
        maghrib: null,
        isha: null,
      },
      sunnah: {
        middleOfTheNight: null,
        lastThirdOfTheNight: null,
      },
      qiblaBearing: null,
      makruhWindows: [],
    };
  }
}

export function getLivePrayerSnapshot(
  settings: Pick<AppSettings, 'lat' | 'lng' | 'calcMethod' | 'madhab'>,
  now: Date = new Date(),
): LivePrayerSnapshot {
  const daily = computeDailyPrayerTimes(settings, now);
  if (!daily.valid) {
    return {
      ...daily,
      currentPrayer: 'none',
      nextPrayer: 'fajr',
      nextPrayerTime: null,
      isNextTomorrow: false,
      countdownMs: 0,
      activeMakruh: null,
    };
  }

  try {
    const coordinates = new Coordinates(settings.lat, settings.lng);
    const params = resolveCalculationParameters(settings.calcMethod, settings.madhab);
    const todayTimes = new PrayerTimes(coordinates, now, params);

    const currentPrayer = todayTimes.currentPrayer(now) as PrayerSlot | 'none';
    const rawNext = todayTimes.nextPrayer(now);

    let nextPrayer: PrayerSlot = 'fajr';
    let nextPrayerTime: Date | null = null;
    let isNextTomorrow = false;

    if (rawNext === Prayer.None) {
      const tomorrowTimes = new PrayerTimes(coordinates, addDays(now, 1), params);
      nextPrayer = 'fajr';
      nextPrayerTime = safeDate(tomorrowTimes.fajr);
      isNextTomorrow = true;
    } else {
      nextPrayer = rawNext as PrayerSlot;
      nextPrayerTime = safeDate(todayTimes.timeForPrayer(rawNext));
      if (!nextPrayerTime || nextPrayerTime.getTime() <= now.getTime()) {
        const tomorrowTimes = new PrayerTimes(coordinates, addDays(now, 1), params);
        nextPrayer = 'fajr';
        nextPrayerTime = safeDate(tomorrowTimes.fajr);
        isNextTomorrow = true;
      }
    }

    const countdownMs = nextPrayerTime
      ? Math.max(0, nextPrayerTime.getTime() - now.getTime())
      : 0;

    const nowMs = now.getTime();
    const activeMakruh =
      daily.makruhWindows.find(
        (window) => nowMs >= window.start.getTime() && nowMs < window.end.getTime(),
      ) ?? null;

    return {
      valid: true,
      times: daily.times,
      sunnah: daily.sunnah,
      qiblaBearing: daily.qiblaBearing,
      currentPrayer,
      nextPrayer,
      nextPrayerTime,
      isNextTomorrow,
      countdownMs,
      makruhWindows: daily.makruhWindows,
      activeMakruh,
    };
  } catch {
    return {
      ...daily,
      currentPrayer: 'none',
      nextPrayer: 'fajr',
      nextPrayerTime: null,
      isNextTomorrow: false,
      countdownMs: 0,
      activeMakruh: null,
    };
  }
}

export function getCardinalDirection(bearing: number): string {
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const index = Math.round((((bearing % 360) + 360) % 360) / 45) % 8;
  return directions[index] ?? 'N';
}
