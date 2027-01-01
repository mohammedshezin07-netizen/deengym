import { useMemo, useState } from 'react';
import { AlertTriangle, Calendar, Moon, Sparkles } from 'lucide-react';
import { buildHijriHighlightStrip, type HijriCalendarConfig } from '../utils/hijriCalendar';

interface HijriHighlightStripProps {
  onStartSunnahFast?: () => void;
  compact?: boolean;
  hijriConfig?: HijriCalendarConfig;
  showRamadanUI?: boolean;
  ramadanDay?: number;
}

/**
 * Sleek monthly/upcoming Hijri calendar strip highlighting:
 * White Days (13, 14, 15), Mondays & Thursdays, Day of Arafah, Ashura,
 * AND the 5 prohibited fasting days with gentle warnings.
 * Ramadan badge appears strictly when `showRamadanUI` is true.
 */
export function HijriHighlightStrip({
  onStartSunnahFast,
  compact = false,
  hijriConfig,
  showRamadanUI = false,
  ramadanDay,
}: HijriHighlightStripProps) {
  const days = useMemo(() => buildHijriHighlightStrip(14, new Date(), hijriConfig), [hijriConfig]);
  const [prohibitedTip, setProhibitedTip] = useState<string | null>(null);

  return (
    <section className="soft-card p-3.5" aria-label="Hijri Calendar Highlights">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
          <p className="text-xs font-semibold">Hijri Fasting Highlights</p>
        </div>
        {showRamadanUI && (
          <span
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            <Moon className="h-2.5 w-2.5" />
            {ramadanDay ? `Ramadan · Day ${ramadanDay}` : 'Ramadan Mubarak'}
          </span>
        )}
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {days.map((d, idx) => {
          const isSpecial = d.isArafah || d.isAshura || d.isRamadan;
          const isHighlighted = isSpecial || d.isWhiteDay || d.isMonThu;
          const isToday = idx === 0;
          return (
            <button
              key={d.gregorianKey}
              type="button"
              title={d.prohibitedReason ?? d.highlightLabel ?? undefined}
              onClick={() => {
                if (d.isProhibited && d.prohibitedReason) {
                  setProhibitedTip(d.prohibitedReason);
                } else {
                  setProhibitedTip(null);
                  onStartSunnahFast?.();
                }
              }}
              className="tap-press flex min-w-[54px] shrink-0 flex-col items-center rounded-2xl px-2 py-2 text-center"
              style={{
                backgroundColor: d.isProhibited
                  ? 'var(--danger-soft)'
                  : isSpecial
                    ? 'rgba(245, 158, 11, 0.16)'
                    : d.isWhiteDay
                      ? 'var(--accent-soft)'
                      : d.isMonThu
                        ? 'var(--elevated)'
                        : 'transparent',
                border: d.isProhibited
                  ? '1px solid var(--danger)'
                  : isToday
                    ? '1px solid var(--accent)'
                    : '1px solid var(--hairline, var(--border))',
              }}
            >
              <span className="text-[9px] font-semibold uppercase" style={{ color: d.isProhibited ? 'var(--danger)' : 'var(--muted)' }}>
                {isToday ? 'Today' : d.weekdayShort}
              </span>
              <span
                className="mt-0.5 text-sm font-bold tabular-nums"
                style={{
                  color: d.isProhibited
                    ? 'var(--danger)'
                    : isSpecial
                      ? '#F59E0B'
                      : d.isWhiteDay
                        ? 'var(--accent)'
                        : 'var(--text)',
                }}
              >
                {d.hijriDay}
              </span>
              <span
                className="text-[8px] leading-tight"
                style={{
                  color: d.isProhibited
                    ? 'var(--danger)'
                    : isHighlighted
                      ? 'var(--accent)'
                      : 'var(--muted)',
                }}
              >
                {d.isProhibited
                  ? 'No Fast'
                  : d.isArafah
                    ? 'Arafah'
                    : d.isAshura
                      ? 'Ashura'
                      : d.isWhiteDay
                        ? 'White'
                        : d.isRamadan
                          ? 'Sawm'
                          : d.isMonThu
                            ? 'Sunnah'
                            : d.hijriMonthName.slice(0, 3)}
              </span>
            </button>
          );
        })}
      </div>

      {prohibitedTip && (
        <div
          className="mt-2 flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[10px] font-semibold"
          style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
        >
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>{prohibitedTip}</span>
        </div>
      )}

      {!compact && onStartSunnahFast && (
        <button
          type="button"
          onClick={onStartSunnahFast}
          className="tap-press mt-2 flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-xl text-[11px] font-semibold"
          style={{ backgroundColor: 'var(--elevated)', color: 'var(--accent)' }}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Open Fasting Hub to Start Sunnah Fast</span>
        </button>
      )}
    </section>
  );
}
