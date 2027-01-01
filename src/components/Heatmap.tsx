import { useEffect, useMemo, useRef, useState } from 'react';
import { getLastNDaysKeys, parseLocalDateKey } from '../utils/dates';

export interface HeatmapCellData {
  /** Custom CSS background color for this day. Falls back to subtle empty surface. */
  color: string;
  /** Tooltip / tap readout text describing the day. */
  label: string;
}

export interface HeatmapLegendItem {
  label: string;
  color: string;
}

interface HeatmapProps {
  title: string;
  subtitle?: string;
  /** Map keyed by local YYYY-MM-DD date string. */
  data: Map<string, HeatmapCellData>;
  /** Number of days to show (defaults to 365). */
  days?: number;
  legend: HeatmapLegendItem[];
  emptyColor?: string;
  emptyLabel?: string;
}

interface WeekColumn {
  dates: (string | null)[];
  monthLabel: string | null;
}

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const WEEKDAY_LABELS = ['', 'M', '', 'W', '', 'F', ''];

export function Heatmap({
  title,
  subtitle,
  data,
  days = 365,
  legend,
  emptyColor = 'var(--elevated)',
  emptyLabel = 'No log',
}: HeatmapProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const weeks = useMemo<WeekColumn[]>(() => {
    const keys = getLastNDaysKeys(days);
    const cols: WeekColumn[] = [];
    let currentWeek: (string | null)[] = [];
    let lastLabeledMonth = -1;

    // Pad leading days before the first date's weekday (Sunday = 0)
    const firstDate = parseLocalDateKey(keys[0]);
    const leadingPad = firstDate.getDay();
    for (let i = 0; i < leadingPad; i += 1) {
      currentWeek.push(null);
    }

    const pushWeek = (weekDates: (string | null)[]) => {
      let monthLabel: string | null = null;
      for (const dateKey of weekDates) {
        if (!dateKey) continue;
        const d = parseLocalDateKey(dateKey);
        const month = d.getMonth();
        if (d.getDate() === 1 || (cols.length === 0 && lastLabeledMonth === -1)) {
          if (month !== lastLabeledMonth) {
            monthLabel = MONTH_SHORT[month] ?? null;
            lastLabeledMonth = month;
          }
          break;
        }
      }
      cols.push({ dates: weekDates, monthLabel });
    };

    for (const key of keys) {
      currentWeek.push(key);
      if (currentWeek.length === 7) {
        pushWeek(currentWeek);
        currentWeek = [];
      }
    }

    if (currentWeek.length > 0) {
      while (currentWeek.length < 7) {
        currentWeek.push(null);
      }
      pushWeek(currentWeek);
    }

    return cols;
  }, [days]);

  // Smoothly scroll to the latest week on mount
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ left: el.scrollWidth, behavior: 'auto' });
  }, [weeks.length]);

  const selectedEntry = selectedDate ? data.get(selectedDate) : undefined;

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">{title}</h3>
          {subtitle && (
            <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
              {subtitle}
            </p>
          )}
        </div>
        {selectedDate && (
          <div
            className="rounded-lg border px-2 py-1 text-right text-[10px] leading-tight"
            style={{
              backgroundColor: 'var(--elevated)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            <p className="font-semibold tabular-nums">{selectedDate}</p>
            <p style={{ color: 'var(--muted)' }}>
              {selectedEntry?.label ?? emptyLabel}
            </p>
          </div>
        )}
      </div>

      {/* Scrollable Heatmap Grid */}
      <div className="flex gap-1.5">
        {/* Weekday rail */}
        <div className="mt-[18px] flex shrink-0 flex-col gap-[3px] pr-0.5 text-[9px] font-medium" style={{ color: 'var(--muted)' }}>
          {WEEKDAY_LABELS.map((label, idx) => (
            <span key={idx} className="flex h-[11px] items-center justify-end leading-none">
              {label}
            </span>
          ))}
        </div>

        <div
          ref={scrollRef}
          className="flex-1 overflow-x-auto pb-1"
          style={{ scrollBehavior: 'smooth', WebkitOverflowScrolling: 'touch' }}
        >
          <div className="inline-flex gap-[3px]">
            {weeks.map((week, weekIdx) => (
              <div key={weekIdx} className="flex flex-col gap-[3px]">
                <div
                  className="h-[15px] text-[9px] font-medium leading-none whitespace-nowrap"
                  style={{ color: 'var(--muted)' }}
                >
                  {week.monthLabel ?? ''}
                </div>
                {week.dates.map((dateKey, dayIdx) => {
                  if (!dateKey) {
                    return <span key={dayIdx} className="h-[11px] w-[11px]" />;
                  }
                  const entry = data.get(dateKey);
                  const isSelected = selectedDate === dateKey;
                  return (
                    <button
                      key={dateKey}
                      type="button"
                      onClick={() =>
                        setSelectedDate((prev) => (prev === dateKey ? null : dateKey))
                      }
                      aria-label={`${dateKey}: ${entry?.label ?? emptyLabel}`}
                      title={`${dateKey}: ${entry?.label ?? emptyLabel}`}
                      className="h-[11px] w-[11px] rounded-[2.5px] transition-transform active:scale-125"
                      style={{
                        backgroundColor: entry?.color ?? emptyColor,
                        border: isSelected
                          ? '1.5px solid var(--text)'
                          : '1px solid rgba(128,128,128,0.14)',
                      }}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-[10px]" style={{ color: 'var(--muted)' }}>
        {legend.map((item) => (
          <span key={item.label} className="inline-flex items-center gap-1">
            <span
              className="inline-block h-2.5 w-2.5 rounded-[2px] border"
              style={{
                backgroundColor: item.color,
                borderColor: 'rgba(128,128,128,0.2)',
              }}
            />
            <span>{item.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
