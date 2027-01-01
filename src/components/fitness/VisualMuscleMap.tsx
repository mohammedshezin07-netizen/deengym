import { useMemo } from 'react';
import type { GymLog } from '../../db/database';
import { addDaysToKey, getLocalDateKey } from '../../utils/dates';

type MuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'core'
  | 'legs'
  | 'cardio';

function mapTagsToMuscles(tags: string[]): Set<MuscleGroup> {
  const trained = new Set<MuscleGroup>();
  for (const raw of tags) {
    const t = raw.toLowerCase();
    if (/chest|push|pec/.test(t)) trained.add('chest');
    if (/wing|back|lat|pull|row/.test(t)) trained.add('back');
    if (/shoulder|delt|overhead/.test(t)) trained.add('shoulders');
    if (/bicep|arm|pull/.test(t)) trained.add('biceps');
    if (/tricep|arm|push/.test(t)) trained.add('triceps');
    if (/core|ab|plank/.test(t)) trained.add('core');
    if (/leg|quad|ham|calf|squat|glute/.test(t)) trained.add('legs');
    if (/cardio|aerob|run|cycl|walk|hiit|football/.test(t)) trained.add('cardio');
  }
  return trained;
}

const MUSCLE_LABELS: { id: MuscleGroup; label: string }[] = [
  { id: 'chest', label: 'Chest' },
  { id: 'back', label: 'Back / Wings' },
  { id: 'shoulders', label: 'Shoulders' },
  { id: 'biceps', label: 'Biceps' },
  { id: 'triceps', label: 'Triceps' },
  { id: 'core', label: 'Core' },
  { id: 'legs', label: 'Legs' },
  { id: 'cardio', label: 'Cardio' },
];

interface VisualMuscleMapProps {
  gymLogs: GymLog[];
}

export function VisualMuscleMap({ gymLogs }: VisualMuscleMapProps) {
  const trainedThisWeek = useMemo(() => {
    const today = getLocalDateKey();
    const weekStart = addDaysToKey(today, -6);
    const allTags: string[] = [];
    for (const log of gymLogs) {
      if (log.status !== 'went') continue;
      if (log.date >= weekStart && log.date <= today) {
        allTags.push(...log.tags);
        if (log.cardioTag) allTags.push(log.cardioTag);
        if (log.cardioModalities?.length) allTags.push(...log.cardioModalities);
      }
    }
    return mapTagsToMuscles(allTags);
  }, [gymLogs]);

  const fillFor = (m: MuscleGroup) =>
    trainedThisWeek.has(m) ? 'var(--accent)' : 'var(--elevated)';
  const strokeFor = (m: MuscleGroup) =>
    trainedThisWeek.has(m) ? 'var(--accent)' : 'var(--border)';

  return (
    <section
      className="rounded-2xl border p-4"
      style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
    >
      <div className="mb-2 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold">Visual Muscle Map</h2>
          <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
            Muscles trained in the last 7 days
          </p>
        </div>
        <span
          className="rounded-lg px-2 py-0.5 text-[10px] font-semibold tabular-nums"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
        >
          {trainedThisWeek.size}/8 hit
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 py-1">
        {/* Front Body */}
        <div className="flex flex-col items-center">
          <svg viewBox="0 0 120 215" className="h-44 w-28" aria-label="Front muscle map">
            {/* Head */}
            <circle cx="60" cy="20" r="14" fill="var(--elevated)" stroke="var(--border)" strokeWidth="2" />
            {/* Shoulders */}
            <ellipse cx="32" cy="52" rx="11" ry="9" fill={fillFor('shoulders')} stroke={strokeFor('shoulders')} strokeWidth="1.5" />
            <ellipse cx="88" cy="52" rx="11" ry="9" fill={fillFor('shoulders')} stroke={strokeFor('shoulders')} strokeWidth="1.5" />
            {/* Chest */}
            <rect x="38" y="45" width="44" height="26" rx="8" fill={fillFor('chest')} stroke={strokeFor('chest')} strokeWidth="1.5" />
            {/* Biceps */}
            <rect x="20" y="61" width="13" height="30" rx="6" fill={fillFor('biceps')} stroke={strokeFor('biceps')} strokeWidth="1.5" />
            <rect x="87" y="61" width="13" height="30" rx="6" fill={fillFor('biceps')} stroke={strokeFor('biceps')} strokeWidth="1.5" />
            {/* Forearms */}
            <rect x="17" y="94" width="11" height="28" rx="5" fill="var(--elevated)" stroke="var(--border)" strokeWidth="1.2" />
            <rect x="92" y="94" width="11" height="28" rx="5" fill="var(--elevated)" stroke="var(--border)" strokeWidth="1.2" />
            {/* Core / Abs */}
            <rect x="42" y="74" width="36" height="44" rx="7" fill={fillFor('core')} stroke={strokeFor('core')} strokeWidth="1.5" />
            {/* Quads / Legs */}
            <rect x="38" y="122" width="19" height="48" rx="8" fill={fillFor('legs')} stroke={strokeFor('legs')} strokeWidth="1.5" />
            <rect x="63" y="122" width="19" height="48" rx="8" fill={fillFor('legs')} stroke={strokeFor('legs')} strokeWidth="1.5" />
            {/* Calves */}
            <rect x="40" y="174" width="15" height="34" rx="6" fill={fillFor('legs')} stroke={strokeFor('legs')} strokeWidth="1.5" opacity="0.85" />
            <rect x="65" y="174" width="15" height="34" rx="6" fill={fillFor('legs')} stroke={strokeFor('legs')} strokeWidth="1.5" opacity="0.85" />
          </svg>
          <span className="mt-1 text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
            Front
          </span>
        </div>

        {/* Back Body */}
        <div className="flex flex-col items-center">
          <svg viewBox="0 0 120 215" className="h-44 w-28" aria-label="Back muscle map">
            {/* Head */}
            <circle cx="60" cy="20" r="14" fill="var(--elevated)" stroke="var(--border)" strokeWidth="2" />
            {/* Rear Shoulders */}
            <ellipse cx="32" cy="52" rx="11" ry="9" fill={fillFor('shoulders')} stroke={strokeFor('shoulders')} strokeWidth="1.5" />
            <ellipse cx="88" cy="52" rx="11" ry="9" fill={fillFor('shoulders')} stroke={strokeFor('shoulders')} strokeWidth="1.5" />
            {/* Back / Lats (Wings) */}
            <path
              d="M36 45 H84 L79 102 H41 Z"
              fill={fillFor('back')}
              stroke={strokeFor('back')}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Triceps */}
            <rect x="20" y="61" width="13" height="30" rx="6" fill={fillFor('triceps')} stroke={strokeFor('triceps')} strokeWidth="1.5" />
            <rect x="87" y="61" width="13" height="30" rx="6" fill={fillFor('triceps')} stroke={strokeFor('triceps')} strokeWidth="1.5" />
            {/* Forearms */}
            <rect x="17" y="94" width="11" height="28" rx="5" fill="var(--elevated)" stroke="var(--border)" strokeWidth="1.2" />
            <rect x="92" y="94" width="11" height="28" rx="5" fill="var(--elevated)" stroke="var(--border)" strokeWidth="1.2" />
            {/* Lower Back / Core */}
            <rect x="43" y="104" width="34" height="16" rx="5" fill={fillFor('core')} stroke={strokeFor('core')} strokeWidth="1.5" opacity="0.9" />
            {/* Hamstrings / Glutes */}
            <rect x="38" y="122" width="19" height="48" rx="8" fill={fillFor('legs')} stroke={strokeFor('legs')} strokeWidth="1.5" />
            <rect x="63" y="122" width="19" height="48" rx="8" fill={fillFor('legs')} stroke={strokeFor('legs')} strokeWidth="1.5" />
            {/* Calves */}
            <rect x="40" y="174" width="15" height="34" rx="6" fill={fillFor('legs')} stroke={strokeFor('legs')} strokeWidth="1.5" opacity="0.85" />
            <rect x="65" y="174" width="15" height="34" rx="6" fill={fillFor('legs')} stroke={strokeFor('legs')} strokeWidth="1.5" opacity="0.85" />
          </svg>
          <span className="mt-1 text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
            Back
          </span>
        </div>
      </div>

      {/* Compact legend pills */}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {MUSCLE_LABELS.map((m) => {
          const hit = trainedThisWeek.has(m.id);
          return (
            <span
              key={m.id}
              className="rounded-lg border px-2 py-0.5 text-[10px] font-semibold"
              style={{
                backgroundColor: hit ? 'var(--accent-soft)' : 'var(--elevated)',
                borderColor: hit ? 'var(--accent)' : 'var(--border)',
                color: hit ? 'var(--accent)' : 'var(--muted)',
              }}
            >
              {hit ? `✓ ${m.label}` : m.label}
            </span>
          );
        })}
      </div>
    </section>
  );
}
