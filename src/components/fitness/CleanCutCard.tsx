import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, Flame, Plus } from 'lucide-react';
import {
  db,
  saveCleanCutNote,
  toggleCleanCutField,
  type CleanCutLevel,
} from '../../db/database';
import { getLocalDateKey } from '../../utils/dates';
import { computeCleanCutAnalytics } from '../../utils/fitnessEngine';
import { triggerLightHaptic } from '../../utils/haptics';

interface CleanCutCardProps {
  compact?: boolean;
}

const LEVEL_OPTIONS: {
  id: CleanCutLevel;
  label: string;
  activeBg: string;
  activeColor: string;
  activeBorder: string;
}[] = [
  {
    id: 'clean',
    label: 'Clean',
    activeBg: 'var(--accent)',
    activeColor: 'var(--bg)',
    activeBorder: 'var(--accent)',
  },
  {
    id: 'light',
    label: 'Light',
    activeBg: 'var(--warn-soft)',
    activeColor: 'var(--warn)',
    activeBorder: 'var(--warn)',
  },
  {
    id: 'heavy',
    label: 'Heavy',
    activeBg: 'var(--danger-soft)',
    activeColor: 'var(--danger)',
    activeBorder: 'var(--danger)',
  },
];

export function CleanCutCard({ compact = false }: CleanCutCardProps) {
  const todayKey = getLocalDateKey();
  const allLogs = useLiveQuery(() => db.cleanEatingLogs.toArray(), []) ?? [];
  const todayRow = useMemo(
    () => allLogs.find((r) => r.date === todayKey),
    [allLogs, todayKey],
  );
  const analytics = useMemo(
    () => computeCleanCutAnalytics(allLogs, todayKey),
    [allLogs, todayKey],
  );

  const [noteOpen, setNoteOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [savedTick, setSavedTick] = useState(false);

  useEffect(() => {
    setNoteDraft(todayRow?.note ?? '');
  }, [todayRow?.note, todayKey]);

  const showNoteBox =
    noteOpen ||
    Boolean(todayRow?.note) ||
    todayRow?.sugarCut === 'light' ||
    todayRow?.sugarCut === 'heavy' ||
    todayRow?.oilCut === 'light' ||
    todayRow?.oilCut === 'heavy';

  const handleTap = async (field: 'sugarCut' | 'oilCut', level: CleanCutLevel) => {
    triggerLightHaptic();
    const next = await toggleCleanCutField(todayKey, field, level);
    if (next === 'light' || next === 'heavy') {
      setNoteOpen(true);
    }
  };

  const handleSaveNote = async () => {
    await saveCleanCutNote(todayKey, noteDraft);
    setSavedTick(true);
    window.setTimeout(() => setSavedTick(false), 1200);
  };

  const rows: {
    field: 'sugarCut' | 'oilCut';
    label: string;
    value: CleanCutLevel | null;
    streak: number;
  }[] = [
    {
      field: 'sugarCut',
      label: 'Sugar Cut',
      value: todayRow?.sugarCut ?? null,
      streak: analytics.sugar.currentStreak,
    },
    {
      field: 'oilCut',
      label: 'Oil Cut',
      value: todayRow?.oilCut ?? null,
      streak: analytics.oil.currentStreak,
    },
  ];

  return (
    <section
      className={compact ? 'mt-3.5 border-t pt-3' : 'soft-card p-4'}
      style={{
        borderColor: compact ? 'var(--hairline, var(--border))' : undefined,
      }}
      aria-label="Clean Cut Sugar and Oil Tracker"
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className={compact ? 'text-xs font-semibold' : 'text-sm font-semibold'}>
            Clean Cut <span style={{ color: 'var(--muted)', fontWeight: 500 }}>(Sugar &amp; Oil)</span>
          </h2>
          {!compact && (
            <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
              Tap active pill again to clear
            </p>
          )}
        </div>
        {!showNoteBox && (
          <button
            type="button"
            onClick={() => setNoteOpen(true)}
            className="inline-flex min-h-[28px] items-center gap-1 rounded-lg px-2 text-[10px] font-semibold"
            style={{ backgroundColor: 'var(--elevated)', color: 'var(--muted)' }}
          >
            <Plus className="h-3 w-3" />
            <span>Note</span>
          </button>
        )}
      </div>

      <div className="space-y-2.5">
        {rows.map((row) => (
          <div key={row.field} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold" style={{ color: 'var(--text)' }}>
                {row.label}
              </span>
              {row.streak > 0 && (
                <span
                  className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  <Flame className="h-2.5 w-2.5" />
                  {row.streak}d
                </span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {LEVEL_OPTIONS.map((opt) => {
                const active = row.value === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => void handleTap(row.field, opt.id)}
                    className="tap-press min-h-[38px] rounded-xl border px-2 text-[11px] font-semibold transition-colors"
                    style={{
                      backgroundColor: active ? opt.activeBg : 'var(--elevated)',
                      color: active ? opt.activeColor : 'var(--muted)',
                      borderColor: active ? opt.activeBorder : 'var(--hairline, transparent)',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {showNoteBox && (
        <div className="mt-2.5 flex gap-1.5">
          <input
            type="text"
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleSaveNote();
              }
            }}
            placeholder="Optional note (e.g. tea with little sugar)"
            className="min-h-[36px] flex-1 rounded-xl px-3 text-[11px] outline-none"
            style={{
              backgroundColor: 'var(--elevated)',
              color: 'var(--text)',
              border: '1px solid var(--hairline, var(--border))',
            }}
          />
          <button
            type="button"
            onClick={() => void handleSaveNote()}
            aria-label="Save note"
            className="tap-press inline-flex min-h-[36px] items-center justify-center rounded-xl px-3 text-[11px] font-semibold"
            style={{
              backgroundColor: savedTick ? 'var(--accent)' : 'var(--elevated)',
              color: savedTick ? 'var(--bg)' : 'var(--accent)',
              border: '1px solid var(--hairline, var(--border))',
            }}
          >
            {savedTick ? <Check className="h-3.5 w-3.5" /> : 'Save'}
          </button>
        </div>
      )}
    </section>
  );
}
