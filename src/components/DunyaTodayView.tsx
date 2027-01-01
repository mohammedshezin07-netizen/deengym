import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowRight,
  Check,
  Dumbbell,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { FARD_PRAYER_LABELS } from '../constants/prayer';
import {
  db,
  type GymStatus,
  type Habit,
  type HabitAnchor,
  type HabitLogStatus,
} from '../db/database';
import { formatLocalDateHeading, getLocalDateKey } from '../utils/dates';
import { formatWeight, getWeighInStatus } from '../utils/fitnessEngine';
import { computeAvoidDaysClean } from '../utils/streaks';
import { CleanCutCard } from './fitness/CleanCutCard';

interface DunyaTodayViewProps {
  onGoToGym: () => void;
  onGoToHabits: () => void;
}

const ANCHOR_ORDER: { id: HabitAnchor; label: string }[] = [
  { id: 'fajr', label: `After ${FARD_PRAYER_LABELS.fajr}` },
  { id: 'dhuhr', label: `After ${FARD_PRAYER_LABELS.dhuhr}` },
  { id: 'asr', label: `After ${FARD_PRAYER_LABELS.asr}` },
  { id: 'maghrib', label: `After ${FARD_PRAYER_LABELS.maghrib}` },
  { id: 'isha', label: `After ${FARD_PRAYER_LABELS.isha}` },
  { id: 'anytime', label: 'Anytime' },
];

const GYM_LABEL: Record<GymStatus, string> = {
  went: 'Went to Gym',
  rest: 'Rest Day',
  recovery: 'Active Recovery',
  sick: 'Sick',
  skipped: 'Skipped',
};

export function DunyaTodayView({
  onGoToGym,
  onGoToHabits,
}: DunyaTodayViewProps) {
  const todayKey = getLocalDateKey();
  const [confirmResetId, setConfirmResetId] = useState<number | null>(null);

  const gymLog = useLiveQuery(() => db.gymLogs.get(todayKey), [todayKey]);
  const settings = useLiveQuery(() => db.settings.get('default'));
  const weightLogs = useLiveQuery(() => db.weightLogs.toArray(), []) ?? [];
  const habits = useLiveQuery(() => db.habits.toArray(), []) ?? [];
  const habitLogs = useLiveQuery(() => db.habitLogs.toArray(), []) ?? [];

  const latestWeightLabel = useMemo(() => {
    const profile = settings?.fitnessProfile;
    if (!profile || weightLogs.length === 0) return null;
    const latest = [...weightLogs].sort((a, b) => b.date.localeCompare(a.date))[0];
    const status = getWeighInStatus(weightLogs, profile.weightTrackingFrequency, todayKey);
    return `${formatWeight(latest.weightKg, profile.weightUnit)}${status.due ? ' · Weigh-in due' : ''}`;
  }, [settings?.fitnessProfile, weightLogs, todayKey]);

  const activeHabits = useMemo(
    () => habits.filter((h) => !h.archived),
    [habits],
  );

  const buildHabits = useMemo(
    () => activeHabits.filter((h) => h.type === 'build'),
    [activeHabits],
  );

  const avoidHabits = useMemo(
    () => activeHabits.filter((h) => h.type === 'avoid'),
    [activeHabits],
  );

  const todayStatusByHabit = useMemo(() => {
    const map = new Map<number, HabitLogStatus>();
    for (const log of habitLogs) {
      if (log.date === todayKey) {
        map.set(log.habitId, log.status);
      }
    }
    return map;
  }, [habitLogs, todayKey]);

  const groupedBuild = useMemo(() => {
    const groups: { anchor: HabitAnchor; label: string; items: Habit[] }[] = [];
    for (const group of ANCHOR_ORDER) {
      const items = buildHabits.filter((h) => h.anchor === group.id);
      if (items.length > 0) {
        groups.push({ anchor: group.id, label: group.label, items });
      }
    }
    return groups;
  }, [buildHabits]);

  const handleSetHabitStatus = async (
    habitId: number,
    nextStatus: HabitLogStatus | 'clear',
  ) => {
    const existing = await db.habitLogs
      .where('[date+habitId]')
      .equals([todayKey, habitId])
      .first();

    if (nextStatus === 'clear' || existing?.status === nextStatus) {
      if (existing?.id !== undefined) {
        await db.habitLogs.delete(existing.id);
      }
      return;
    }

    if (existing?.id !== undefined) {
      await db.habitLogs.update(existing.id, { status: nextStatus });
    } else {
      await db.habitLogs.add({
        date: todayKey,
        habitId,
        status: nextStatus,
      });
    }
  };

  const handleConfirmResetAvoid = async (habitId: number) => {
    const existing = await db.habitLogs
      .where('[date+habitId]')
      .equals([todayKey, habitId])
      .first();

    if (existing?.id !== undefined) {
      await db.habitLogs.update(existing.id, { status: 'missed' });
    } else {
      await db.habitLogs.add({
        date: todayKey,
        habitId,
        status: 'missed',
      });
    }
    setConfirmResetId(null);
  };

  const doneCount = buildHabits.filter(
    (h) => h.id !== undefined && todayStatusByHabit.get(h.id) === 'done',
  ).length;
  const excusedCount = buildHabits.filter(
    (h) => h.id !== undefined && todayStatusByHabit.get(h.id) === 'excused',
  ).length;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-4 pb-8">
      <div>
        <p className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
          Daily Discipline
        </p>
        <h1 className="mt-0.5 text-xl font-bold tracking-tight">
          {formatLocalDateHeading(new Date())}
        </h1>
      </div>

      {/* Compact Gym Status Card linking to Gym Tab */}
      <button
        type="button"
        onClick={onGoToGym}
        className="flex min-h-[72px] w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor:
            gymLog?.status === 'went'
              ? 'var(--accent)'
              : gymLog?.status === 'skipped'
                ? 'var(--danger)'
                : 'var(--border)',
        }}
      >
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{
              backgroundColor:
                gymLog?.status === 'went'
                  ? 'var(--accent)'
                  : gymLog?.status === 'sick'
                    ? 'var(--warn-soft)'
                    : gymLog?.status === 'skipped'
                      ? 'var(--danger-soft)'
                      : 'var(--accent-soft)',
              color:
                gymLog?.status === 'went'
                  ? 'var(--bg)'
                  : gymLog?.status === 'sick'
                    ? 'var(--warn)'
                    : gymLog?.status === 'skipped'
                      ? 'var(--danger)'
                      : 'var(--accent)',
            }}
          >
            <Dumbbell className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold">
              {gymLog ? GYM_LABEL[gymLog.status] : 'Gym Not Logged Yet'}
            </p>
            <p className="truncate text-xs" style={{ color: 'var(--muted)' }}>
              {gymLog?.status === 'went' && gymLog.tags.length > 0
                ? gymLog.tags.join(' · ')
                : gymLog
                  ? 'Tap to edit today’s attendance'
                  : 'Log Today’s Gym / Weight'}
              {latestWeightLabel ? ` · ${latestWeightLabel}` : ''}
            </p>
          </div>
        </div>
        <ArrowRight className="h-4 w-4 shrink-0" style={{ color: 'var(--muted)' }} />
      </button>

      {/* Clutter-Free 1-Tap Clean Cut (Sugar & Oil) Tracker — Dunya Only */}
      <CleanCutCard />

      {/* Active Build Habits grouped by Prayer Anchor */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">Build Habits</h2>
            {buildHabits.length > 0 && (
              <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                {doneCount}/{buildHabits.length} done
                {excusedCount > 0 ? ` · ${excusedCount} excused` : ''}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onGoToHabits}
            className="text-xs font-semibold"
            style={{ color: 'var(--accent)' }}
          >
            Manage →
          </button>
        </div>

        {groupedBuild.length === 0 ? (
          <div
            className="rounded-2xl border border-dashed p-5 text-center text-xs"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--muted)',
            }}
          >
            <p>No active build habits yet.</p>
            <button
              type="button"
              onClick={onGoToHabits}
              className="mt-2 font-semibold underline"
              style={{ color: 'var(--accent)' }}
            >
              Add a habit
            </button>
          </div>
        ) : (
          groupedBuild.map((group) => (
            <div
              key={group.anchor}
              className="rounded-2xl border p-3.5"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
              }}
            >
              <p
                className="mb-2.5 text-[11px] font-semibold tracking-wider uppercase"
                style={{ color: 'var(--accent)' }}
              >
                {group.label}
              </p>

              <div className="space-y-2.5">
                {group.items.map((habit) => {
                  if (habit.id === undefined) return null;
                  const status = todayStatusByHabit.get(habit.id);
                  return (
                    <div
                      key={habit.id}
                      className="rounded-xl border p-2.5"
                      style={{
                        backgroundColor: 'var(--elevated)',
                        borderColor:
                          status === 'done'
                            ? 'var(--accent)'
                            : status === 'excused'
                              ? 'var(--warn)'
                              : 'var(--border)',
                      }}
                    >
                      <p className="mb-2 text-sm font-medium">{habit.title}</p>
                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleSetHabitStatus(habit.id!, 'done')}
                          aria-pressed={status === 'done'}
                          className="flex min-h-[36px] items-center justify-center gap-1 rounded-lg border text-[11px] font-semibold transition-colors"
                          style={{
                            backgroundColor:
                              status === 'done' ? 'var(--accent)' : 'var(--surface)',
                            borderColor:
                              status === 'done' ? 'transparent' : 'var(--border)',
                            color: status === 'done' ? 'var(--bg)' : 'var(--muted)',
                          }}
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Done</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleSetHabitStatus(habit.id!, 'excused')}
                          aria-pressed={status === 'excused'}
                          className="flex min-h-[36px] items-center justify-center gap-1 rounded-lg border text-[11px] font-semibold transition-colors"
                          style={{
                            backgroundColor:
                              status === 'excused' ? 'var(--warn-soft)' : 'var(--surface)',
                            borderColor:
                              status === 'excused' ? 'var(--warn)' : 'var(--border)',
                            color: status === 'excused' ? 'var(--warn)' : 'var(--muted)',
                          }}
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>Excused</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleSetHabitStatus(habit.id!, 'missed')}
                          aria-pressed={status === 'missed'}
                          className="flex min-h-[36px] items-center justify-center rounded-lg border text-[11px] font-semibold transition-colors"
                          style={{
                            backgroundColor:
                              status === 'missed' ? 'var(--danger-soft)' : 'var(--surface)',
                            borderColor:
                              status === 'missed' ? 'var(--danger)' : 'var(--border)',
                            color:
                              status === 'missed' ? 'var(--danger)' : 'var(--muted)',
                          }}
                        >
                          Missed
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </section>

      {/* Active Avoid Habits with Live Days Clean Counter & Reset Confirmation */}
      {avoidHabits.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center gap-1.5">
            <ShieldAlert className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            <h2 className="text-sm font-semibold">Avoid Habits (Days Clean)</h2>
          </div>

          {avoidHabits.map((habit) => {
            if (habit.id === undefined) return null;
            const daysClean = computeAvoidDaysClean(habit, habitLogs, todayKey);
            const isConfirming = confirmResetId === habit.id;

            return (
              <div
                key={habit.id}
                className="rounded-2xl border p-3.5"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                }}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{habit.title}</p>
                    <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                      <span
                        className="text-base font-bold tabular-nums"
                        style={{ color: 'var(--accent)' }}
                      >
                        {daysClean}
                      </span>{' '}
                      {daysClean === 1 ? 'day' : 'days'} clean
                    </p>
                  </div>

                  {!isConfirming && (
                    <button
                      type="button"
                      onClick={() => setConfirmResetId(habit.id!)}
                      className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl border px-3 text-xs font-semibold"
                      style={{
                        backgroundColor: 'var(--elevated)',
                        borderColor: 'var(--border)',
                        color: 'var(--danger)',
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset</span>
                    </button>
                  )}
                </div>

                {isConfirming && (
                  <div
                    className="mt-3 rounded-xl border p-3"
                    style={{
                      backgroundColor: 'var(--elevated)',
                      borderColor: 'var(--danger)',
                    }}
                  >
                    <p className="text-xs font-semibold">
                      Reset clean streak for &ldquo;{habit.title}&rdquo;?
                    </p>
                    <p className="mt-0.5 text-[11px]" style={{ color: 'var(--muted)' }}>
                      Logs today as a reset point in your habit history.
                    </p>
                    <div className="mt-2.5 flex gap-2">
                      <button
                        type="button"
                        onClick={() => void handleConfirmResetAvoid(habit.id!)}
                        className="min-h-[38px] flex-1 rounded-lg px-3 text-xs font-semibold"
                        style={{
                          backgroundColor: 'var(--danger)',
                          color: 'var(--bg)',
                        }}
                      >
                        Confirm Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResetId(null)}
                        className="min-h-[38px] rounded-lg border px-3 text-xs font-medium"
                        style={{
                          borderColor: 'var(--border)',
                          color: 'var(--muted)',
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
