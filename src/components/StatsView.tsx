import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { getLastNDaysKeys, getLocalDateKey, normalizeToLocalDateKey } from '../utils/dates';
import {
  buildNamazDailyScores,
  computeGymStats,
  computeHabitStats,
  computeNamazStats,
  type StreakSummary,
} from '../utils/streaks';
import { Heatmap, type HeatmapCellData } from './Heatmap';

export function StatsView() {
  const todayKey = getLocalDateKey();

  const namazLogs = useLiveQuery(() => db.namazLogs.toArray(), []) ?? [];
  const gymLogs = useLiveQuery(() => db.gymLogs.toArray(), []) ?? [];
  const habits = useLiveQuery(() => db.habits.toArray(), []) ?? [];
  const habitLogs = useLiveQuery(() => db.habitLogs.toArray(), []) ?? [];

  const activeHabits = useMemo(
    () => habits.filter((h) => !h.archived && h.id !== undefined),
    [habits],
  );

  const [selectedHabitId, setSelectedHabitId] = useState<number | ''>('');

  const effectiveHabit = useMemo(() => {
    if (activeHabits.length === 0) return null;
    if (selectedHabitId !== '') {
      const found = activeHabits.find((h) => h.id === selectedHabitId);
      if (found) return found;
    }
    return activeHabits[0] ?? null;
  }, [activeHabits, selectedHabitId]);

  // 1) Namaz 365-day heatmap data (0..5 intensity)
  const namazScores = useMemo(() => buildNamazDailyScores(namazLogs), [namazLogs]);
  const namazStats = useMemo(
    () => computeNamazStats(namazScores, todayKey),
    [namazScores, todayKey],
  );

  const namazHeatmap = useMemo(() => {
    const map = new Map<string, HeatmapCellData>();
    for (const [dateKey, score] of namazScores.entries()) {
      const clamped = Math.max(0, Math.min(5, score));
      let color = 'var(--elevated)';
      if (clamped === 1) color = 'color-mix(in srgb, var(--accent-deen) 25%, var(--elevated))';
      else if (clamped === 2) color = 'color-mix(in srgb, var(--accent-deen) 42%, var(--elevated))';
      else if (clamped === 3) color = 'color-mix(in srgb, var(--accent-deen) 60%, var(--elevated))';
      else if (clamped === 4) color = 'color-mix(in srgb, var(--accent-deen) 80%, var(--elevated))';
      else if (clamped === 5) color = 'var(--accent-deen)';
      map.set(dateKey, {
        color,
        label: `${clamped}/5 on time / Jama'ah`,
      });
    }
    return map;
  }, [namazScores]);

  // 2) Gym 365-day heatmap data
  const gymStats = useMemo(
    () => computeGymStats(gymLogs, todayKey),
    [gymLogs, todayKey],
  );

  const gymHeatmap = useMemo(() => {
    const map = new Map<string, HeatmapCellData>();
    for (const log of gymLogs) {
      if (log.status === 'went') {
        map.set(log.date, {
          color: 'var(--accent-dunya)',
          label: log.tags.length > 0 ? `Went · ${log.tags.join(', ')}` : 'Went to Gym',
        });
      } else if (log.status === 'rest') {
        map.set(log.date, {
          color: 'color-mix(in srgb, var(--accent-dunya) 35%, var(--elevated))',
          label: 'Rest Day (streak preserved)',
        });
      } else if (log.status === 'recovery') {
        map.set(log.date, {
          color: 'rgba(56, 189, 248, 0.55)',
          label: 'Active Recovery (streak preserved)',
        });
      } else if (log.status === 'sick') {
        map.set(log.date, {
          color: 'var(--warn)',
          label: 'Sick (streak preserved)',
        });
      } else {
        map.set(log.date, {
          color: 'var(--danger)',
          label: 'Skipped',
        });
      }
    }
    return map;
  }, [gymLogs]);

  // 3) Individual Habit 365-day heatmap data
  const habitStats = useMemo(
    () =>
      effectiveHabit
        ? computeHabitStats(effectiveHabit, habitLogs, todayKey)
        : null,
    [effectiveHabit, habitLogs, todayKey],
  );

  const habitHeatmap = useMemo(() => {
    const map = new Map<string, HeatmapCellData>();
    if (!effectiveHabit || effectiveHabit.id === undefined) return map;

    if (effectiveHabit.type === 'avoid') {
      const createdKey = normalizeToLocalDateKey(effectiveHabit.createdAt);
      const slips = new Set(
        habitLogs
          .filter((l) => l.habitId === effectiveHabit.id && l.status === 'missed')
          .map((l) => l.date),
      );
      for (const key of getLastNDaysKeys(365)) {
        if (key < createdKey) continue;
        if (slips.has(key)) {
          map.set(key, { color: 'var(--danger)', label: 'Reset logged' });
        } else {
          map.set(key, { color: 'var(--accent)', label: 'Clean day' });
        }
      }
      return map;
    }

    for (const log of habitLogs) {
      if (log.habitId !== effectiveHabit.id) continue;
      if (log.status === 'done') {
        map.set(log.date, { color: 'var(--accent)', label: 'Done' });
      } else if (log.status === 'excused') {
        map.set(log.date, { color: 'var(--warn)', label: 'Excused (streak safe)' });
      } else {
        map.set(log.date, { color: 'var(--danger)', label: 'Missed' });
      }
    }
    return map;
  }, [effectiveHabit, habitLogs]);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-4 pb-8">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Stats &amp; Heatmaps</h1>
        <p className="text-xs" style={{ color: 'var(--muted)' }}>
          365-day local consistency grids. Scroll horizontally or tap any square.
        </p>
      </div>

      {/* Namaz Score Section */}
      <section
        className="rounded-2xl border p-4"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
        }}
      >
        <StatsRow stats={namazStats} unit="5/5 days" />
        <div className="my-3 h-px w-full" style={{ backgroundColor: 'var(--border)' }} />
        <Heatmap
          title="Namaz Score"
          subtitle="Daily Fard prayers prayed on time or in Jama'ah (0–5)"
          data={namazHeatmap}
          legend={[
            { label: '0', color: 'var(--elevated)' },
            { label: '1–2', color: 'color-mix(in srgb, var(--accent-deen) 35%, var(--elevated))' },
            { label: '3–4', color: 'color-mix(in srgb, var(--accent-deen) 70%, var(--elevated))' },
            { label: '5/5', color: 'var(--accent-deen)' },
          ]}
        />
      </section>

      {/* Gym Attendance Section */}
      <section
        className="rounded-2xl border p-4"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
        }}
      >
        <StatsRow stats={gymStats} unit="streak" />
        <div className="my-3 h-px w-full" style={{ backgroundColor: 'var(--border)' }} />
        <Heatmap
          title="Gym Attendance"
          subtitle="Rest & Sick preserve your active streak"
          data={gymHeatmap}
          legend={[
            { label: 'Went', color: 'var(--accent-dunya)' },
            { label: 'Rest', color: 'color-mix(in srgb, var(--accent-dunya) 35%, var(--elevated))' },
            { label: 'Recovery', color: 'rgba(56, 189, 248, 0.55)' },
            { label: 'Sick', color: 'var(--warn)' },
            { label: 'Skipped', color: 'var(--danger)' },
          ]}
        />
      </section>

      {/* Individual Habit Heatmap */}
      <section
        className="rounded-2xl border p-4"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Individual Habit</h2>
          {activeHabits.length > 0 && (
            <select
              aria-label="Select habit for heatmap"
              value={effectiveHabit?.id ?? ''}
              onChange={(e) => setSelectedHabitId(Number(e.target.value))}
              className="min-h-[36px] max-w-[200px] rounded-xl border px-2.5 text-xs font-medium outline-none"
              style={{
                backgroundColor: 'var(--elevated)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              {activeHabits.map((habit) => (
                <option key={habit.id} value={habit.id}>
                  {habit.title}
                </option>
              ))}
            </select>
          )}
        </div>

        {!effectiveHabit || !habitStats ? (
          <p className="py-4 text-center text-xs" style={{ color: 'var(--muted)' }}>
            Create an active habit in the Habits tab to track its 365-day grid.
          </p>
        ) : (
          <>
            <StatsRow
              stats={habitStats}
              unit={effectiveHabit.type === 'avoid' ? 'clean' : 'streak'}
            />
            <div className="my-3 h-px w-full" style={{ backgroundColor: 'var(--border)' }} />
            <Heatmap
              title={effectiveHabit.title}
              subtitle={
                effectiveHabit.type === 'avoid'
                  ? 'Avoid habit · clean days vs resets'
                  : 'Build habit · done, excused, and missed days'
              }
              data={habitHeatmap}
              legend={
                effectiveHabit.type === 'avoid'
                  ? [
                      { label: 'Clean', color: 'var(--accent)' },
                      { label: 'Reset', color: 'var(--danger)' },
                    ]
                  : [
                      { label: 'Done', color: 'var(--accent)' },
                      { label: 'Excused', color: 'var(--warn)' },
                      { label: 'Missed', color: 'var(--danger)' },
                    ]
              }
            />
          </>
        )}
      </section>
    </div>
  );
}

function StatsRow({ stats, unit }: { stats: StreakSummary; unit: string }) {
  return (
    <div className="grid grid-cols-3 gap-2 text-center">
      <div
        className="rounded-xl border py-2"
        style={{
          backgroundColor: 'var(--elevated)',
          borderColor: 'var(--border)',
        }}
      >
        <p className="text-lg font-bold tabular-nums leading-tight">{stats.current}</p>
        <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
          Current ({unit})
        </p>
      </div>
      <div
        className="rounded-xl border py-2"
        style={{
          backgroundColor: 'var(--elevated)',
          borderColor: 'var(--border)',
        }}
      >
        <p className="text-lg font-bold tabular-nums leading-tight">{stats.longest}</p>
        <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
          Longest
        </p>
      </div>
      <div
        className="rounded-xl border py-2"
        style={{
          backgroundColor: 'var(--elevated)',
          borderColor: 'var(--border)',
        }}
      >
        <p className="text-lg font-bold tabular-nums leading-tight">
          {stats.completion30d}%
        </p>
        <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
          30-Day
        </p>
      </div>
    </div>
  );
}
