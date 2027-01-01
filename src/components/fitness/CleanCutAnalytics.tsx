import { useMemo, useState } from 'react';
import { Flame, Sparkles } from 'lucide-react';
import type {
  CleanCutLevel,
  CleanEatingLog,
  DietComplianceEntry,
  GymLog,
} from '../../db/database';
import {
  computeCleanCutAnalytics,
  computeCleanCutCorrelation,
  type CleanCutDayCell,
  type CleanCutMetricAnalytics,
} from '../../utils/fitnessEngine';

interface CleanCutAnalyticsProps {
  cleanLogs: CleanEatingLog[];
  dietLogs: DietComplianceEntry[];
  gymLogs: GymLog[];
}

type MatrixMode = 'combined' | 'sugar' | 'oil';
type RangeMode = '7d' | '30d' | 'all';

function cellLevel(cell: CleanCutDayCell, mode: MatrixMode): CleanCutLevel | null {
  if (mode === 'sugar') return cell.sugarCut;
  if (mode === 'oil') return cell.oilCut;
  return cell.combined;
}

function cellStyle(level: CleanCutLevel | null): { bg: string; color: string; border: string } {
  if (level === 'clean') {
    return { bg: 'var(--accent)', color: 'var(--bg)', border: 'var(--accent)' };
  }
  if (level === 'light') {
    return { bg: 'var(--warn-soft)', color: 'var(--warn)', border: 'var(--warn)' };
  }
  if (level === 'heavy') {
    return { bg: 'var(--danger-soft)', color: 'var(--danger)', border: 'var(--danger)' };
  }
  return {
    bg: 'transparent',
    color: 'var(--muted)',
    border: 'var(--hairline, var(--border))',
  };
}

function formatLevel(level: CleanCutLevel | null): string {
  if (level === 'clean') return 'Clean';
  if (level === 'light') return 'Light';
  if (level === 'heavy') return 'Heavy';
  return 'Unlogged';
}

function MetricBreakdown({
  title,
  metric,
  range,
}: {
  title: string;
  metric: CleanCutMetricAnalytics;
  range: RangeMode;
}) {
  const stats =
    range === '7d' ? metric.window7 : range === '30d' ? metric.window30 : metric.allTime;
  return (
    <div
      className="rounded-xl p-3"
      style={{
        backgroundColor: 'var(--elevated)',
        border: '1px solid var(--hairline, var(--border))',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold">{title}</p>
        <span
          className="inline-flex items-center gap-0.5 text-[10px] font-bold tabular-nums"
          style={{ color: 'var(--accent)' }}
        >
          <Flame className="h-3 w-3" />
          {metric.currentStreak}d
          <span style={{ color: 'var(--muted)', fontWeight: 500 }}>
            {' '}· best {metric.bestStreak}d
          </span>
        </span>
      </div>
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full flex" style={{ backgroundColor: 'var(--surface)' }}>
        {stats.logged > 0 && (
          <>
            <div style={{ width: `${stats.pctClean}%`, backgroundColor: 'var(--accent)' }} />
            <div style={{ width: `${stats.pctLight}%`, backgroundColor: 'var(--warn)' }} />
            <div style={{ width: `${stats.pctHeavy}%`, backgroundColor: 'var(--danger)' }} />
          </>
        )}
      </div>
      <div className="mt-1.5 flex items-center justify-between text-[10px] tabular-nums">
        <span style={{ color: 'var(--accent)' }}>{stats.pctClean}% Clean</span>
        <span style={{ color: 'var(--warn)' }}>{stats.pctLight}% Light</span>
        <span style={{ color: 'var(--danger)' }}>{stats.pctHeavy}% Heavy</span>
      </div>
    </div>
  );
}

export function CleanCutAnalytics({
  cleanLogs,
  dietLogs,
  gymLogs,
}: CleanCutAnalyticsProps) {
  const [range, setRange] = useState<RangeMode>('30d');
  const [matrixMode, setMatrixMode] = useState<MatrixMode>('combined');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const analytics = useMemo(() => computeCleanCutAnalytics(cleanLogs), [cleanLogs]);
  const insight = useMemo(
    () => computeCleanCutCorrelation(cleanLogs, dietLogs, gymLogs),
    [cleanLogs, dietLogs, gymLogs],
  );

  const selectedCell = useMemo(
    () => (selectedDate ? analytics.days30.find((d) => d.date === selectedDate) ?? null : null),
    [selectedDate, analytics.days30],
  );

  return (
    <section
      className="space-y-3 rounded-2xl border p-4"
      style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--hairline, var(--border))' }}
      aria-label="Sugar and Oil Cut Analytics"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">Sugar &amp; Oil Cut Analytics</h2>
          <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
            {analytics.totalLoggedDays} days logged · Double Clean: {analytics.comboCurrentStreak}d (best {analytics.comboBestStreak}d)
          </p>
        </div>
        <div className="flex rounded-lg p-0.5" style={{ backgroundColor: 'var(--elevated)' }}>
          {(['7d', '30d', 'all'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className="rounded-md px-2 py-1 text-[10px] font-bold uppercase"
              style={{
                backgroundColor: range === r ? 'var(--accent)' : 'transparent',
                color: range === r ? 'var(--bg)' : 'var(--muted)',
              }}
            >
              {r === 'all' ? 'All' : r}
            </button>
          ))}
        </div>
      </div>

      {/* Sugar & Oil Streak + Compliance Breakdown */}
      <div className="space-y-2">
        <MetricBreakdown title="Sugar Cut" metric={analytics.sugar} range={range} />
        <MetricBreakdown title="Oil Cut" metric={analytics.oil} range={range} />
      </div>

      {/* 30-Day Heatmap Matrix */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold">Last 30 Days</p>
          <div className="flex rounded-lg p-0.5" style={{ backgroundColor: 'var(--elevated)' }}>
            {([
              { id: 'combined' as const, label: 'Combined' },
              { id: 'sugar' as const, label: 'Sugar' },
              { id: 'oil' as const, label: 'Oil' },
            ]).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMatrixMode(m.id)}
                className="rounded-md px-2 py-1 text-[10px] font-semibold"
                style={{
                  backgroundColor: matrixMode === m.id ? 'var(--accent)' : 'transparent',
                  color: matrixMode === m.id ? 'var(--bg)' : 'var(--muted)',
                }}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-10 gap-1">
          {analytics.days30.map((cell) => {
            const level = cellLevel(cell, matrixMode);
            const st = cellStyle(level);
            const active = selectedDate === cell.date;
            return (
              <button
                key={cell.date}
                type="button"
                onClick={() => setSelectedDate((p) => (p === cell.date ? null : cell.date))}
                aria-label={`${cell.date}: Sugar ${formatLevel(cell.sugarCut)}, Oil ${formatLevel(cell.oilCut)}`}
                className="flex aspect-square items-center justify-center rounded-md text-[9px] font-bold tabular-nums"
                style={{
                  backgroundColor: st.bg,
                  color: st.color,
                  border: active ? '2px solid var(--text)' : `1px solid ${st.border}`,
                }}
              >
                {Number(cell.date.slice(8, 10))}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 text-[9px]" style={{ color: 'var(--muted)' }}>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: 'var(--accent)' }} />
            Clean
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: 'var(--warn)' }} />
            Light
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: 'var(--danger)' }} />
            Heavy
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-sm border" style={{ borderColor: 'var(--hairline, var(--border))' }} />
            Unlogged
          </span>
        </div>

        {selectedCell && (
          <div
            className="rounded-xl px-3 py-2 text-[11px]"
            style={{
              backgroundColor: 'var(--elevated)',
              border: '1px solid var(--hairline, var(--border))',
            }}
          >
            <p className="font-semibold tabular-nums">
              {selectedCell.date} · Sugar: <span style={{ color: cellStyle(selectedCell.sugarCut).color === 'var(--bg)' ? 'var(--accent)' : cellStyle(selectedCell.sugarCut).color }}>{formatLevel(selectedCell.sugarCut)}</span> · Oil: <span style={{ color: cellStyle(selectedCell.oilCut).color === 'var(--bg)' ? 'var(--accent)' : cellStyle(selectedCell.oilCut).color }}>{formatLevel(selectedCell.oilCut)}</span>
            </p>
            {selectedCell.note && (
              <p className="mt-0.5 text-[10px]" style={{ color: 'var(--muted)' }}>
                {selectedCell.note}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Smart Offline Correlation Insight (>= 7 logged days) */}
      {insight && (
        <div
          className="flex items-start gap-2 rounded-xl px-3 py-2 text-[11px]"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--text)' }}
        >
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
          <span>{insight}</span>
        </div>
      )}
    </section>
  );
}
