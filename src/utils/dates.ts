import { getHijriParts, type HijriCalendarConfig } from './hijriCalendar';

/**
 * Local-only YYYY-MM-DD date key helpers.
 * Never use `toISOString().slice(0, 10)` so midnight boundaries match the user's device timezone.
 */
export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDateKey(key: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(key);
  if (!match) {
    const parsed = new Date(key);
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return new Date(year, month, day);
}

/**
 * Normalizes any stored date string (local YYYY-MM-DD or ISO timestamp) into a local YYYY-MM-DD key.
 */
export function normalizeToLocalDateKey(value: string): string {
  const direct = /^(\d{4}-\d{2}-\d{2})$/.exec(value);
  if (direct) return direct[1];
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return getLocalDateKey();
  return getLocalDateKey(parsed);
}

export function addDays(date: Date, delta: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + delta);
  return next;
}

export function addDaysToKey(dateKey: string, delta: number): string {
  return getLocalDateKey(addDays(parseLocalDateKey(dateKey), delta));
}

/**
 * Integer local calendar day difference: `toKey - fromKey` (immune to DST hour shifts).
 */
export function diffLocalDays(fromKey: string, toKey: string): number {
  const from = parseLocalDateKey(fromKey);
  const to = parseLocalDateKey(toKey);
  const fromUtc = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const toUtc = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

export function getLastNDaysKeys(
  count: number,
  endDate: Date = new Date(),
): string[] {
  const end = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    keys.push(getLocalDateKey(addDays(end, -i)));
  }
  return keys;
}

export function getMonthDateKeys(year: number, monthIndex: number): string[] {
  const keys: string[] = [];
  const totalDays = new Date(year, monthIndex + 1, 0).getDate();
  for (let day = 1; day <= totalDays; day += 1) {
    keys.push(getLocalDateKey(new Date(year, monthIndex, day)));
  }
  return keys;
}

export function formatLocalDateHeading(date: Date = new Date()): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function formatShortDateLabel(dateKey: string): string {
  const todayKey = getLocalDateKey();
  if (dateKey === todayKey) return 'Today';
  if (dateKey === addDaysToKey(todayKey, -1)) return 'Yesterday';
  if (dateKey === addDaysToKey(todayKey, 1)) return 'Tomorrow';
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(parseLocalDateKey(dateKey));
}

export function formatMonthHeading(year: number, monthIndex: number): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, monthIndex, 1));
}

/**
 * Formats a Hijri date using the single shared `getHijriParts` Date-Anchored Umm al-Qura resolver
 * while guaranteeing "AH" is never duplicated.
 */
export function formatHijriDate(date: Date = new Date(), config?: HijriCalendarConfig): string | null {
  const parts = getHijriParts(date, config);
  if (!parts) return null;
  return `${parts.day} ${parts.monthName} ${parts.year} AH`;
}

export function formatClockTime(date: Date | null | undefined): string {
  if (!date || Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
}
