import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type {
  ActivityLevel,
  BiologicalSex,
  CleanCutLevel,
  CleanEatingLog,
  DietComplianceEntry,
  FitnessProfile,
  GymLog,
  WeightLog,
  WeightTrackingFrequency,
  WeightUnit,
} from '../db/database';
import { addDaysToKey, diffLocalDays, getLastNDaysKeys, getLocalDateKey } from './dates';

// ---------------- Unit Conversions (Internal Storage ALWAYS kg / cm) ----------------

export const KG_TO_LBS = 2.2046226218;
export const CM_TO_IN = 0.3937007874;

export function kgToLbs(kg: number): number {
  return kg * KG_TO_LBS;
}

export function lbsToKg(lbs: number): number {
  return lbs / KG_TO_LBS;
}

export function cmToIn(cm: number): number {
  return cm * CM_TO_IN;
}

export function inToCm(inches: number): number {
  return inches / CM_TO_IN;
}

export function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function formatWeight(kg: number, unit: WeightUnit): string {
  if (!Number.isFinite(kg)) return '—';
  return unit === 'lbs' ? `${round1(kgToLbs(kg)).toFixed(1)} lbs` : `${round1(kg).toFixed(1)} kg`;
}

export function formatWeightDelta(deltaKg: number, unit: WeightUnit): string {
  if (!Number.isFinite(deltaKg)) return '—';
  const val = unit === 'lbs' ? kgToLbs(deltaKg) : deltaKg;
  const sign = val > 0 ? '+' : '';
  return `${sign}${round1(val).toFixed(1)} ${unit}`;
}

export function formatLength(cm: number | null | undefined, unit: WeightUnit): string {
  if (cm === null || cm === undefined || !Number.isFinite(cm)) return '—';
  return unit === 'lbs' ? `${round1(cmToIn(cm)).toFixed(1)} in` : `${round1(cm).toFixed(1)} cm`;
}

// ---------------- Frequency & Weigh-In Due ----------------

const FREQUENCY_DAYS: Record<WeightTrackingFrequency, number> = {
  daily: 1,
  twice_weekly: 3,
  weekly: 7,
  monthly: 30,
};

export const FREQUENCY_LABELS: Record<WeightTrackingFrequency, string> = {
  daily: 'Daily',
  twice_weekly: 'Twice Weekly',
  weekly: 'Weekly',
  monthly: 'Monthly',
};

export function getWeighInStatus(
  logs: WeightLog[],
  frequency: WeightTrackingFrequency,
  todayKey: string = getLocalDateKey(),
): { due: boolean; daysSince: number | null; latestDate: string | null; nextDueIn: number } {
  if (logs.length === 0) {
    return { due: true, daysSince: null, latestDate: null, nextDueIn: 0 };
  }
  const latest = logs.reduce((max, l) => (l.date > max ? l.date : max), logs[0].date);
  const daysSince = Math.max(0, diffLocalDays(latest, todayKey));
  const interval = FREQUENCY_DAYS[frequency];
  return {
    due: daysSince >= interval,
    daysSince,
    latestDate: latest,
    nextDueIn: Math.max(0, interval - daysSince),
  };
}

// ---------------- Weight Rolling Avg, Pace, ETA & Plateau ----------------

export interface WeightPoint {
  date: string;
  weightKg: number;
  rollingAvg7d: number;
  highSodiumOrHeavyMeal: boolean;
}

export function sortWeightLogsAsc(logs: WeightLog[]): WeightLog[] {
  return [...logs].sort((a, b) => a.date.localeCompare(b.date));
}

export function buildWeightSeries(logs: WeightLog[]): WeightPoint[] {
  const sorted = sortWeightLogsAsc(logs);
  return sorted.map((entry) => {
    const windowStart = addDaysToKey(entry.date, -6);
    const windowVals = sorted
      .filter((x) => x.date >= windowStart && x.date <= entry.date)
      .map((x) => x.weightKg);
    const avg = windowVals.reduce((s, v) => s + v, 0) / Math.max(1, windowVals.length);
    return {
      date: entry.date,
      weightKg: entry.weightKg,
      rollingAvg7d: round1(avg),
      highSodiumOrHeavyMeal: entry.highSodiumOrHeavyMeal,
    };
  });
}

export function computePaceKgPerWeek(
  logs: WeightLog[],
  lookbackDays: number = 28,
): { kgPerWeek: number | null; label: 'Steady' | 'Fast' | 'Maintaining' | 'Gaining' | 'Need data' } {
  const sorted = sortWeightLogsAsc(logs);
  if (sorted.length < 2) return { kgPerWeek: null, label: 'Need data' };
  const latest = sorted[sorted.length - 1];
  const cutoff = addDaysToKey(latest.date, -lookbackDays);
  const subset = sorted.filter((l) => l.date >= cutoff);
  const first = subset.length >= 2 ? subset[0] : sorted[0];
  const spanDays = Math.max(1, diffLocalDays(first.date, latest.date));
  if (spanDays < 3) return { kgPerWeek: null, label: 'Need data' };
  const rate = round1(((latest.weightKg - first.weightKg) / spanDays) * 7);
  let label: 'Steady' | 'Fast' | 'Maintaining' | 'Gaining' = 'Maintaining';
  if (rate <= -1.0) label = 'Fast';
  else if (rate <= -0.15) label = 'Steady';
  else if (rate >= 0.2) label = 'Gaining';
  return { kgPerWeek: rate, label };
}

export function computeGoalEta(
  logs: WeightLog[],
  goalWeightKg: number,
): { etaDate: string | null; weeksLeft: number | null; kgToGo: number } {
  const sorted = sortWeightLogsAsc(logs);
  if (sorted.length === 0) return { etaDate: null, weeksLeft: null, kgToGo: 0 };
  const current = sorted[sorted.length - 1].weightKg;
  const kgToGo = round1(current - goalWeightKg);
  if (Math.abs(kgToGo) <= 0.2) {
    return { etaDate: getLocalDateKey(), weeksLeft: 0, kgToGo: 0 };
  }
  const pace = computePaceKgPerWeek(sorted, 30);
  if (pace.kgPerWeek === null || Math.abs(pace.kgPerWeek) < 0.05) {
    return { etaDate: null, weeksLeft: null, kgToGo };
  }
  // Moving toward goal?
  const movingTowardGoal = (kgToGo > 0 && pace.kgPerWeek < 0) || (kgToGo < 0 && pace.kgPerWeek > 0);
  if (!movingTowardGoal) return { etaDate: null, weeksLeft: null, kgToGo };
  const weeks = Math.abs(kgToGo / pace.kgPerWeek);
  const days = Math.min(1825, Math.round(weeks * 7));
  return {
    etaDate: addDaysToKey(sorted[sorted.length - 1].date, days),
    weeksLeft: round1(weeks),
    kgToGo,
  };
}

export function detectPlateau(logs: WeightLog[]): boolean {
  const series = buildWeightSeries(logs);
  if (series.length < 4) return false;
  const latest = series[series.length - 1];
  const cutoff = addDaysToKey(latest.date, -14);
  const older = series.filter((p) => p.date <= cutoff);
  if (older.length === 0) return false;
  const past = older[older.length - 1];
  return Math.abs(latest.rollingAvg7d - past.rollingAvg7d) <= 0.25;
}

export interface MiniMilestone {
  index: number;
  targetKg: number;
  reached: boolean;
  progressPct: number;
}

export function computeMiniMilestones(
  startKg: number,
  currentKg: number,
  goalKg: number,
): MiniMilestone[] {
  const losing = startKg > goalKg;
  const step = 2;
  const diff = Math.abs(startKg - goalKg);
  if (diff < 0.5) return [];
  const count = Math.min(12, Math.ceil(diff / step));
  const out: MiniMilestone[] = [];
  for (let i = 1; i <= count; i += 1) {
    const rawTarget = losing ? Math.max(goalKg, startKg - i * step) : Math.min(goalKg, startKg + i * step);
    const prevTarget = losing ? startKg - (i - 1) * step : startKg + (i - 1) * step;
    const targetKg = round1(rawTarget);
    const reached = losing ? currentKg <= targetKg + 0.05 : currentKg >= targetKg - 0.05;
    let progressPct = 0;
    if (reached) {
      progressPct = 100;
    } else {
      const span = Math.abs(targetKg - prevTarget) || step;
      const done = losing ? prevTarget - currentKg : currentKg - prevTarget;
      progressPct = Math.max(0, Math.min(100, Math.round((done / span) * 100)));
    }
    out.push({ index: i, targetKg, reached, progressPct });
  }
  return out;
}

const WEIGHT_COMPARISONS = [
  { kg: 1, label: 'a bag of sugar' },
  { kg: 2, label: 'a large bottle of water' },
  { kg: 5, label: 'a standard sack of rice' },
  { kg: 7, label: 'a bowling ball' },
  { kg: 10, label: 'a gym dumbbell' },
  { kg: 15, label: 'a microwave oven' },
  { kg: 20, label: 'a packed travel suitcase' },
  { kg: 25, label: 'a wholesale sack of rice' },
];

export function getWeightLossComparison(lostKg: number): string | null {
  if (lostKg < 0.8) return null;
  let best = WEIGHT_COMPARISONS[0];
  for (const c of WEIGHT_COMPARISONS) {
    if (lostKg >= c.kg) best = c;
  }
  const multiple = lostKg / best.kg;
  if (multiple >= 1.8) {
    return `~${round1(multiple)}× ${best.label}`;
  }
  return `Like dropping ${best.label} (${best.kg} kg)!`;
}

// ---------------- BMI, Ideal Range, Navy Body Fat %, WHtR ----------------

export function computeBMI(weightKg: number, heightCm: number): number | null {
  if (!Number.isFinite(weightKg) || !Number.isFinite(heightCm) || heightCm < 80 || weightKg < 20) {
    return null;
  }
  const hM = heightCm / 100;
  return round1(weightKg / (hM * hM));
}

export function getBmiCategory(bmi: number | null): { label: string; tone: 'good' | 'warn' | 'danger' | 'muted' } {
  if (bmi === null) return { label: '—', tone: 'muted' };
  if (bmi < 18.5) return { label: 'Underweight', tone: 'warn' };
  if (bmi < 25) return { label: 'Healthy', tone: 'good' };
  if (bmi < 30) return { label: 'Overweight', tone: 'warn' };
  return { label: 'Obese', tone: 'danger' };
}

export function computeIdealWeightRange(heightCm: number): { minKg: number; maxKg: number } {
  const hM = Math.max(1.2, heightCm / 100);
  return {
    minKg: round1(18.5 * hM * hM),
    maxKg: round1(24.9 * hM * hM),
  };
}

/**
 * US Navy Body Fat % formula (pure metric).
 * Male:   495 / (1.0324 - 0.19077 * log10(waist - neck) + 0.15456 * log10(height)) - 450
 * Female: 495 / (1.29579 - 0.35004 * log10(waist + hip - neck) + 0.22100 * log10(height)) - 450
 */
export function computeNavyBodyFat(
  sex: BiologicalSex,
  heightCm: number,
  waistCm: number | null | undefined,
  neckCm: number | null | undefined,
  hipCm?: number | null,
): number | null {
  if (!heightCm || !waistCm || !neckCm) return null;
  if (sex === 'male') {
    const diff = waistCm - neckCm;
    if (diff <= 1) return null;
    const bf = 495 / (1.0324 - 0.19077 * Math.log10(diff) + 0.15456 * Math.log10(heightCm)) - 450;
    return Number.isFinite(bf) && bf >= 2 && bf <= 70 ? round1(bf) : null;
  }
  if (!hipCm) return null;
  const diff = waistCm + hipCm - neckCm;
  if (diff <= 1) return null;
  const bf = 495 / (1.29579 - 0.35004 * Math.log10(diff) + 0.221 * Math.log10(heightCm)) - 450;
  return Number.isFinite(bf) && bf >= 5 && bf <= 75 ? round1(bf) : null;
}

export function computeWHtR(waistCm: number | null | undefined, heightCm: number): number | null {
  if (!waistCm || !heightCm || heightCm < 80) return null;
  return Math.round((waistCm / heightCm) * 100) / 100;
}

// ---------------- Mifflin-St Jeor BMR / TDEE ----------------

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  1.2: 'Sedentary (Desk / Minimal)',
  1.375: 'Light (1–3 days/wk)',
  1.55: 'Moderate (3–5 days/wk)',
  1.725: 'Active (6–7 days/wk)',
  1.9: 'Very Active (Physical job)',
};

export function computeBMR(
  sex: BiologicalSex,
  weightKg: number,
  heightCm: number,
  age: number,
): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return Math.round(sex === 'male' ? base + 5 : base - 161);
}

export function computeTDEE(bmr: number, activityLevel: ActivityLevel): number {
  return Math.round(bmr * activityLevel);
}

export function computeCalorieTargets(tdee: number, sex: BiologicalSex): {
  mildLoss: number;
  fatLoss: number;
  maintenance: number;
  leanGain: number;
  safeFloor: number;
  floorApplied: boolean;
} {
  const safeFloor = sex === 'male' ? 1500 : 1200;
  const rawFatLoss = tdee - 500;
  return {
    mildLoss: Math.max(safeFloor, tdee - 300),
    fatLoss: Math.max(safeFloor, rawFatLoss),
    maintenance: tdee,
    leanGain: tdee + 300,
    safeFloor,
    floorApplied: rawFatLoss < safeFloor,
  };
}

export function shouldRecalibrateCalories(
  profile: FitnessProfile,
  currentWeightKg: number,
): boolean {
  const baseline = profile.lastRecalibratedWeightKg ?? profile.startWeightKg;
  return Math.abs(currentWeightKg - baseline) >= 3;
}

export interface EvaluatedCalorieStatus {
  label: 'Under' | 'On Target' | 'Slightly Over' | 'Over';
  complianceStatus: 'on_target' | 'slightly_over' | 'cheat_day';
  color: string;
  bg: string;
}

/**
 * Single shared source of truth for calorie badge & saved DietCompliance status.
 */
export function evaluateCalorieStatus(
  calories: number | null | undefined,
  target: number | null | undefined,
): EvaluatedCalorieStatus | null {
  if (!target || target <= 0 || calories === null || calories === undefined || !Number.isFinite(calories)) {
    return null;
  }
  const ratio = calories / target;
  if (ratio < 0.9) {
    return {
      label: 'Under',
      complianceStatus: 'on_target',
      color: '#38BDF8',
      bg: 'rgba(56,189,248,0.16)',
    };
  }
  if (ratio <= 1.05) {
    return {
      label: 'On Target',
      complianceStatus: 'on_target',
      color: '#10B981',
      bg: 'rgba(16,185,129,0.16)',
    };
  }
  if (ratio <= 1.2) {
    return {
      label: 'Slightly Over',
      complianceStatus: 'slightly_over',
      color: '#F59E0B',
      bg: 'rgba(245,158,11,0.16)',
    };
  }
  return {
    label: 'Over',
    complianceStatus: 'cheat_day',
    color: '#EF4444',
    bg: 'rgba(239,68,68,0.16)',
  };
}

// ---------------- Smart Split Rotation, Weekly Streaks & Rank/XP ----------------

export function getSmartNextSplit(tags: string[], gymLogs: GymLog[]): string | null {
  if (tags.length === 0) return null;
  const wentLogs = gymLogs
    .filter((l) => l.status === 'went' && l.tags.length > 0)
    .sort((a, b) => b.date.localeCompare(a.date));
  if (wentLogs.length === 0) return tags[0];
  const lastTag = wentLogs[0].tags.find((t) => tags.includes(t));
  if (!lastTag) return tags[0];
  const idx = tags.indexOf(lastTag);
  return tags[(idx + 1) % tags.length];
}

export function getIsoWeekKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((dt.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function computeWeeklyTargetStreak(
  gymLogs: GymLog[],
  weeklyTarget: number,
  pauseModeActive: boolean,
  todayKey: string = getLocalDateKey(),
): { weeksStreak: number; thisWeekWent: number; target: number; earnedFreezeTokens: number } {
  const target = Math.max(1, Math.min(7, weeklyTarget || 4));
  const byWeek = new Map<string, number>();
  for (const log of gymLogs) {
    if (log.status !== 'went') continue;
    const wk = getIsoWeekKey(log.date);
    byWeek.set(wk, (byWeek.get(wk) ?? 0) + 1);
  }
  const currentWeek = getIsoWeekKey(todayKey);
  const thisWeekWent = byWeek.get(currentWeek) ?? 0;

  let weeksStreak = 0;
  let cursor = thisWeekWent >= target ? todayKey : addDaysToKey(todayKey, -7);
  for (let i = 0; i < 60; i += 1) {
    const wk = getIsoWeekKey(cursor);
    const count = byWeek.get(wk) ?? 0;
    if (count >= target || (i === 0 && pauseModeActive)) {
      weeksStreak += 1;
      cursor = addDaysToKey(cursor, -7);
    } else {
      break;
    }
  }
  return {
    weeksStreak,
    thisWeekWent,
    target,
    earnedFreezeTokens: Math.floor(weeksStreak / 4),
  };
}

export const RANK_TIERS = [
  { name: 'Bronze', minXp: 0, color: '#CD7F32' },
  { name: 'Silver', minXp: 250, color: '#94A3B8' },
  { name: 'Gold', minXp: 650, color: '#F59E0B' },
  { name: 'Platinum', minXp: 1300, color: '#38BDF8' },
  { name: 'Diamond', minXp: 2200, color: '#818CF8' },
  { name: 'Legend', minXp: 3500, color: '#10B981' },
];

export function computeXpFromHistory(
  gymLogs: GymLog[],
  weightLogs: WeightLog[],
  dietLogs: DietComplianceEntry[],
  bonusXp: number = 0,
): number {
  const gymXp = gymLogs.filter((l) => l.status === 'went').length * 25;
  const weightXp = weightLogs.length * 10;
  const dietXp = dietLogs.filter((d) => d.status === 'on_target').length * 10;
  return gymXp + weightXp + dietXp + bonusXp;
}

export function getRankForXp(xp: number): {
  current: (typeof RANK_TIERS)[number];
  next: (typeof RANK_TIERS)[number] | null;
  progressPct: number;
} {
  let idx = 0;
  for (let i = 0; i < RANK_TIERS.length; i += 1) {
    if (xp >= RANK_TIERS[i].minXp) idx = i;
  }
  const current = RANK_TIERS[idx];
  const next = RANK_TIERS[idx + 1] ?? null;
  if (!next) return { current, next: null, progressPct: 100 };
  const span = next.minXp - current.minXp;
  const done = xp - current.minXp;
  return {
    current,
    next,
    progressPct: Math.max(0, Math.min(100, Math.round((done / span) * 100))),
  };
}

export function computeMonthlyConsistencyScore(
  gymLogs: GymLog[],
  dietLogs: DietComplianceEntry[],
  weightLogs: WeightLog[],
  weeklyTarget: number,
  todayKey: string = getLocalDateKey(),
): number {
  const keys = getLastNDaysKeys(30);
  const keySet = new Set(keys);
  const went = gymLogs.filter((l) => keySet.has(l.date) && l.status === 'went').length;
  const expected = Math.max(4, Math.round((weeklyTarget / 7) * 30));
  const gymScore = Math.min(50, Math.round((went / expected) * 50));

  const dietOn = dietLogs.filter((d) => keySet.has(d.date) && d.status === 'on_target').length;
  const dietTotal = dietLogs.filter((d) => keySet.has(d.date)).length;
  const dietScore = dietTotal > 0 ? Math.round((dietOn / dietTotal) * 30) : 0;

  const weightRecent = weightLogs.filter((w) => keySet.has(w.date)).length;
  const weightScore = Math.min(20, weightRecent * 5);

  // If no logs yet return 0
  if (went === 0 && dietTotal === 0 && weightRecent === 0) return 0;
  void todayKey;
  return Math.min(100, gymScore + dietScore + weightScore);
}

// ---------------- PIN Hash & Client-Side Photo Compression ----------------

export async function hashSecret(input: string): Promise<string> {
  const normalized = input.trim().toLowerCase();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = new TextEncoder().encode(normalized);
    const digest = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Simple offline fallback for non-secure HTTP previews
  let hash = 5381;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 33) ^ normalized.charCodeAt(i);
  }
  return `fb_${(hash >>> 0).toString(16)}`;
}

export function compressProgressPhoto(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 1080;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height / width) * maxDim);
            width = maxDim;
          } else {
            width = Math.round((width / height) * maxDim);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas unavailable.');
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(url);
            if (!blob) reject(new Error('Could not compress image.'));
            else resolve(blob);
          },
          'image/jpeg',
          0.75,
        );
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not decode selected image.'));
    };
    img.src = url;
  });
}

// ---------------- Sugar & Oil Clean Cut Analytics ----------------

export interface CleanCutWindowStats {
  logged: number;
  clean: number;
  light: number;
  heavy: number;
  pctClean: number;
  pctLight: number;
  pctHeavy: number;
}

export interface CleanCutMetricAnalytics {
  currentStreak: number;
  bestStreak: number;
  window7: CleanCutWindowStats;
  window30: CleanCutWindowStats;
  allTime: CleanCutWindowStats;
}

export interface CleanCutDayCell {
  date: string;
  sugarCut: CleanCutLevel | null;
  oilCut: CleanCutLevel | null;
  note?: string;
  combined: CleanCutLevel | null;
}

export interface CleanCutAnalytics {
  sugar: CleanCutMetricAnalytics;
  oil: CleanCutMetricAnalytics;
  comboCurrentStreak: number;
  comboBestStreak: number;
  totalLoggedDays: number;
  days30: CleanCutDayCell[];
}

function summarizeCleanWindow(values: (CleanCutLevel | null)[]): CleanCutWindowStats {
  let clean = 0;
  let light = 0;
  let heavy = 0;
  for (const v of values) {
    if (v === 'clean') clean += 1;
    else if (v === 'light') light += 1;
    else if (v === 'heavy') heavy += 1;
  }
  const logged = clean + light + heavy;
  return {
    logged,
    clean,
    light,
    heavy,
    pctClean: logged > 0 ? Math.round((clean / logged) * 100) : 0,
    pctLight: logged > 0 ? Math.round((light / logged) * 100) : 0,
    pctHeavy: logged > 0 ? Math.round((heavy / logged) * 100) : 0,
  };
}

function computeStreakFromPredicate(
  byDate: Map<string, CleanEatingLog>,
  isCleanDay: (row: CleanEatingLog | undefined) => boolean,
  hasEntry: (row: CleanEatingLog | undefined) => boolean,
  todayKey: string,
): { current: number; best: number } {
  // Current streak: if today is unlogged, allow yesterday to carry the active streak.
  // If today is explicitly 'light' or 'heavy', current streak resets strictly to 0.
  const todayRow = byDate.get(todayKey);
  let cursor = todayKey;
  if (!hasEntry(todayRow)) {
    cursor = addDaysToKey(todayKey, -1);
  }
  let current = 0;
  for (let i = 0; i < 3650; i += 1) {
    const row = byDate.get(cursor);
    if (!isCleanDay(row)) break;
    current += 1;
    cursor = addDaysToKey(cursor, -1);
  }

  // Best streak across all logged dates sorted ascending
  const cleanDates = [...byDate.values()]
    .filter((r) => isCleanDay(r))
    .map((r) => r.date)
    .sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of cleanDates) {
    if (prev && diffLocalDays(prev, d) === 1) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > best) best = run;
    prev = d;
  }

  return { current, best };
}

function combineCutLevels(
  sugar: CleanCutLevel | null,
  oil: CleanCutLevel | null,
): CleanCutLevel | null {
  if (sugar === null && oil === null) return null;
  if (sugar === 'heavy' || oil === 'heavy') return 'heavy';
  if (sugar === 'light' || oil === 'light') return 'light';
  return 'clean';
}

export function computeCleanCutAnalytics(
  logs: CleanEatingLog[],
  todayKey: string = getLocalDateKey(),
): CleanCutAnalytics {
  const byDate = new Map<string, CleanEatingLog>();
  for (const row of logs) byDate.set(row.date, row);

  const endDate = new Date(
    Number(todayKey.slice(0, 4)),
    Number(todayKey.slice(5, 7)) - 1,
    Number(todayKey.slice(8, 10)),
  );
  const keys7 = getLastNDaysKeys(7, endDate);
  const keys30 = getLastNDaysKeys(30, endDate);

  const buildMetric = (field: 'sugarCut' | 'oilCut'): CleanCutMetricAnalytics => {
    const streak = computeStreakFromPredicate(
      byDate,
      (r) => r?.[field] === 'clean',
      (r) => r?.[field] !== null && r?.[field] !== undefined,
      todayKey,
    );
    return {
      currentStreak: streak.current,
      bestStreak: streak.best,
      window7: summarizeCleanWindow(keys7.map((k) => byDate.get(k)?.[field] ?? null)),
      window30: summarizeCleanWindow(keys30.map((k) => byDate.get(k)?.[field] ?? null)),
      allTime: summarizeCleanWindow(logs.map((r) => r[field])),
    };
  };

  const combo = computeStreakFromPredicate(
    byDate,
    (r) => r?.sugarCut === 'clean' && r?.oilCut === 'clean',
    (r) =>
      (r?.sugarCut !== null && r?.sugarCut !== undefined) ||
      (r?.oilCut !== null && r?.oilCut !== undefined),
    todayKey,
  );

  const days30: CleanCutDayCell[] = keys30.map((date) => {
    const row = byDate.get(date);
    const sugarCut = row?.sugarCut ?? null;
    const oilCut = row?.oilCut ?? null;
    return {
      date,
      sugarCut,
      oilCut,
      note: row?.note,
      combined: combineCutLevels(sugarCut, oilCut),
    };
  });

  const totalLoggedDays = logs.filter(
    (r) => r.sugarCut !== null || r.oilCut !== null,
  ).length;

  return {
    sugar: buildMetric('sugarCut'),
    oil: buildMetric('oilCut'),
    comboCurrentStreak: combo.current,
    comboBestStreak: combo.best,
    totalLoggedDays,
    days30,
  };
}

/**
 * Generates a concise 1-line offline correlation insight once >= 7 days are logged.
 */
export function computeCleanCutCorrelation(
  cleanLogs: CleanEatingLog[],
  dietLogs: DietComplianceEntry[],
  gymLogs: GymLog[],
): string | null {
  const logged = cleanLogs.filter((r) => r.sugarCut !== null || r.oilCut !== null);
  if (logged.length < 7) return null;

  const dietByDate = new Map(dietLogs.map((d) => [d.date, d]));
  const gymByDate = new Map(gymLogs.map((g) => [g.date, g]));

  let cleanGymDays = 0;
  let cleanTotal = 0;
  let heavyGymDays = 0;
  let heavyTotal = 0;

  let cleanDietOn = 0;
  let cleanDietLogged = 0;
  let heavyDietOn = 0;
  let heavyDietLogged = 0;

  for (const r of logged) {
    const isHeavy = r.sugarCut === 'heavy' || r.oilCut === 'heavy';
    const d = dietByDate.get(r.date);
    const g = gymByDate.get(r.date);

    if (isHeavy) {
      heavyTotal += 1;
      if (g?.status === 'went') heavyGymDays += 1;
      if (d) {
        heavyDietLogged += 1;
        if (d.status === 'on_target') heavyDietOn += 1;
      }
    } else {
      cleanTotal += 1;
      if (g?.status === 'went') cleanGymDays += 1;
      if (d) {
        cleanDietLogged += 1;
        if (d.status === 'on_target') cleanDietOn += 1;
      }
    }
  }

  if (cleanDietLogged >= 2 && heavyDietLogged >= 1) {
    const cleanPct = Math.round((cleanDietOn / cleanDietLogged) * 100);
    const heavyPct = Math.round((heavyDietOn / heavyDietLogged) * 100);
    return `Clean/Light days hit on-target diet ${cleanPct}% vs ${heavyPct}% on Heavy days.`;
  }
  if (cleanTotal >= 2 && heavyTotal >= 1) {
    const cleanPct = Math.round((cleanGymDays / cleanTotal) * 100);
    const heavyPct = Math.round((heavyGymDays / heavyTotal) * 100);
    return `You made the gym on ${cleanPct}% of Clean/Light days vs ${heavyPct}% of Heavy days.`;
  }
  const doubleCleanDays = logged.filter((r) => r.sugarCut === 'clean' && r.oilCut === 'clean').length;
  return `Strong consistency: ${doubleCleanDays} of ${logged.length} logged days were Double Clean (zero sugar & oil).`;
}

// ---------------- CSV & Shareable PNG Card Export ----------------

export function exportFitnessCsv(
  weightLogs: WeightLog[],
  gymLogs: GymLog[],
  dietLogs: DietComplianceEntry[],
  cleanEatingLogs: CleanEatingLog[] = [],
): void {
  const allDates = Array.from(
    new Set([
      ...weightLogs.map((w) => w.date),
      ...gymLogs.map((g) => g.date),
      ...dietLogs.map((d) => d.date),
      ...cleanEatingLogs.map((c) => c.date),
    ]),
  ).sort();

  const wMap = new Map(weightLogs.map((w) => [w.date, w]));
  const gMap = new Map(gymLogs.map((g) => [g.date, g]));
  const dMap = new Map(dietLogs.map((d) => [d.date, d]));
  const cMap = new Map(cleanEatingLogs.map((c) => [c.date, c]));

  const rows = [
    ['Date', 'Weight_kg', 'HeavyMealFlag', 'GymStatus', 'GymSplits', 'DietCompliance', 'SugarCut', 'OilCut'],
  ];
  for (const date of allDates) {
    const w = wMap.get(date);
    const g = gMap.get(date);
    const d = dMap.get(date);
    const c = cMap.get(date);
    rows.push([
      date,
      w ? String(w.weightKg) : '',
      w ? (w.highSodiumOrHeavyMeal ? 'yes' : 'no') : '',
      g?.status ?? '',
      g?.tags.join('|') ?? '',
      d?.status ?? '',
      c?.sugarCut ?? '',
      c?.oilCut ?? '',
    ]);
  }
  const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
  const filename = `deen-discipline-fitness-${getLocalDateKey()}.csv`;

  if (Capacitor.isNativePlatform()) {
    void (async () => {
      try {
        const written = await Filesystem.writeFile({
          path: filename,
          data: csv,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
        });
        await Share.share({
          title: 'DeenGym Fitness Export',
          text: 'Fitness & weight log CSV export',
          url: written.uri,
          dialogTitle: 'Share fitness CSV',
        });
      } catch {
        // Ignore cancelled share sheet or filesystem error gracefully
      }
    })();
    return;
  }

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportShareableProgressPng(params: {
  title: string;
  startWeight: string;
  currentWeight: string;
  lostLabel: string;
  gymSessions30d: number;
  consistencyScore: number;
  rankName: string;
}): void {
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 900;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, 720, 900);
  grad.addColorStop(0, '#090D16');
  grad.addColorStop(1, '#0D1F2D');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 720, 900);

  // Subtle accent border
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, 664, 844);

  ctx.fillStyle = '#38BDF8';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('DEEN & DISCIPLINE · PROGRESS CARD', 60, 95);

  ctx.fillStyle = '#F4F5F7';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(params.title, 60, 165);

  ctx.fillStyle = '#8B95A1';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(getLocalDateKey(), 60, 205);

  const cards = [
    { label: 'Starting Weight', val: params.startWeight, x: 60, y: 260 },
    { label: 'Current Weight', val: params.currentWeight, x: 370, y: 260 },
    { label: 'Total Change', val: params.lostLabel, x: 60, y: 420 },
    { label: 'Rank', val: params.rankName, x: 370, y: 420 },
    { label: 'Gym (30 Days)', val: `${params.gymSessions30d} sessions`, x: 60, y: 580 },
    { label: 'Consistency', val: `${params.consistencyScore} / 100`, x: 370, y: 580 },
  ];

  for (const c of cards) {
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(c.x, c.y, 290, 130);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(c.x, c.y, 290, 130);

    ctx.fillStyle = '#8B95A1';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(c.label, c.x + 24, c.y + 44);

    ctx.fillStyle = '#F4F5F7';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(c.val, c.x + 24, c.y + 96);
  }

  ctx.fillStyle = '#10B981';
  ctx.font = 'italic 22px system-ui, sans-serif';
  ctx.fillText('Small steady steps, carried with sincerity.', 60, 810);

  const filename = `deen-discipline-progress-${getLocalDateKey()}.png`;
  if (Capacitor.isNativePlatform()) {
    const dataUrl = canvas.toDataURL('image/png');
    const base64 = dataUrl.split(',')[1] ?? '';
    void (async () => {
      try {
        const written = await Filesystem.writeFile({
          path: filename,
          data: base64,
          directory: Directory.Cache,
        });
        await Share.share({
          title: 'DeenGym Progress Card',
          text: `${params.title} — ${params.lostLabel}`,
          url: written.uri,
          dialogTitle: 'Share progress card',
        });
      } catch {
        // Ignore cancelled share sheet gracefully
      }
    })();
    return;
  }

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}
