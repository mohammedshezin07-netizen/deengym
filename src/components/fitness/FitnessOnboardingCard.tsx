import { useState, type FormEvent } from 'react';
import { Dumbbell } from 'lucide-react';
import {
  db,
  type ActivityLevel,
  type BiologicalSex,
  type FitnessProfile,
  type WeightUnit,
} from '../../db/database';
import { getLocalDateKey } from '../../utils/dates';
import { ACTIVITY_LABELS, lbsToKg, round1 } from '../../utils/fitnessEngine';

interface FitnessOnboardingCardProps {
  onComplete: () => void;
}

export function FitnessOnboardingCard({ onComplete }: FitnessOnboardingCardProps) {
  const [unit, setUnit] = useState<WeightUnit>('kg');
  const [heightInput, setHeightInput] = useState('172');
  const [age, setAge] = useState('24');
  const [sex, setSex] = useState<BiologicalSex>('male');
  const [startWeight, setStartWeight] = useState('78');
  const [goalWeight, setGoalWeight] = useState('70');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(1.375);
  const [weeklyTarget, setWeeklyTarget] = useState('4');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const hVal = Number.parseFloat(heightInput);
    const ageVal = Number.parseInt(age, 10);
    const startVal = Number.parseFloat(startWeight);
    const goalVal = Number.parseFloat(goalWeight);
    const targetVal = Number.parseInt(weeklyTarget, 10);

    const heightCm = unit === 'lbs' ? hVal * 2.54 : hVal;
    const startKg = unit === 'lbs' ? lbsToKg(startVal) : startVal;
    const goalKg = unit === 'lbs' ? lbsToKg(goalVal) : goalVal;

    if (!Number.isFinite(heightCm) || heightCm < 100 || heightCm > 250) {
      setError(`Enter a valid height (${unit === 'lbs' ? '40–98 in' : '100–250 cm'}).`);
      return;
    }
    if (!Number.isFinite(ageVal) || ageVal < 13 || ageVal > 100) {
      setError('Enter a valid age (13–100).');
      return;
    }
    if (!Number.isFinite(startKg) || startKg < 30 || startKg > 300) {
      setError('Enter a valid starting weight.');
      return;
    }
    if (!Number.isFinite(goalKg) || goalKg < 30 || goalKg > 300) {
      setError('Enter a valid goal weight.');
      return;
    }

    const profile: FitnessProfile = {
      heightCm: round1(heightCm),
      age: ageVal,
      sex,
      startWeightKg: round1(startKg),
      goalWeightKg: round1(goalKg),
      activityLevel,
      weightTrackingFrequency: 'weekly',
      weightUnit: unit,
      weeklyGymTarget: Math.max(1, Math.min(7, targetVal || 4)),
      whyIStartedBanner: 'Stronger body, calmer mind, steady discipline.',
      pauseModeActive: false,
      deloadWeekActive: false,
      streakFreezeTokens: 0,
      photoVaultPinHash: null,
      photoVaultRecoveryQuestion: null,
      photoVaultRecoveryAnswerHash: null,
      customSplitStyles: {},
      xpTotal: 0,
      lastRecalibratedWeightKg: round1(startKg),
    };

    const todayKey = getLocalDateKey();
    await db.transaction('rw', [db.settings, db.weightLogs], async () => {
      await db.settings.update('default', { fitnessProfile: profile });
      const existingToday = await db.weightLogs.where('date').equals(todayKey).first();
      if (!existingToday) {
        await db.weightLogs.add({
          date: todayKey,
          weightKg: round1(startKg),
          note: 'Starting weight',
          highSodiumOrHeavyMeal: false,
          updatedAt: todayKey,
        });
      }
    });
    onComplete();
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="mx-auto flex w-full max-w-md flex-col gap-3 rounded-2xl border p-4"
      style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--accent)' }}
    >
      <div className="flex items-center gap-2.5">
        <span
          className="flex h-10 w-10 items-center justify-center rounded-xl"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
        >
          <Dumbbell className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-base font-bold">Quick Fitness Setup</h1>
          <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
            Unlocks accurate offline BMI, Navy BF%, TDEE &amp; Goal charts
          </p>
        </div>
      </div>

      {/* Unit switch */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl border p-1" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
        {(['kg', 'lbs'] as const).map((u) => (
          <button
            key={u}
            type="button"
            onClick={() => {
              setUnit(u);
              setHeightInput(u === 'kg' ? '172' : '68');
              setStartWeight(u === 'kg' ? '78' : '172');
              setGoalWeight(u === 'kg' ? '70' : '154');
            }}
            className="min-h-[34px] rounded-lg text-xs font-semibold"
            style={{
              backgroundColor: unit === u ? 'var(--accent)' : 'transparent',
              color: unit === u ? 'var(--bg)' : 'var(--muted)',
            }}
          >
            {u === 'kg' ? 'Metric (kg / cm)' : 'Imperial (lbs / in)'}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <label className="block text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
          Height ({unit === 'kg' ? 'cm' : 'in'})
          <input
            type="number"
            step="0.1"
            value={heightInput}
            onChange={(e) => setHeightInput(e.target.value)}
            required
            className="mt-1 min-h-[42px] w-full rounded-xl border px-3 text-sm outline-none"
            style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
        </label>
        <label className="block text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
          Age
          <input
            type="number"
            value={age}
            onChange={(e) => setAge(e.target.value)}
            required
            className="mt-1 min-h-[42px] w-full rounded-xl border px-3 text-sm outline-none"
            style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
        </label>
        <label className="block text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
          Starting Weight ({unit})
          <input
            type="number"
            step="0.1"
            value={startWeight}
            onChange={(e) => setStartWeight(e.target.value)}
            required
            className="mt-1 min-h-[42px] w-full rounded-xl border px-3 text-sm outline-none"
            style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
        </label>
        <label className="block text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
          Goal Weight ({unit})
          <input
            type="number"
            step="0.1"
            value={goalWeight}
            onChange={(e) => setGoalWeight(e.target.value)}
            required
            className="mt-1 min-h-[42px] w-full rounded-xl border px-3 text-sm outline-none"
            style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
        </label>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
          Sex (for BMR / Navy BF%)
          <div className="mt-1 grid grid-cols-2 gap-1.5">
            {(['male', 'female'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSex(s)}
                className="min-h-[40px] rounded-xl border text-xs font-semibold capitalize"
                style={{
                  backgroundColor: sex === s ? 'var(--accent-soft)' : 'var(--elevated)',
                  borderColor: sex === s ? 'var(--accent)' : 'var(--border)',
                  color: sex === s ? 'var(--accent)' : 'var(--text)',
                }}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
        <label className="block text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
          Weekly Gym Target
          <select
            value={weeklyTarget}
            onChange={(e) => setWeeklyTarget(e.target.value)}
            className="mt-1 min-h-[40px] w-full rounded-xl border px-3 text-xs outline-none"
            style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            {[2, 3, 4, 5, 6, 7].map((n) => (
              <option key={n} value={n}>
                {n} days / week
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="block text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
        Activity Level (for TDEE)
        <select
          value={String(activityLevel)}
          onChange={(e) => setActivityLevel(Number(e.target.value) as ActivityLevel)}
          className="mt-1 min-h-[42px] w-full rounded-xl border px-3 text-xs outline-none"
          style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
        >
          {Object.entries(ACTIVITY_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </label>

      {error && (
        <p className="text-xs font-medium" style={{ color: 'var(--danger)' }}>
          {error}
        </p>
      )}

      <button
        type="submit"
        className="mt-1 min-h-[46px] w-full rounded-xl text-sm font-bold"
        style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
      >
        Save &amp; Open Fitness Hub
      </button>
    </form>
  );
}
