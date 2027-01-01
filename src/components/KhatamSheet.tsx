import { useState } from 'react';
import { Award, CheckCircle2, RotateCcw, Sparkles } from 'lucide-react';
import type { KhatamState } from '../db/database';
import type { KhatamProgressStats } from '../utils/khatamEngine';
import { BottomSheet } from './BottomSheet';

interface KhatamSheetProps {
  open: boolean;
  onClose: () => void;
  khatam: KhatamState;
  stats: KhatamProgressStats;
  dailyGoal: number;
  onResumeKhatam: () => void;
  onCompleteAndStartNew: () => void;
  onResetKhatam: () => void;
  onJumpToJuz: (juz: number) => void;
}

/**
 * Swipe-down Khatam Sheet showing:
 * - Overall progress (% · X/6,236 ayahs · X/114 surahs · X/30 Juz)
 * - Pace estimate based on user's daily ayah goal
 * - Visual 30-Juz completion grid (completed / in-progress / remaining)
 * - "Complete & Start New Khatam" celebration flow at 100%
 * - Safe manual reset with inline confirmation
 * - Completed Khatams archive
 */
export function KhatamSheet({
  open,
  onClose,
  khatam,
  stats,
  dailyGoal,
  onResumeKhatam,
  onCompleteAndStartNew,
  onResetKhatam,
  onJumpToJuz,
}: KhatamSheetProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  const remainingAyahs = Math.max(0, stats.totalAyahs - stats.completedAyahs);
  const safeDaily = Math.max(1, dailyGoal);
  const estDaysLeft = remainingAyahs > 0 ? Math.ceil(remainingAyahs / safeDaily) : 0;
  const isComplete = stats.pct >= 100 || stats.completedAyahs >= stats.totalAyahs;

  return (
    <BottomSheet
      open={open}
      onClose={() => {
        setConfirmReset(false);
        onClose();
      }}
      title={`Khatam #${khatam.activeKhatamNumber}`}
      subtitle={`Started ${khatam.startedAt} · ${khatam.completedKhatams.length} finished`}
      maxHeightClass="max-h-[86dvh]"
    >
      <div className="space-y-4">
        {/* Progress Summary Banner */}
        <div
          className="rounded-2xl p-4"
          style={{
            background: isComplete
              ? 'linear-gradient(135deg, rgba(16,185,129,0.22), rgba(212,175,55,0.18), var(--elevated))'
              : 'var(--elevated)',
            border: `1px solid ${isComplete ? 'var(--accent)' : 'var(--hairline, var(--border))'}`,
          }}
        >
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-3xl font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
              {stats.pct}%
            </p>
            <p className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
              {isComplete
                ? 'Alhamdulillah — Complete!'
                : `~${estDaysLeft}d left at ${safeDaily} ayahs/day`}
            </p>
          </div>

          <div
            className="mt-2.5 h-2 w-full overflow-hidden rounded-full"
            style={{ backgroundColor: 'var(--surface)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${stats.pct}%`,
                background: 'linear-gradient(90deg, var(--accent), #F3D06B)',
              }}
            />
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[10px]">
            <div className="rounded-xl py-2" style={{ backgroundColor: 'var(--surface)' }}>
              <p className="text-xs font-bold tabular-nums">
                {stats.completedAyahs.toLocaleString()}
              </p>
              <p style={{ color: 'var(--muted)' }}>/ 6,236 Ayahs</p>
            </div>
            <div className="rounded-xl py-2" style={{ backgroundColor: 'var(--surface)' }}>
              <p className="text-xs font-bold tabular-nums">{stats.completedSurahs}</p>
              <p style={{ color: 'var(--muted)' }}>/ 114 Surahs</p>
            </div>
            <div className="rounded-xl py-2" style={{ backgroundColor: 'var(--surface)' }}>
              <p className="text-xs font-bold tabular-nums">{stats.completedJuzCount}</p>
              <p style={{ color: 'var(--muted)' }}>/ 30 Juz</p>
            </div>
          </div>
        </div>

        {/* Celebration Action or Resume CTA */}
        {isComplete ? (
          <button
            type="button"
            onClick={() => {
              onCompleteAndStartNew();
              onClose();
            }}
            className="tap-press flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
          >
            <Sparkles className="h-4 w-4" />
            <span>Complete &amp; Start Khatam #{khatam.activeKhatamNumber + 1}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              onResumeKhatam();
              onClose();
            }}
            className="tap-press flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Resume Khatam · Juz {stats.currentJuz}</span>
          </button>
        )}

        {/* Visual 30-Juz Completion Grid */}
        <div>
          <div className="mb-2 flex items-center justify-between text-[10px]">
            <span className="font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
              30-Juz Map (Tap to jump)
            </span>
            <span className="flex items-center gap-2" style={{ color: 'var(--muted)' }}>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: 'var(--accent)' }} />
                Done
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: '#D4AF37' }} />
                Active
              </span>
            </span>
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {stats.juzStatuses.map((st, idx) => {
              const juzNum = idx + 1;
              return (
                <button
                  key={juzNum}
                  type="button"
                  onClick={() => {
                    onJumpToJuz(juzNum);
                    onClose();
                  }}
                  className="tap-press flex h-11 flex-col items-center justify-center rounded-xl text-xs font-bold tabular-nums"
                  style={{
                    backgroundColor:
                      st === 'done'
                        ? 'var(--accent)'
                        : st === 'partial'
                          ? 'rgba(212, 175, 55, 0.22)'
                          : 'var(--elevated)',
                    color:
                      st === 'done'
                        ? 'var(--bg)'
                        : st === 'partial'
                          ? '#D4AF37'
                          : 'var(--muted)',
                    border:
                      st === 'partial'
                        ? '1px solid #D4AF37'
                        : '1px solid transparent',
                  }}
                >
                  {juzNum}
                </button>
              );
            })}
          </div>
        </div>

        {/* Completed Khatams Archive */}
        {khatam.completedKhatams.length > 0 && (
          <div className="rounded-2xl p-3.5" style={{ backgroundColor: 'var(--elevated)' }}>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold">
              <Award className="h-4 w-4" style={{ color: '#D4AF37' }} />
              <span>Completed Khatams</span>
            </div>
            <ul className="space-y-1.5 text-xs">
              {khatam.completedKhatams.map((arc) => (
                <li
                  key={`${arc.khatamNumber}-${arc.completedAt}`}
                  className="flex items-center justify-between rounded-xl px-3 py-2"
                  style={{ backgroundColor: 'var(--surface)' }}
                >
                  <span className="font-semibold">Khatam #{arc.khatamNumber}</span>
                  <span className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
                    {arc.startedAt} → {arc.completedAt} ({arc.daysTaken}d)
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Safe Manual Reset */}
        <div
          className="border-t pt-3"
          style={{ borderColor: 'var(--hairline, var(--border))' }}
        >
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex min-h-[36px] items-center gap-1.5 text-[11px] font-medium"
              style={{ color: 'var(--muted)' }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset current Khatam progress</span>
            </button>
          ) : (
            <div
              className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs"
              style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
            >
              <span className="font-medium">Clear current progress?</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onResetKhatam();
                    setConfirmReset(false);
                  }}
                  className="rounded-lg px-2.5 py-1 text-[11px] font-bold"
                  style={{ backgroundColor: 'var(--danger)', color: '#fff' }}
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-lg px-2 py-1 text-[11px] font-semibold"
                  style={{ backgroundColor: 'var(--surface)', color: 'var(--muted)' }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}
