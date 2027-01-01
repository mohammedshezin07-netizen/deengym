import type { AppSettings, HijriRegionPreset, MoonPromptEntry } from '../db/database';
import { computeDailyPrayerTimes } from './prayerEngine';

export interface HijriParts {
  day: number;
  month: number; // 1..12
  year: number;
  monthName: string;
  isAnchored?: boolean;
}

export interface HijriCalendarConfig {
  hijriRegionPreset?: HijriRegionPreset;
  hijriMonthOverrides?: Record<string, string>;
  moonPromptState?: Record<string, MoonPromptEntry>;
}

export interface ActiveMoonPrompt {
  kind: 'shaban29' | 'ramadan29';
  monthKey: string; // "YYYY-09" or "YYYY-10"
  evening: 1 | 2;
  isTest: boolean;
  targetStartDateYes: string; // Local YYYY-MM-DD anchored when user taps Yes
  targetStartDateNo: string; // Local YYYY-MM-DD anchored when user taps Not yet on Evening 2
}

export interface HijriDayBadge {
  date: Date;
  gregorianKey: string;
  weekdayShort: string;
  hijriDay: number;
  hijriMonth: number;
  hijriMonthName: string;
  isWhiteDay: boolean;
  isMonThu: boolean;
  isArafah: boolean;
  isAshura: boolean;
  isRamadan: boolean;
  isProhibited: boolean;
  prohibitedReason: string | null;
  highlightLabel: string | null;
}

export type RamadanPhase = 'suhoor' | 'fasting' | 'iftar_golden' | 'night';

export interface RamadanWindowStatus {
  active: boolean;
  isPreview: boolean;
  hijriYear: number;
  day: number; // 1..30
  ashra: 1 | 2 | 3;
  isLastTen: boolean;
  isOddNight: boolean;
  showZakatFitr: boolean;
  phase: RamadanPhase;
  countdownTarget: Date | null;
  countdownLabel: string;
}

export const HIJRI_MONTH_NAMES = [
  'Muharram',
  'Safar',
  "Rabi' al-Awwal",
  "Rabi' al-Thani",
  'Jumada al-Ula',
  'Jumada al-Thani',
  'Rajab',
  "Sha'ban",
  'Ramadan',
  'Shawwal',
  "Dhul-Qi'dah",
  'Dhul-Hijjah',
];

function getLocalKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseYmd(key: string): { y: number; m: number; d: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key.trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { y, m, d };
}

function diffDaysLocal(fromKey: string, toKey: string): number | null {
  const a = parseYmd(fromKey);
  const b = parseYmd(toKey);
  if (!a || !b) return null;
  const aUtc = Date.UTC(a.y, a.m - 1, a.d);
  const bUtc = Date.UTC(b.y, b.m - 1, b.d);
  return Math.round((bUtc - aUtc) / 86_400_000);
}

function addDaysToLocalKey(key: string, delta: number): string {
  const p = parseYmd(key);
  if (!p) return key;
  return getLocalKey(new Date(p.y, p.m - 1, p.d + delta));
}

function localDateFromKey(key: string): Date {
  const p = parseYmd(key);
  if (!p) return new Date();
  return new Date(p.y, p.m - 1, p.d);
}

export function formatHijriMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function getNextHijriMonth(year: number, month: number): { year: number; month: number } {
  return month >= 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
}

export function getPrevHijriMonth(year: number, month: number): { year: number; month: number } {
  return month <= 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
}

export function getBaselineOffsetForPreset(preset?: HijriRegionPreset): 0 | -1 {
  return preset === 'umm-al-qura' ? 0 : -1;
}

/**
 * Raw Umm al-Qura calculation shifted strictly by the locality baseline (-1 for Kerala/India, 0 for Saudi/Umm al-Qura).
 */
function computeBaselineHijriParts(date: Date, preset?: HijriRegionPreset): HijriParts | null {
  try {
    const offset = getBaselineOffsetForPreset(preset);
    const shifted =
      offset === 0
        ? date
        : new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset);
    const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    });
    const parts = fmt.formatToParts(shifted);
    const day = Number(parts.find((p) => p.type === 'day')?.value ?? 0);
    const month = Number(parts.find((p) => p.type === 'month')?.value ?? 0);
    const year = Number(parts.find((p) => p.type === 'year')?.value ?? 0);
    if (!day || !month || !year) return null;
    return {
      day,
      month,
      year,
      monthName: HIJRI_MONTH_NAMES[month - 1] ?? `Month ${month}`,
      isAnchored: false,
    };
  } catch {
    return null;
  }
}

/**
 * Unified Date-Anchored Hijri Resolver:
 * 1. If `date` falls within 0..29 days of a saved override date in `hijriMonthOverrides`
 *    (and strictly before the next month's override if one exists — cleanly supporting 29-day months),
 *    returns that exact anchored `{ year, month, day }`.
 * 2. If `date` is 1–2 days BEFORE a saved override start date while the baseline already stepped
 *    into that month, holds the previous month at Day 29/30 so "Not yet (Starts tomorrow)" works cleanly.
 * 3. For all other dates/months (Dhul-Qa'dah, Dhul-Hijjah, Arafah, Eid al-Adha, Muharram, White Days),
 *    automatically reverts to the Kerala/India (`-1`) or Umm al-Qura (`0`) baseline.
 */
export function getHijriParts(
  date: Date = new Date(),
  config?: HijriCalendarConfig,
): HijriParts | null {
  const preset: HijriRegionPreset = config?.hijriRegionPreset ?? 'local-india';
  const overrides = config?.hijriMonthOverrides ?? {};
  const base = computeBaselineHijriParts(date, preset);
  const targetKey = getLocalKey(date);

  const overrideEntries: { year: number; month: number; key: string; startDate: string }[] = [];
  for (const [key, startDate] of Object.entries(overrides)) {
    const m = /^(\d{4})-(\d{2})$/.exec(key);
    if (!m || !parseYmd(startDate)) continue;
    overrideEntries.push({
      year: Number(m[1]),
      month: Number(m[2]),
      key,
      startDate,
    });
  }

  // Sort chronologically by startDate so later anchors always take precedence cleanly
  overrideEntries.sort((a, b) => a.startDate.localeCompare(b.startDate));

  // Pass 1: Exact anchored month match (0..29 days from anchor, strictly before next month's anchor if set)
  for (const entry of overrideEntries) {
    const diff = diffDaysLocal(entry.startDate, targetKey);
    if (diff === null || diff < 0 || diff > 29) continue;

    const next = getNextHijriMonth(entry.year, entry.month);
    const nextStart = overrides[formatHijriMonthKey(next.year, next.month)];
    if (nextStart && parseYmd(nextStart) && targetKey >= nextStart) {
      continue;
    }

    return {
      year: entry.year,
      month: entry.month,
      day: diff + 1,
      monthName: HIJRI_MONTH_NAMES[entry.month - 1] ?? `Month ${entry.month}`,
      isAnchored: true,
    };
  }

  // Pass 2: Pre-anchor hold (if user delayed 1 Ramadan or 1 Shawwal by 1–2 days past baseline, keep previous month at Day 29/30)
  if (base) {
    const baseKey = formatHijriMonthKey(base.year, base.month);
    const activeMonthAnchor = overrides[baseKey];
    if (activeMonthAnchor && parseYmd(activeMonthAnchor)) {
      const diff = diffDaysLocal(activeMonthAnchor, targetKey);
      if (diff !== null && diff < 0 && diff >= -2) {
        const prev = getPrevHijriMonth(base.year, base.month);
        const prevAnchor = overrides[formatHijriMonthKey(prev.year, prev.month)];
        if (prevAnchor && parseYmd(prevAnchor)) {
          const prevDiff = diffDaysLocal(prevAnchor, targetKey);
          if (prevDiff !== null && prevDiff >= 0 && prevDiff <= 29) {
            return {
              year: prev.year,
              month: prev.month,
              day: prevDiff + 1,
              monthName: HIJRI_MONTH_NAMES[prev.month - 1] ?? `Month ${prev.month}`,
              isAnchored: true,
            };
          }
        }
        // Hold previous month at Day 30 (if diff === -1) or Day 29 (if diff === -2)
        const heldDay = diff === -1 ? 30 : 29;
        return {
          year: prev.year,
          month: prev.month,
          day: heldDay,
          monthName: HIJRI_MONTH_NAMES[prev.month - 1] ?? `Month ${prev.month}`,
          isAnchored: true,
        };
      }
    }
  }

  // Pass 2b: Evening 1 "Not yet" temporary hold (declines === 1, unconfirmed, no override yet).
  // Keeps the previous month at Day 30 on the day between Evening 1 and Evening 2 Maghrib
  // so Ramadan / Eid does not prematurely start before Evening 2 resolves.
  if (base && (base.month === 9 || base.month === 10)) {
    const baseKey = formatHijriMonthKey(base.year, base.month);
    const st = config?.moonPromptState?.[baseKey];
    if (
      !overrides[baseKey] &&
      st &&
      st.declines === 1 &&
      st.confirmed !== true &&
      st.lastDeclinedDate &&
      diffDaysLocal(st.lastDeclinedDate, targetKey) === 1
    ) {
      const prev = getPrevHijriMonth(base.year, base.month);
      return {
        year: prev.year,
        month: prev.month,
        day: 30,
        monthName: HIJRI_MONTH_NAMES[prev.month - 1] ?? `Month ${prev.month}`,
        isAnchored: true,
      };
    }
  }

  // Pass 3: Rest of the year automatically reverts to locality baseline (-1 Kerala/India or 0 Umm al-Qura)
  return base;
}

/**
 * Pure 2-Evening Cascading Moon-Sighting Prompt evaluator (strictly for Ramadan YYYY-09 & Shawwal YYYY-10):
 * - Evening 1 (29 Sha'ban Maghrib or 29 Ramadan Maghrib): asks once.
 *   - Yes -> anchors tomorrow as Day 1, marks confirmed: true (stops prompting).
 *   - Not yet -> marks declines: 1, lastDeclinedDate: todayLocalDate, hides until tomorrow's Maghrib.
 * - Evening 2 (next evening at Maghrib, ONLY if declines === 1 && confirmed !== true):
 *   - Yes -> anchors tomorrow as Day 1, marks confirmed: true.
 *   - Not yet -> anchors day-after-tomorrow (max +2 day shift), marks confirmed: true.
 * - 48-Hour Auto-Dismiss: hides automatically 48h after Evening 1 Maghrib if ignored/forgotten,
 *   falling back seamlessly to the 'local-india' (-1) baseline.
 */
export function getActiveMoonPrompt(
  settings: AppSettings,
  now: Date = new Date(),
): ActiveMoonPrompt | null {
  const todayKey = getLocalKey(now);

  // 100% sandboxed Developer Options test mode
  if (settings.ramadanPromptTest) {
    const mode = settings.ramadanPromptTest;
    const isRamadan = mode === 'ramadan29' || mode === 'ramadan29_e2';
    const isE2 = mode === 'shaban29_e2' || mode === 'ramadan29_e2';
    return {
      kind: isRamadan ? 'ramadan29' : 'shaban29',
      monthKey: '',
      evening: isE2 ? 2 : 1,
      isTest: true,
      targetStartDateYes: addDaysToLocalKey(todayKey, 1),
      targetStartDateNo: addDaysToLocalKey(todayKey, 2),
    };
  }

  const preset: HijriRegionPreset = settings.hijriRegionPreset ?? 'local-india';
  const overrides = settings.hijriMonthOverrides ?? {};
  const promptState = settings.moonPromptState ?? {};
  const legacyConfirmed = settings.confirmedMoonMonths ?? [];
  const ms = now.getTime();
  const FORTY_EIGHT_HOURS_MS = 48 * 3600_000;
  const TWENTY_FOUR_HOURS_MS = 24 * 3600_000;

  // Check today, yesterday, and 2 days ago against the locality baseline so a declined
  // month holding Day 30 never hides its own Evening 2 prompt.
  for (let lookback = 0; lookback <= 2; lookback += 1) {
    const cand = new Date(now.getFullYear(), now.getMonth(), now.getDate() - lookback);
    const baseParts = computeBaselineHijriParts(cand, preset);
    if (!baseParts) continue;

    let kind: 'shaban29' | 'ramadan29' | null = null;
    let targetMonthKey = '';
    if (baseParts.month === 8 && baseParts.day === 29) {
      kind = 'shaban29';
      targetMonthKey = formatHijriMonthKey(baseParts.year, 9);
    } else if (baseParts.month === 9 && baseParts.day === 29) {
      kind = 'ramadan29';
      targetMonthKey = formatHijriMonthKey(baseParts.year, 10);
    }
    if (!kind || !targetMonthKey) continue;

    const st = promptState[targetMonthKey];
    if (st?.confirmed === true) continue;
    if (overrides[targetMonthKey]) continue;
    if (legacyConfirmed.includes(targetMonthKey)) continue;

    const evening1Maghrib = computeDailyPrayerTimes(settings, cand).times.maghrib;
    if (!evening1Maghrib || Number.isNaN(evening1Maghrib.getTime())) continue;

    const e1Ms = evening1Maghrib.getTime();
    // Outside 48-hour window from Evening 1 Maghrib -> auto-dismiss cleanly!
    if (ms < e1Ms || ms >= e1Ms + FORTY_EIGHT_HOURS_MS) continue;

    const candKey = getLocalKey(cand);

    // Evening 1 (no declines yet)
    if (!st || st.declines === 0) {
      return {
        kind,
        monthKey: targetMonthKey,
        evening: 1,
        isTest: false,
        targetStartDateYes: addDaysToLocalKey(candKey, 1),
        targetStartDateNo: addDaysToLocalKey(candKey, 2),
      };
    }

    // Evening 2 (only if declined once on Evening 1 and unconfirmed)
    if (st.declines === 1 && st.lastDeclinedDate) {
      const evening2DateKey = addDaysToLocalKey(st.lastDeclinedDate, 1);
      const evening2Maghrib = computeDailyPrayerTimes(
        settings,
        localDateFromKey(evening2DateKey),
      ).times.maghrib;
      if (!evening2Maghrib || Number.isNaN(evening2Maghrib.getTime())) continue;
      const e2Ms = evening2Maghrib.getTime();
      if (ms < e2Ms || ms >= e2Ms + TWENTY_FOUR_HOURS_MS) continue;

      return {
        kind,
        monthKey: targetMonthKey,
        evening: 2,
        isTest: false,
        targetStartDateYes: addDaysToLocalKey(evening2DateKey, 1),
        targetStartDateNo: addDaysToLocalKey(evening2DateKey, 2),
      };
    }
  }

  return null;
}

/**
 * Computes the exact Dexie `settings` patch for a user's response on Evening 1 or Evening 2.
 * In sandboxed test mode, returns ONLY `{ ramadanPromptTest: false }` without mutating real dates.
 */
export function applyMoonPromptDecision(
  settings: AppSettings,
  prompt: ActiveMoonPrompt,
  confirmNow: boolean,
  todayLocalDate: string,
): Partial<AppSettings> {
  if (prompt.isTest) {
    return { ramadanPromptTest: false };
  }

  const prevOverrides = settings.hijriMonthOverrides ?? {};
  const prevState = settings.moonPromptState ?? {};
  const prevConfirmed = settings.confirmedMoonMonths ?? [];

  if (confirmNow) {
    return {
      hijriMonthOverrides: {
        ...prevOverrides,
        [prompt.monthKey]: prompt.targetStartDateYes,
      },
      moonPromptState: {
        ...prevState,
        [prompt.monthKey]: {
          declines: prompt.evening === 2 ? 1 : 0,
          confirmed: true,
        },
      },
      confirmedMoonMonths: Array.from(new Set([...prevConfirmed, prompt.monthKey])),
      ramadanPromptTest: false,
      ...(prompt.kind === 'shaban29' ? { ramadanModeEnabled: true } : {}),
    };
  }

  // "Not yet" on Evening 1 -> defer until tomorrow's Maghrib (Evening 2)
  if (prompt.evening === 1) {
    return {
      moonPromptState: {
        ...prevState,
        [prompt.monthKey]: {
          declines: 1,
          lastDeclinedDate: todayLocalDate,
          confirmed: false,
        },
      },
      ramadanPromptTest: false,
    };
  }

  // "Not yet" on Evening 2 -> lock in day-after-tomorrow (max +2 day shift) and stop prompting
  return {
    hijriMonthOverrides: {
      ...prevOverrides,
      [prompt.monthKey]: prompt.targetStartDateNo,
    },
    moonPromptState: {
      ...prevState,
      [prompt.monthKey]: {
        declines: 2,
        lastDeclinedDate: todayLocalDate,
        confirmed: true,
      },
    },
    confirmedMoonMonths: Array.from(new Set([...prevConfirmed, prompt.monthKey])),
    ramadanPromptTest: false,
    ...(prompt.kind === 'shaban29' ? { ramadanModeEnabled: true } : {}),
  };
}

/**
 * Checks the 5 days in Islam where fasting is strictly prohibited:
 * 1 Shawwal (Eid al-Fitr), 10 Dhul-Hijjah (Eid al-Adha), 11–13 Dhul-Hijjah (Ayyam al-Tashriq).
 */
export function getProhibitedFastingReason(h: HijriParts | null): string | null {
  if (!h) return null;
  if (h.month === 10 && h.day === 1) return 'Eid al-Fitr (1 Shawwal) — Fasting is prohibited';
  if (h.month === 12 && h.day === 10) return 'Eid al-Adha (10 Dhul-Hijjah) — Fasting is prohibited';
  if (h.month === 12 && h.day >= 11 && h.day <= 13) {
    return `Ayyam al-Tashriq (${h.day} Dhul-Hijjah) — Fasting is prohibited`;
  }
  return null;
}

/**
 * Generates an upcoming strip of dates (default 14 days) enriched with Hijri highlights
 * AND the 5 prohibited fasting days.
 */
export function buildHijriHighlightStrip(
  days = 14,
  startDate = new Date(),
  config?: HijriCalendarConfig,
): HijriDayBadge[] {
  const out: HijriDayBadge[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
    const h = getHijriParts(d, config);
    const dow = d.getDay();
    const isMonThu = dow === 1 || dow === 4;
    const isWhiteDay = Boolean(h && (h.day === 13 || h.day === 14 || h.day === 15));
    const isArafah = Boolean(h && h.month === 12 && h.day === 9);
    const isAshura = Boolean(h && h.month === 1 && h.day === 10);
    const isRamadan = Boolean(h && h.month === 9);
    const prohibitedReason = getProhibitedFastingReason(h);
    const isProhibited = Boolean(prohibitedReason);

    let highlightLabel: string | null = null;
    if (isProhibited) highlightLabel = h?.month === 10 ? 'Eid Fitr' : h?.day === 10 ? 'Eid Adha' : 'No Fast';
    else if (isArafah) highlightLabel = 'Arafah';
    else if (isAshura) highlightLabel = 'Ashura';
    else if (isRamadan) highlightLabel = 'Ramadan';
    else if (isWhiteDay) highlightLabel = 'White Day';
    else if (isMonThu) highlightLabel = dow === 1 ? 'Mon Sunnah' : 'Thu Sunnah';

    out.push({
      date: d,
      gregorianKey: getLocalKey(d),
      weekdayShort: d.toLocaleDateString('en-US', { weekday: 'short' }),
      hijriDay: h?.day ?? 0,
      hijriMonth: h?.month ?? 0,
      hijriMonthName: h?.monthName ?? '',
      isWhiteDay: isWhiteDay && !isProhibited,
      isMonThu: isMonThu && !isProhibited,
      isArafah,
      isAshura,
      isRamadan,
      isProhibited,
      prohibitedReason,
      highlightLabel,
    });
  }
  return out;
}

export function getDaysUntilRamadan(
  fromDate = new Date(),
  config?: HijriCalendarConfig,
): { days: number; inRamadan: boolean } | null {
  const todayH = getHijriParts(fromDate, config);
  if (!todayH) return null;
  if (todayH.month === 9) return { days: 0, inRamadan: true };

  for (let i = 1; i <= 370; i++) {
    const d = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate() + i);
    const h = getHijriParts(d, config);
    if (h && h.month === 9 && h.day === 1) {
      return { days: i, inRamadan: false };
    }
  }
  return null;
}

/**
 * Automatic Deen-Only Ramadan Mode status engine:
 * Activates from Maghrib on the eve of 1 Ramadan until Maghrib on the final day of Ramadan.
 * Powered strictly by `getHijriParts(date, settings)` (date-anchored Ramadan/Shawwal + Kerala/India -1 baseline).
 */
export function getRamadanWindowStatus(
  settings: AppSettings,
  now: Date = new Date(),
): RamadanWindowStatus {
  const h = getHijriParts(now, settings);
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const hTomorrow = getHijriParts(tomorrow, settings);
  const todayTimes = computeDailyPrayerTimes(settings, now);
  const ms = now.getTime();

  const resolvePhase = (): {
    phase: RamadanPhase;
    countdownTarget: Date | null;
    countdownLabel: string;
  } => {
    if (!todayTimes.valid || !todayTimes.times.fajr || !todayTimes.times.maghrib) {
      return { phase: 'fasting', countdownTarget: null, countdownLabel: '' };
    }
    const fajrMs = todayTimes.times.fajr.getTime();
    const maghribMs = todayTimes.times.maghrib.getTime();
    const goldenStartMs = maghribMs - 30 * 60 * 1000;

    if (ms < fajrMs) {
      return {
        phase: 'suhoor',
        countdownTarget: todayTimes.times.fajr,
        countdownLabel: 'Suhoor ends in',
      };
    }
    if (ms < goldenStartMs) {
      return {
        phase: 'fasting',
        countdownTarget: todayTimes.times.maghrib,
        countdownLabel: 'Iftar in',
      };
    }
    if (ms < maghribMs) {
      return {
        phase: 'iftar_golden',
        countdownTarget: todayTimes.times.maghrib,
        countdownLabel: 'Iftar in',
      };
    }
    const nextFajr = computeDailyPrayerTimes(settings, tomorrow).times.fajr;
    return {
      phase: 'night',
      countdownTarget: nextFajr,
      countdownLabel: 'Next Suhoor ends in',
    };
  };

  // Preview override in Developer Options
  if (settings.ramadanPreviewDay && settings.ramadanPreviewDay >= 1 && settings.ramadanPreviewDay <= 30) {
    const day = settings.ramadanPreviewDay;
    const isLastTen = day >= 21;
    const isOddNight = isLastTen && day % 2 === 1;
    const ashra: 1 | 2 | 3 = day <= 10 ? 1 : day <= 20 ? 2 : 3;
    const p = resolvePhase();
    return {
      active: true,
      isPreview: true,
      hijriYear: h?.year ?? 0,
      day,
      ashra,
      isLastTen,
      isOddNight,
      showZakatFitr: day >= 28,
      ...p,
    };
  }

  if (settings.ramadanModeEnabled === false) {
    return {
      active: false,
      isPreview: false,
      hijriYear: h?.year ?? 0,
      day: 1,
      ashra: 1,
      isLastTen: false,
      isOddNight: false,
      showZakatFitr: false,
      phase: 'fasting',
      countdownTarget: null,
      countdownLabel: '',
    };
  }

  const afterMaghrib = Boolean(
    todayTimes.valid && todayTimes.times.maghrib && ms >= todayTimes.times.maghrib.getTime(),
  );

  // Eve of 1 Ramadan (after Maghrib on last day of Sha'ban) -> enters Night 1
  if (h?.month === 8 && hTomorrow?.month === 9 && afterMaghrib) {
    const nextFajr = computeDailyPrayerTimes(settings, tomorrow).times.fajr;
    return {
      active: true,
      isPreview: false,
      hijriYear: hTomorrow.year,
      day: 1,
      ashra: 1,
      isLastTen: false,
      isOddNight: false,
      showZakatFitr: false,
      phase: 'night',
      countdownTarget: nextFajr,
      countdownLabel: 'First Suhoor ends in',
    };
  }

  // Active Ramadan Day
  if (h?.month === 9) {
    // End cleanly at Maghrib of the final day of Ramadan (when tomorrow is 1 Shawwal)
    if (hTomorrow?.month === 10 && afterMaghrib) {
      return {
        active: false,
        isPreview: false,
        hijriYear: h.year,
        day: h.day,
        ashra: 3,
        isLastTen: false,
        isOddNight: false,
        showZakatFitr: false,
        phase: 'night',
        countdownTarget: null,
        countdownLabel: '',
      };
    }

    const effectiveNightDay = afterMaghrib ? Math.min(30, h.day + 1) : h.day;
    const isLastTen = effectiveNightDay >= 21 || (h.day === 20 && afterMaghrib);
    const isOddNight = isLastTen && effectiveNightDay % 2 === 1;
    const ashra: 1 | 2 | 3 = h.day <= 10 ? 1 : h.day <= 20 ? 2 : 3;
    const p = resolvePhase();

    return {
      active: true,
      isPreview: false,
      hijriYear: h.year,
      day: h.day,
      ashra,
      isLastTen,
      isOddNight,
      showZakatFitr: h.day >= 28,
      ...p,
    };
  }

  return {
    active: false,
    isPreview: false,
    hijriYear: h?.year ?? 0,
    day: 1,
    ashra: 1,
    isLastTen: false,
    isOddNight: false,
    showZakatFitr: false,
    phase: 'fasting',
    countdownTarget: null,
    countdownLabel: '',
  };
}

/**
 * Single shared Ramadan UI visibility gate across the entire app.
 * True strictly during active Ramadan (eve Maghrib -> final day Maghrib)
 * OR while Developer Options Ramadan Preview is enabled.
 */
export function shouldShowRamadanUI(status: RamadanWindowStatus): boolean {
  return Boolean(status.active || status.isPreview);
}
