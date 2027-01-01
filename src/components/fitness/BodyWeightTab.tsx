import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Flame,
  Scale,
  Sparkles,
  Trash2,
  TrendingDown,
} from 'lucide-react';
import {
  db,
  type ActivityLevel,
  type BodyMeasurement,
  type FitnessProfile,
  type WeightLog,
  type WeightTrackingFrequency,
} from '../../db/database';
import { addDaysToKey, getLocalDateKey } from '../../utils/dates';
import {
  ACTIVITY_LABELS,
  FREQUENCY_LABELS,
  buildWeightSeries,
  cmToIn,
  computeBMI,
  computeBMR,
  computeCalorieTargets,
  computeGoalEta,
  computeIdealWeightRange,
  computeMiniMilestones,
  computeNavyBodyFat,
  computePaceKgPerWeek,
  computeTDEE,
  computeWHtR,
  detectPlateau,
  formatLength,
  formatWeight,
  formatWeightDelta,
  getBmiCategory,
  getWeighInStatus,
  getWeightLossComparison,
  inToCm,
  kgToLbs,
  lbsToKg,
  round1,
  shouldRecalibrateCalories,
  sortWeightLogsAsc,
} from '../../utils/fitnessEngine';

interface BodyWeightTabProps {
  profile: FitnessProfile;
  weightLogs: WeightLog[];
  measurements: BodyMeasurement[];
}

type RangeFilter = '7d' | '30d' | '90d' | 'all';

export function BodyWeightTab({ profile, weightLogs, measurements }: BodyWeightTabProps) {
  const todayKey = getLocalDateKey();
  const unit = profile.weightUnit;
  const isImp = unit === 'lbs';

  // Weight form state
  const [wDate, setWDate] = useState(todayKey);
  const [wVal, setWVal] = useState('');
  const [wNote, setWNote] = useState('');
  const [wSodium, setWSodium] = useState(false);
  const [celebrationMsg, setCelebrationMsg] = useState<string | null>(null);
  const celebrationTimerRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (celebrationTimerRef.current) window.clearTimeout(celebrationTimerRef.current);
    };
  }, []);
  const [range, setRange] = useState<RangeFilter>('30d');

  // Measurement form state
  const [mDate, setMDate] = useState(todayKey);
  const [waist, setWaist] = useState('');
  const [neck, setNeck] = useState('');
  const [chest, setChest] = useState('');
  const [arm, setArm] = useState('');
  const [hip, setHip] = useState('');

  const updateProfile = async (patch: Partial<FitnessProfile>) => {
    await db.settings.update('default', { fitnessProfile: { ...profile, ...patch } });
  };

  const sortedWeights = useMemo(() => sortWeightLogsAsc(weightLogs), [weightLogs]);
  const latestWeightKg = sortedWeights.length > 0 ? sortedWeights[sortedWeights.length - 1].weightKg : profile.startWeightKg;
  const seriesAll = useMemo(() => buildWeightSeries(weightLogs), [weightLogs]);
  const series = useMemo(() => {
    if (range === 'all') return seriesAll;
    const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
    const cutoff = addDaysToKey(todayKey, -days);
    return seriesAll.filter((p) => p.date >= cutoff);
  }, [seriesAll, range, todayKey]);

  const weighInStatus = useMemo(
    () => getWeighInStatus(weightLogs, profile.weightTrackingFrequency, todayKey),
    [weightLogs, profile.weightTrackingFrequency, todayKey],
  );
  const pace = useMemo(() => computePaceKgPerWeek(weightLogs, 28), [weightLogs]);
  const eta = useMemo(() => computeGoalEta(weightLogs, profile.goalWeightKg), [weightLogs, profile.goalWeightKg]);
  const isPlateau = useMemo(() => detectPlateau(weightLogs), [weightLogs]);
  const milestones = useMemo(
    () => computeMiniMilestones(profile.startWeightKg, latestWeightKg, profile.goalWeightKg),
    [profile.startWeightKg, latestWeightKg, profile.goalWeightKg],
  );
  const lostSoFarKg = round1(profile.startWeightKg - latestWeightKg);
  const comparison = getWeightLossComparison(lostSoFarKg);

  // Composition
  const sortedMeasures = useMemo(
    () => [...measurements].sort((a, b) => a.date.localeCompare(b.date)),
    [measurements],
  );
  const latestMeasure = sortedMeasures.length > 0 ? sortedMeasures[sortedMeasures.length - 1] : null;
  const bmi = computeBMI(latestWeightKg, profile.heightCm);
  const bmiCat = getBmiCategory(bmi);
  const goalBmi = computeBMI(profile.goalWeightKg, profile.heightCm);
  const idealRange = computeIdealWeightRange(profile.heightCm);
  const bodyFatPct = computeNavyBodyFat(
    profile.sex,
    profile.heightCm,
    latestMeasure?.waistCm,
    latestMeasure?.neckCm,
    latestMeasure?.hipCm,
  );
  const fatMassKg = bodyFatPct !== null ? round1((latestWeightKg * bodyFatPct) / 100) : null;
  const leanMassKg = fatMassKg !== null ? round1(latestWeightKg - fatMassKg) : null;
  const whtr = computeWHtR(latestMeasure?.waistCm, profile.heightCm);

  // Calories
  const bmr = computeBMR(profile.sex, latestWeightKg, profile.heightCm, profile.age);
  const tdee = computeTDEE(bmr, profile.activityLevel);
  const targets = computeCalorieTargets(tdee, profile.sex);
  const needsRecal = shouldRecalibrateCalories(profile, latestWeightKg);

  const handleSaveWeight = async () => {
    const parsed = Number.parseFloat(wVal);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    const weightKg = round1(isImp ? lbsToKg(parsed) : parsed);
    if (weightKg < 25 || weightKg > 350) return;

    const prevMin = sortedWeights.length > 0 ? Math.min(...sortedWeights.map((w) => w.weightKg)) : Infinity;
    const existing = await db.weightLogs.where('date').equals(wDate).first();
    if (existing?.id !== undefined) {
      await db.weightLogs.update(existing.id, {
        weightKg,
        note: wNote.trim(),
        highSodiumOrHeavyMeal: wSodium,
        updatedAt: todayKey,
      });
    } else {
      await db.weightLogs.add({
        date: wDate,
        weightKg,
        note: wNote.trim(),
        highSodiumOrHeavyMeal: wSodium,
        updatedAt: todayKey,
      });
    }

    if (weightKg < prevMin) {
      setCelebrationMsg(`New all-time low! ${formatWeight(weightKg, unit)}`);
      if (celebrationTimerRef.current) window.clearTimeout(celebrationTimerRef.current);
      celebrationTimerRef.current = window.setTimeout(() => setCelebrationMsg(null), 4500);
    }
    setWVal('');
    setWNote('');
    setWSodium(false);
  };

  const handleSaveMeasure = async () => {
    const parseLen = (s: string) => {
      const n = Number.parseFloat(s);
      if (!Number.isFinite(n) || n <= 0) return null;
      return round1(isImp ? inToCm(n) : n);
    };
    const wCm = parseLen(waist);
    const nCm = parseLen(neck);
    const cCm = parseLen(chest);
    const aCm = parseLen(arm);
    const hCm = parseLen(hip);
    if (wCm === null && nCm === null && cCm === null && aCm === null && hCm === null) return;

    const prevMinWaist = sortedMeasures
      .map((m) => m.waistCm)
      .filter((v): v is number => v !== null);
    const minWaist = prevMinWaist.length > 0 ? Math.min(...prevMinWaist) : Infinity;

    const existing = await db.bodyMeasurements.where('date').equals(mDate).first();
    if (existing?.id !== undefined) {
      await db.bodyMeasurements.update(existing.id, {
        waistCm: wCm,
        neckCm: nCm,
        chestCm: cCm,
        armCm: aCm,
        hipCm: hCm,
      });
    } else {
      await db.bodyMeasurements.add({
        date: mDate,
        waistCm: wCm,
        neckCm: nCm,
        chestCm: cCm,
        armCm: aCm,
        hipCm: hCm,
      });
    }
    if (wCm !== null && wCm < minWaist) {
      setCelebrationMsg(`Smallest waist yet! ${formatLength(wCm, unit)}`);
      if (celebrationTimerRef.current) window.clearTimeout(celebrationTimerRef.current);
      celebrationTimerRef.current = window.setTimeout(() => setCelebrationMsg(null), 4500);
    }
    setWaist(''); setNeck(''); setChest(''); setArm(''); setHip('');
  };

  // Build SVG Weight Chart
  const weightChart = useMemo(() => {
    if (series.length < 1) return null;
    const width = 320;
    const height = 140;
    const pad = 16;
    const allVals = [...series.map((p) => p.weightKg), ...series.map((p) => p.rollingAvg7d), profile.goalWeightKg];
    const minV = Math.min(...allVals) - 1;
    const maxV = Math.max(...allVals) + 1;
    const span = Math.max(1, maxV - minV);
    const xAt = (i: number) => (series.length === 1 ? width / 2 : pad + (i / (series.length - 1)) * (width - pad * 2));
    const yAt = (v: number) => height - pad - ((v - minV) / span) * (height - pad * 2);

    const avgPath = series.map((p, i) => `${i === 0 ? 'M' : 'L'}${xAt(i).toFixed(1)},${yAt(p.rollingAvg7d).toFixed(1)}`).join(' ');
    const goalY = yAt(profile.goalWeightKg);
    return { width, height, xAt, yAt, avgPath, goalY, minV, maxV };
  }, [series, profile.goalWeightKg]);

  // Waist vs Weight overlay points
  const overlayChart = useMemo(() => {
    const joined = sortedMeasures
      .filter((m) => m.waistCm !== null)
      .map((m) => {
        const w = sortedWeights.find((x) => x.date === m.date) ?? sortedWeights[sortedWeights.length - 1];
        return w ? { date: m.date, waist: m.waistCm as number, weight: w.weightKg } : null;
      })
      .filter((x): x is { date: string; waist: number; weight: number } => x !== null);
    if (joined.length < 2) return null;
    const width = 320;
    const height = 110;
    const pad = 14;
    const xAt = (i: number) => pad + (i / (joined.length - 1)) * (width - pad * 2);
    const norm = (vals: number[]) => {
      const lo = Math.min(...vals);
      const hi = Math.max(...vals);
      const sp = Math.max(0.5, hi - lo);
      return (v: number) => height - pad - ((v - lo) / sp) * (height - pad * 2);
    };
    const yWaist = norm(joined.map((j) => j.waist));
    const yWeight = norm(joined.map((j) => j.weight));
    return {
      width,
      height,
      waistPath: joined.map((j, i) => `${i === 0 ? 'M' : 'L'}${xAt(i).toFixed(1)},${yWaist(j.waist).toFixed(1)}`).join(' '),
      weightPath: joined.map((j, i) => `${i === 0 ? 'M' : 'L'}${xAt(i).toFixed(1)},${yWeight(j.weight).toFixed(1)}`).join(' '),
    };
  }, [sortedMeasures, sortedWeights]);

  return (
    <div className="space-y-4">
      {celebrationMsg && (
        <div
          className="flex items-center gap-2 rounded-2xl border p-3 text-xs font-semibold sb-pop"
          style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--accent)', color: 'var(--accent)' }}
        >
          <Sparkles className="h-4 w-4 shrink-0" />
          <span>{celebrationMsg}</span>
        </div>
      )}

      {/* Frequency, Unit & Weigh-In Due Strip */}
      <div className="space-y-2 rounded-2xl border p-3.5" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            <span className="text-sm font-bold">{formatWeight(latestWeightKg, unit)}</span>
            <span
              className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
              style={{
                backgroundColor: weighInStatus.due ? 'var(--warn-soft)' : 'var(--accent-soft)',
                color: weighInStatus.due ? 'var(--warn)' : 'var(--accent)',
              }}
            >
              {weighInStatus.due ? 'Weigh-in Due' : `Next in ${weighInStatus.nextDueIn}d`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void updateProfile({ weightUnit: unit === 'kg' ? 'lbs' : 'kg' })}
            className="rounded-lg border px-2 py-1 text-[11px] font-bold uppercase"
            style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--accent)' }}
          >
            {unit}
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1">
          {(['daily', 'twice_weekly', 'weekly', 'monthly'] as WeightTrackingFrequency[]).map((freq) => {
            const active = profile.weightTrackingFrequency === freq;
            return (
              <button
                key={freq}
                type="button"
                onClick={() => void updateProfile({ weightTrackingFrequency: freq })}
                className="min-h-[30px] rounded-lg border px-1 text-[10px] font-semibold"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--elevated)',
                  borderColor: active ? 'transparent' : 'var(--border)',
                  color: active ? 'var(--bg)' : 'var(--muted)',
                }}
              >
                {FREQUENCY_LABELS[freq].replace('Twice Weekly', '2×/wk')}
              </button>
            );
          })}
        </div>
      </div>

      {/* Weight Logger (Backdating + Heavy Meal Flag) */}
      <section className="space-y-2.5 rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
        <h2 className="text-sm font-semibold">Log Weight</h2>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="date"
            value={wDate}
            max={todayKey}
            onChange={(e) => setWDate(e.target.value)}
            className="min-h-[40px] rounded-xl border px-2.5 text-xs outline-none"
            style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
          <input
            type="number"
            step="0.1"
            value={wVal}
            onChange={(e) => setWVal(e.target.value)}
            placeholder={isImp ? 'e.g. 168.4 lbs' : 'e.g. 76.4 kg'}
            className="min-h-[40px] rounded-xl border px-3 text-sm outline-none"
            style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
        </div>
        <input
          type="text"
          value={wNote}
          onChange={(e) => setWNote(e.target.value)}
          placeholder="Optional note…"
          className="min-h-[38px] w-full rounded-xl border px-3 text-xs outline-none"
          style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
        />
        <div className="flex items-center justify-between gap-2">
          <label className="flex cursor-pointer items-center gap-1.5 text-[11px]" style={{ color: 'var(--muted)' }}>
            <input type="checkbox" checked={wSodium} onChange={(e) => setWSodium(e.target.checked)} className="h-4 w-4 accent-amber-500" />
            <span>Heavy meal / High-sodium</span>
          </label>
          <button
            type="button"
            onClick={() => void handleSaveWeight()}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl px-4 text-xs font-bold"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
          >
            <Check className="h-3.5 w-3.5" /> Save
          </button>
        </div>
      </section>

      {/* Weight Trend Chart (7-Day Rolling Avg + Raw + Dashed Goal) */}
      <section className="rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
        <div className="mb-2 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">Weight Trend</h2>
            <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
              Line = 7d avg · Dashed = Goal ({formatWeight(profile.goalWeightKg, unit)})
            </p>
          </div>
          <div className="flex gap-1">
            {(['7d', '30d', '90d', 'all'] as RangeFilter[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className="rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase"
                style={{
                  backgroundColor: range === r ? 'var(--accent)' : 'var(--elevated)',
                  borderColor: range === r ? 'transparent' : 'var(--border)',
                  color: range === r ? 'var(--bg)' : 'var(--muted)',
                }}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {weightChart ? (
          <svg viewBox={`0 0 ${weightChart.width} ${weightChart.height}`} className="w-full overflow-visible">
            <line
              x1="12"
              x2={weightChart.width - 12}
              y1={weightChart.goalY}
              y2={weightChart.goalY}
              stroke="#10B981"
              strokeDasharray="4 4"
              strokeWidth="1.5"
              opacity="0.8"
            />
            <path d={weightChart.avgPath} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            {series.map((p, i) => (
              <circle
                key={p.date}
                cx={weightChart.xAt(i)}
                cy={weightChart.yAt(p.weightKg)}
                r={p.highSodiumOrHeavyMeal ? 4.5 : 3}
                fill={p.highSodiumOrHeavyMeal ? '#F59E0B' : 'var(--text)'}
                opacity="0.9"
              />
            ))}
          </svg>
        ) : (
          <p className="py-6 text-center text-xs" style={{ color: 'var(--muted)' }}>
            Log at least 1 weigh-in to plot your trend.
          </p>
        )}

        {/* Pace, ETA, Real-World Comparison & Plateau */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-xl border p-2.5" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
            <p className="text-[10px]" style={{ color: 'var(--muted)' }}>Weekly Pace</p>
            <p className="text-sm font-bold tabular-nums">
              {pace.kgPerWeek !== null ? `${formatWeightDelta(pace.kgPerWeek, unit)}/wk` : 'Need data'}
            </p>
            <span className="text-[10px] font-semibold" style={{ color: 'var(--accent)' }}>{pace.label}</span>
          </div>
          <div className="rounded-xl border p-2.5" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
            <p className="text-[10px]" style={{ color: 'var(--muted)' }}>Goal ETA</p>
            <p className="text-sm font-bold tabular-nums">{eta.etaDate ?? 'Keep logging'}</p>
            <span className="text-[10px]" style={{ color: 'var(--muted)' }}>
              {eta.kgToGo === 0 ? 'Goal reached!' : `${formatWeight(Math.abs(eta.kgToGo), unit)} to go`}
            </span>
          </div>
        </div>

        {comparison && (
          <p className="mt-2.5 rounded-xl border px-3 py-2 text-xs font-medium" style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--accent)', color: 'var(--accent)' }}>
            <TrendingDown className="mr-1 inline h-3.5 w-3.5" />
            Total lost: {formatWeight(lostSoFarKg, unit)} — {comparison}
          </p>
        )}
        {isPlateau && (
          <p className="mt-2 flex items-start gap-2 rounded-xl border px-3 py-2 text-[11px]" style={{ backgroundColor: 'var(--warn-soft)', borderColor: 'var(--warn)', color: 'var(--warn)' }}>
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>Plateau detected (7d avg flat 14+ days). Stay patient — consider tightening consistency slightly or taking a calm deload week.</span>
          </p>
        )}
      </section>

      {/* 2 kg Mini-Milestone Checkpoints */}
      {milestones.length > 0 && (
        <section className="space-y-2 rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
          <h2 className="text-sm font-semibold">
            Mini-Milestone Checkpoints ({formatWeight(2, unit)} steps)
          </h2>
          <div className="space-y-1.5">
            {milestones.slice(0, 6).map((m) => (
              <div key={m.index} className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span style={{ color: m.reached ? 'var(--accent)' : 'var(--text)' }}>
                    {m.reached ? '✓ ' : ''}Milestone #{m.index}: {formatWeight(m.targetKg, unit)}
                  </span>
                  <span className="tabular-nums" style={{ color: 'var(--muted)' }}>{m.progressPct}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--elevated)' }}>
                  <div className="h-full rounded-full" style={{ width: `${m.progressPct}%`, backgroundColor: 'var(--accent)' }} />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Body Composition: BMI, Navy BF%, WHtR, Lean vs Fat */}
      <section className="space-y-3 rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
        <h2 className="text-sm font-semibold">Body Composition</h2>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border p-2.5" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
            <p className="text-[10px]" style={{ color: 'var(--muted)' }}>Current BMI</p>
            <p className="text-lg font-bold tabular-nums">{bmi ?? '—'}</p>
            <p className="text-[10px] font-semibold" style={{ color: bmiCat.tone === 'good' ? '#10B981' : bmiCat.tone === 'warn' ? '#F59E0B' : 'var(--muted)' }}>
              {bmiCat.label} · Goal BMI: {goalBmi ?? '—'}
            </p>
          </div>
          <div className="rounded-xl border p-2.5" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
            <p className="text-[10px]" style={{ color: 'var(--muted)' }}>Ideal Weight Range</p>
            <p className="text-sm font-bold tabular-nums">
              {formatWeight(idealRange.minKg, unit)} – {formatWeight(idealRange.maxKg, unit)}
            </p>
            <p className="text-[10px]" style={{ color: 'var(--muted)' }}>Height: {formatLength(profile.heightCm, unit)}</p>
          </div>
          <div className="rounded-xl border p-2.5" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
            <p className="text-[10px]" style={{ color: 'var(--muted)' }}>US Navy Body Fat %</p>
            <p className="text-lg font-bold tabular-nums">{bodyFatPct !== null ? `${bodyFatPct}%` : 'Log waist/neck'}</p>
            <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
              {leanMassKg !== null && fatMassKg !== null
                ? `Lean ${formatWeight(leanMassKg, unit)} · Fat ${formatWeight(fatMassKg, unit)}`
                : profile.sex === 'female' ? 'Requires waist, neck, hip' : 'Requires waist & neck'}
            </p>
          </div>
          <div className="rounded-xl border p-2.5" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
            <p className="text-[10px]" style={{ color: 'var(--muted)' }}>Waist-to-Height (WHtR)</p>
            <p className="text-lg font-bold tabular-nums">{whtr ?? '—'}</p>
            <p className="text-[10px] font-semibold" style={{ color: whtr !== null && whtr < 0.5 ? '#10B981' : 'var(--warn)' }}>
              Target: &lt; 0.50 {whtr !== null && whtr < 0.5 ? '✓' : ''}
            </p>
          </div>
        </div>
      </section>

      {/* Mifflin-St Jeor BMR / TDEE + Auto Recalibration */}
      <section className="space-y-2.5 rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold">
            <Flame className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            BMR &amp; Daily Calories
          </h2>
          <select
            value={String(profile.activityLevel)}
            onChange={(e) => void updateProfile({ activityLevel: Number(e.target.value) as ActivityLevel })}
            className="max-w-[165px] rounded-lg border px-2 py-1 text-[10px] outline-none"
            style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            {Object.entries(ACTIVITY_LABELS).map(([k, lbl]) => (
              <option key={k} value={k}>{lbl}</option>
            ))}
          </select>
        </div>

        {needsRecal && (
          <div className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px]" style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--accent)', color: 'var(--accent)' }}>
            <span>Weight shifted ≥ {formatWeight(3, unit)} — calories updated!</span>
            <button
              type="button"
              onClick={() => void updateProfile({ lastRecalibratedWeightKg: latestWeightKg })}
              className="rounded-md px-2 py-0.5 font-bold"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
            >
              Got it
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl border p-2.5" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
            <p className="text-[10px]" style={{ color: 'var(--muted)' }}>BMR / TDEE</p>
            <p className="text-sm font-bold tabular-nums">{bmr} / {tdee} kcal</p>
          </div>
          <div className="rounded-xl border p-2.5" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
            <p className="text-[10px]" style={{ color: 'var(--muted)' }}>Fat Loss (-500)</p>
            <p className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent)' }}>{targets.fatLoss} kcal</p>
          </div>
          <div className="rounded-xl border p-2.5" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
            <p className="text-[10px]" style={{ color: 'var(--muted)' }}>Mild Loss (-300)</p>
            <p className="text-sm font-bold tabular-nums">{targets.mildLoss} kcal</p>
          </div>
          <div className="rounded-xl border p-2.5" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
            <p className="text-[10px]" style={{ color: 'var(--muted)' }}>Lean Gain (+300)</p>
            <p className="text-sm font-bold tabular-nums">{targets.leanGain} kcal</p>
          </div>
        </div>
        {targets.floorApplied && (
          <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
            Safe calorie floor applied ({targets.safeFloor} kcal minimum).
          </p>
        )}
      </section>

      {/* Body Measurements Logger + Waist vs Weight Overlay */}
      <section className="space-y-2.5 rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
        <h2 className="text-sm font-semibold">Body Measurements ({isImp ? 'in' : 'cm'})</h2>
        <div className="grid grid-cols-3 gap-2">
          <input type="date" value={mDate} max={todayKey} onChange={(e) => setMDate(e.target.value)} className="col-span-3 min-h-[38px] rounded-xl border px-2.5 text-xs outline-none" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          <input type="number" step="0.1" value={waist} onChange={(e) => setWaist(e.target.value)} placeholder="Waist" className="min-h-[38px] rounded-xl border px-2.5 text-xs outline-none" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          <input type="number" step="0.1" value={neck} onChange={(e) => setNeck(e.target.value)} placeholder="Neck" className="min-h-[38px] rounded-xl border px-2.5 text-xs outline-none" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          <input type="number" step="0.1" value={chest} onChange={(e) => setChest(e.target.value)} placeholder="Chest" className="min-h-[38px] rounded-xl border px-2.5 text-xs outline-none" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          <input type="number" step="0.1" value={arm} onChange={(e) => setArm(e.target.value)} placeholder="Arm" className="min-h-[38px] rounded-xl border px-2.5 text-xs outline-none" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          {profile.sex === 'female' && (
            <input type="number" step="0.1" value={hip} onChange={(e) => setHip(e.target.value)} placeholder="Hip" className="min-h-[38px] rounded-xl border px-2.5 text-xs outline-none" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          )}
          <button type="button" onClick={() => void handleSaveMeasure()} className="min-h-[38px] rounded-xl px-3 text-xs font-bold" style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}>
            Save
          </button>
        </div>

        {overlayChart && (
          <div className="pt-2">
            <p className="mb-1 text-[10px]" style={{ color: 'var(--muted)' }}>
              Waist (emerald) vs Weight (accent) Recomposition Overlay
            </p>
            <svg viewBox={`0 0 ${overlayChart.width} ${overlayChart.height}`} className="w-full">
              <path d={overlayChart.waistPath} fill="none" stroke="#10B981" strokeWidth="2.2" />
              <path d={overlayChart.weightPath} fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeDasharray="4 3" />
            </svg>
          </div>
        )}

        {sortedMeasures.length > 0 && (
          <div className="space-y-1 pt-1">
            {[...sortedMeasures].reverse().slice(0, 5).map((m) => (
              <div key={m.id} className="flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px]" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
                <span className="tabular-nums">
                  {m.date} · W:{isImp && m.waistCm ? round1(cmToIn(m.waistCm)) : m.waistCm ?? '—'} · C:{isImp && m.chestCm ? round1(cmToIn(m.chestCm)) : m.chestCm ?? '—'} · A:{isImp && m.armCm ? round1(cmToIn(m.armCm)) : m.armCm ?? '—'}
                </span>
                <button type="button" onClick={() => m.id !== undefined && void db.bodyMeasurements.delete(m.id)} style={{ color: 'var(--danger)' }}>
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Weight History (Editable / Deletable Backdated Entries) */}
      {sortedWeights.length > 0 && (
        <section className="space-y-1.5 rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
          <h2 className="text-sm font-semibold">Recent Weight History</h2>
          {[...sortedWeights].reverse().slice(0, 10).map((w) => (
            <div key={w.id} className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
              <div>
                <p className="font-semibold tabular-nums">
                  {isImp ? `${round1(kgToLbs(w.weightKg)).toFixed(1)} lbs` : `${w.weightKg.toFixed(1)} kg`}
                  {w.highSodiumOrHeavyMeal && <span className="ml-1.5 text-[10px]" style={{ color: 'var(--warn)' }}>🧂 Heavy meal</span>}
                </p>
                <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
                  {w.date}{w.note ? ` · ${w.note}` : ''}
                </p>
              </div>
              <button type="button" onClick={() => w.id !== undefined && void db.weightLogs.delete(w.id)} style={{ color: 'var(--danger)' }}>
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
