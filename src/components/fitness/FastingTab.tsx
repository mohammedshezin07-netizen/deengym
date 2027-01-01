import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Moon,
  Play,
  Square,
  Trash2,
} from 'lucide-react';
import {
  db,
  type AppSettings,
  type FastingSession,
  type FitnessProfile,
  type RefeedMealTag,
} from '../../db/database';
import {
  formatMonthHeading,
  getMonthDateKeys,
} from '../../utils/dates';
import {
  FAST_PRESETS,
  FASTING_STAGES,
  checkSunnahFastDay,
  computeMonthlyFastingStats,
  formatDurationHms,
  getFastCurrentStage,
  getFastElapsedHours,
  getThreePointDeltas,
} from '../../utils/fastingEngine';
import { formatWeight, formatWeightDelta, lbsToKg, round1 } from '../../utils/fitnessEngine';
import {
  getHijriParts,
  getProhibitedFastingReason,
  getRamadanWindowStatus,
  shouldShowRamadanUI,
  type HijriCalendarConfig,
} from '../../utils/hijriCalendar';
import { scheduleFastingMilestoneNotifications } from '../../utils/notifications';
import { HijriHighlightStrip } from '../HijriHighlightStrip';

interface FastingTabProps {
  settings: AppSettings;
  profile: FitnessProfile;
  sessions: FastingSession[];
}

const WEEKDAY_HEADER = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function toLocalDateTimeInput(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day}T${hh}:${mm}`;
}

export function FastingTab({ settings, profile, sessions }: FastingTabProps) {
  const unit = profile.weightUnit;
  const isImp = unit === 'lbs';
  const [now, setNow] = useState(() => Date.now());
  const [presetHours, setPresetHours] = useState<number>(16);
  const [customMode, setCustomMode] = useState(false);
  const [startInput, setStartInput] = useState(() => toLocalDateTimeInput(new Date()));
  const [endInput, setEndInput] = useState(() => toLocalDateTimeInput(new Date(Date.now() + 16 * 3600_000)));
  const [preWeightInput, setPreWeightInput] = useState('');
  const [postWeightInput, setPostWeightInput] = useState('');
  const [refeedWeightInput, setRefeedWeightInput] = useState('');
  const [refeedTag, setRefeedTag] = useState<RefeedMealTag>('light_protein');
  const hijriConfig = useMemo<HijriCalendarConfig>(
    () => ({
      hijriRegionPreset: settings.hijriRegionPreset ?? 'local-india',
      hijriMonthOverrides: settings.hijriMonthOverrides ?? {},
      moonPromptState: settings.moonPromptState ?? {},
    }),
    [settings.hijriRegionPreset, settings.hijriMonthOverrides, settings.moonPromptState],
  );
  const [sunnahChecked, setSunnahChecked] = useState(
    () => checkSunnahFastDay(new Date(), hijriConfig).isSunnah,
  );
  const [prohibitedNotice, setProhibitedNotice] = useState<string | null>(null);
  const todayProhibitedReason = useMemo(
    () => getProhibitedFastingReason(getHijriParts(new Date(), hijriConfig)),
    [hijriConfig],
  );
  const [viewMonth, setViewMonth] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), monthIndex: d.getMonth() };
  });

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const ramadanStatus = useMemo(
    () => getRamadanWindowStatus(settings, new Date(now)),
    [settings, now],
  );
  const showRamadanUI = shouldShowRamadanUI(ramadanStatus);
  const sunnahToday = useMemo(
    () => checkSunnahFastDay(new Date(), hijriConfig),
    [hijriConfig],
  );
  const activeFast = useMemo(
    () => sessions.find((s) => !s.completed && !s.actualEndTime) ?? null,
    [sessions],
  );
  const completedSessions = useMemo(
    () =>
      sessions
        .filter((s) => s.completed || s.actualEndTime)
        .sort((a, b) => b.startTime.localeCompare(a.startTime)),
    [sessions],
  );

  const monthStats = useMemo(
    () => computeMonthlyFastingStats(sessions, viewMonth.year, viewMonth.monthIndex),
    [sessions, viewMonth],
  );
  const monthKeys = useMemo(
    () => getMonthDateKeys(viewMonth.year, viewMonth.monthIndex),
    [viewMonth],
  );
  const leadingEmptyDays = useMemo(
    () => new Date(viewMonth.year, viewMonth.monthIndex, 1).getDay(),
    [viewMonth],
  );

  const toKgOrNull = (s: string) => {
    const n = Number.parseFloat(s);
    if (!Number.isFinite(n) || n <= 0) return null;
    return round1(isImp ? lbsToKg(n) : n);
  };

  const handleStartFast = async () => {
    const startDt = customMode ? new Date(startInput) : new Date();
    const plannedEndDt = customMode
      ? new Date(endInput)
      : new Date(startDt.getTime() + presetHours * 3600_000);
    if (
      Number.isNaN(startDt.getTime()) ||
      Number.isNaN(plannedEndDt.getTime()) ||
      plannedEndDt.getTime() <= startDt.getTime()
    ) {
      setProhibitedNotice('Planned end time must be after the start time.');
      return;
    }
    const hrs = Math.max(1, round1((plannedEndDt.getTime() - startDt.getTime()) / 3600_000));

    // Prevent starting a Deen Sunnah Fast on prohibited fasting days (Eid al-Fitr, Eid al-Adha, Ayyam al-Tashriq)
    if (sunnahChecked && todayProhibitedReason) {
      setProhibitedNotice(todayProhibitedReason);
      return;
    }
    setProhibitedNotice(null);

    await db.fastingSessions.add({
      startTime: startDt.toISOString(),
      plannedEndTime: plannedEndDt.toISOString(),
      actualEndTime: null,
      targetHours: hrs,
      isSunnahFast: sunnahChecked,
      preFastWeightKg: toKgOrNull(preWeightInput),
      postFastWeightKg: null,
      postRefeedWeightKg: null,
      refeedMealTag: null,
      electrolyteChecked: false,
      completed: false,
      // Strict 1-way sync: Dunya/Gym fasts stay in Dunya only; Deen fasts flow Deen -> Dunya
      source: sunnahChecked ? 'deen' : 'dunya',
    });
    void scheduleFastingMilestoneNotifications(
      startDt.toISOString(),
      Boolean(settings.notifFastingMilestones),
    );
    setPreWeightInput('');
  };

  const handleEndFast = async (session: FastingSession) => {
    if (session.id === undefined) return;
    await db.fastingSessions.update(session.id, {
      actualEndTime: new Date().toISOString(),
      completed: true,
      postFastWeightKg: toKgOrNull(postWeightInput) ?? session.postFastWeightKg,
    });
    void scheduleFastingMilestoneNotifications(session.startTime, false);
    setPostWeightInput('');
  };

  const handleUpdateRefeed = async (session: FastingSession) => {
    if (session.id === undefined) return;
    await db.fastingSessions.update(session.id, {
      postRefeedWeightKg: toKgOrNull(refeedWeightInput) ?? session.postRefeedWeightKg,
      refeedMealTag: refeedTag,
    });
    setRefeedWeightInput('');
  };

  const elapsedMs = activeFast ? Math.max(0, now - new Date(activeFast.startTime).getTime()) : 0;
  const elapsedHours = elapsedMs / 3600_000;
  const stageInfo = getFastCurrentStage(elapsedHours);
  const progressPct = activeFast
    ? Math.min(100, Math.round((elapsedHours / Math.max(1, activeFast.targetHours)) * 100))
    : 0;

  return (
    <div className="space-y-4">
      {/* Hijri Calendar Highlights Strip (synced with Fasting Hub) */}
      <HijriHighlightStrip
        compact
        hijriConfig={hijriConfig}
        showRamadanUI={showRamadanUI}
        ramadanDay={ramadanStatus.day}
      />

      {todayProhibitedReason && (
        <div
          className="rounded-2xl px-3.5 py-2.5 text-xs font-semibold"
          style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
        >
          Reminder: {todayProhibitedReason}. Deen Sunnah fasting is paused today.
        </div>
      )}

      {prohibitedNotice && !todayProhibitedReason && (
        <div
          className="rounded-2xl px-3.5 py-2.5 text-xs font-semibold"
          style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
        >
          {prohibitedNotice}
        </div>
      )}

      {/* Sunnah Fast Day Banner */}
      {sunnahToday.isSunnah && !todayProhibitedReason && (
        <div
          className="flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-xs"
          style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--accent)' }}
        >
          <Moon className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
          <div>
              <p style={{ color: 'var(--text)' }}>
                Sunnah Fast Day today: <strong>{sunnahToday.reasons.join(' · ')}</strong>
              </p>
          </div>
        </div>
      )}

      {/* Active Fast Timer OR Start New Fast Card */}
      {activeFast ? (
        <section
          className="space-y-3 rounded-2xl border p-4"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--accent)' }}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide" style={{ color: 'var(--accent)' }}>
                Active Fast · {activeFast.targetHours}h Goal
                {activeFast.isSunnahFast ? ' · Sunnah' : ''}
              </p>
              <p className="mt-0.5 text-3xl font-bold tabular-nums">{formatDurationHms(elapsedMs)}</p>
            </div>
            <span className="rounded-xl px-2.5 py-1 text-xs font-bold tabular-nums" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}>
              {progressPct}%
            </span>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--elevated)' }}>
            <div className="h-full rounded-full transition-all" style={{ width: `${progressPct}%`, backgroundColor: 'var(--accent)' }} />
          </div>

          {/* Stage Milestones (12h -> 18h -> 24h -> 32h) */}
          <div className="grid grid-cols-4 gap-1 text-center">
            {FASTING_STAGES.map((st) => {
              const reached = elapsedHours >= st.hours;
              return (
                <div
                  key={st.hours}
                  className="rounded-lg border px-1 py-1.5 text-[10px]"
                  style={{
                    backgroundColor: reached ? 'var(--accent-soft)' : 'var(--elevated)',
                    borderColor: reached ? 'var(--accent)' : 'var(--border)',
                    color: reached ? 'var(--accent)' : 'var(--muted)',
                  }}
                >
                  <p className="font-bold">{st.hours}h</p>
                  <p className="truncate text-[9px]">{st.label}</p>
                </div>
              );
            })}
          </div>
          {stageInfo.current && (
            <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
              Stage: <strong style={{ color: 'var(--text)' }}>{stageInfo.current.label}</strong> — {stageInfo.current.description}
            </p>
          )}

          {/* Long-Fast Electrolyte Check */}
          {activeFast.targetHours >= 24 && (
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
              <input
                type="checkbox"
                checked={activeFast.electrolyteChecked}
                onChange={(e) =>
                  activeFast.id !== undefined &&
                  void db.fastingSessions.update(activeFast.id, { electrolyteChecked: e.target.checked })
                }
                className="h-4 w-4 accent-emerald-500"
              />
              <span>Salt / Electrolytes checked (24h–32h+ fast)</span>
            </label>
          )}

          {/* End Fast + Post-Fast Weight */}
          <div className="flex gap-2 pt-1">
            <input
              type="number"
              step="0.1"
              value={postWeightInput}
              onChange={(e) => setPostWeightInput(e.target.value)}
              placeholder={`Post-fast wt (${unit})`}
              className="min-h-[40px] flex-1 rounded-xl border px-3 text-xs outline-none"
              style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
            <button
              type="button"
              onClick={() => void handleEndFast(activeFast)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-bold"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
            >
              <Square className="h-3.5 w-3.5" fill="currentColor" /> End Fast
            </button>
          </div>
        </section>
      ) : (
        <section className="space-y-3 rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Start Extended Fast</h2>
            <button
              type="button"
              onClick={() => setCustomMode((p) => !p)}
              className="rounded-lg border px-2 py-1 text-[10px] font-semibold"
              style={{
                backgroundColor: customMode ? 'var(--accent-soft)' : 'var(--elevated)',
                borderColor: customMode ? 'var(--accent)' : 'var(--border)',
                color: customMode ? 'var(--accent)' : 'var(--muted)',
              }}
            >
              {customMode ? 'Use Presets' : 'Custom Start→End'}
            </button>
          </div>

          {!customMode ? (
            <div className="grid grid-cols-5 gap-1.5">
              {FAST_PRESETS.map((hrs) => (
                <button
                  key={hrs}
                  type="button"
                  onClick={() => setPresetHours(hrs)}
                  className="min-h-[38px] rounded-xl border text-xs font-bold tabular-nums"
                  style={{
                    backgroundColor: presetHours === hrs ? 'var(--accent)' : 'var(--elevated)',
                    borderColor: presetHours === hrs ? 'transparent' : 'var(--border)',
                    color: presetHours === hrs ? 'var(--bg)' : 'var(--text)',
                  }}
                >
                  {hrs}h
                </button>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2">
              <label className="text-[10px] font-semibold" style={{ color: 'var(--muted)' }}>
                Start Date &amp; Time
                <input
                  type="datetime-local"
                  value={startInput}
                  onChange={(e) => setStartInput(e.target.value)}
                  className="mt-0.5 min-h-[38px] w-full rounded-xl border px-2.5 text-xs outline-none"
                  style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
                />
              </label>
              <label className="text-[10px] font-semibold" style={{ color: 'var(--muted)' }}>
                Planned End Date &amp; Time
                <input
                  type="datetime-local"
                  value={endInput}
                  onChange={(e) => setEndInput(e.target.value)}
                  className="mt-0.5 min-h-[38px] w-full rounded-xl border px-2.5 text-xs outline-none"
                  style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
                />
              </label>
            </div>
          )}

          <div className="flex gap-2">
            <input
              type="number"
              step="0.1"
              value={preWeightInput}
              onChange={(e) => setPreWeightInput(e.target.value)}
              placeholder={`Pre-fast weight (${unit})`}
              className="min-h-[40px] flex-1 rounded-xl border px-3 text-xs outline-none"
              style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
            <button
              type="button"
              onClick={() => void handleStartFast()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-bold"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
            >
              <Play className="h-3.5 w-3.5" fill="currentColor" /> Start
            </button>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs" style={{ color: 'var(--muted)' }}>
            <input type="checkbox" checked={sunnahChecked} onChange={(e) => setSunnahChecked(e.target.checked)} className="h-4 w-4 accent-emerald-500" />
            <span>Mark as Sunnah Fast (Monday / Thursday / White Day)</span>
          </label>
        </section>
      )}

      {/* Post-Refeed 3-Point Tracker for Most Recent Completed Fast */}
      {completedSessions[0] && completedSessions[0].postRefeedWeightKg === null && (
        <section className="space-y-2 rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
          <h2 className="text-xs font-bold">Complete 3-Point Weight Check (Latest Fast)</h2>
          <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
            Pre: {completedSessions[0].preFastWeightKg !== null ? formatWeight(completedSessions[0].preFastWeightKg, unit) : '—'} → Post:{' '}
            {completedSessions[0].postFastWeightKg !== null ? formatWeight(completedSessions[0].postFastWeightKg, unit) : '—'}
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {([
              { id: 'light_protein', label: 'Light/Protein' },
              { id: 'normal', label: 'Normal' },
              { id: 'heavy', label: 'Heavy' },
            ] as const).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setRefeedTag(t.id)}
                className="min-h-[34px] rounded-xl border text-[11px] font-semibold"
                style={{
                  backgroundColor: refeedTag === t.id ? 'var(--accent-soft)' : 'var(--elevated)',
                  borderColor: refeedTag === t.id ? 'var(--accent)' : 'var(--border)',
                  color: refeedTag === t.id ? 'var(--accent)' : 'var(--muted)',
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="number"
              step="0.1"
              value={refeedWeightInput}
              onChange={(e) => setRefeedWeightInput(e.target.value)}
              placeholder={`Post-refeed weight (${unit})`}
              className="min-h-[38px] flex-1 rounded-xl border px-3 text-xs outline-none"
              style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
            <button
              type="button"
              onClick={() => void handleUpdateRefeed(completedSessions[0])}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl px-3 text-xs font-bold"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
            >
              <Check className="h-3.5 w-3.5" /> Save
            </button>
          </div>
        </section>
      )}

      {/* Monthly Fasting Stats & Heatmap Calendar */}
      <section className="rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">{formatMonthHeading(viewMonth.year, viewMonth.monthIndex)}</h2>
            <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
              {monthStats.totalHours}h total · avg {monthStats.avgHours}h · longest {monthStats.longestHours}h
            </p>
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setViewMonth((p) => { const d = new Date(p.year, p.monthIndex - 1, 1); return { year: d.getFullYear(), monthIndex: d.getMonth() }; })}
              className="flex h-8 w-8 items-center justify-center rounded-lg border"
              style={{ borderColor: 'var(--border)' }}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMonth((p) => { const d = new Date(p.year, p.monthIndex + 1, 1); return { year: d.getFullYear(), monthIndex: d.getMonth() }; })}
              className="flex h-8 w-8 items-center justify-center rounded-lg border"
              style={{ borderColor: 'var(--border)' }}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold" style={{ color: 'var(--muted)' }}>
          {WEEKDAY_HEADER.map((d, i) => <div key={i}>{d}</div>)}
        </div>
        <div className="mt-1.5 grid grid-cols-7 gap-1">
          {Array.from({ length: leadingEmptyDays }).map((_, i) => <div key={`f-${i}`} />)}
          {monthKeys.map((key) => {
            const hrs = monthStats.hoursByDate.get(key) ?? 0;
            const dayNum = Number(key.slice(8, 10));
            let bg = 'var(--elevated)';
            let fg = 'var(--muted)';
            if (hrs >= 32) { bg = '#10B981'; fg = '#000'; }
            else if (hrs >= 24) { bg = 'rgba(56,189,248,0.45)'; fg = 'var(--text)'; }
            else if (hrs >= 14) { bg = 'rgba(16,185,129,0.25)'; fg = '#10B981'; }
            return (
              <div
                key={key}
                className="flex h-8 flex-col items-center justify-center rounded-lg text-[10px] font-semibold tabular-nums"
                style={{ backgroundColor: bg, color: fg }}
                title={hrs ? `${hrs}h fast` : undefined}
              >
                {dayNum}
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[10px]" style={{ color: 'var(--muted)' }}>
          Color: 14–23h soft green · 24–31h sky · 32h+ emerald
        </p>
      </section>

      {/* Fasting History */}
      {completedSessions.length > 0 && (
        <section className="space-y-2 rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
          <h2 className="text-sm font-semibold">Fasting History</h2>
          {completedSessions.slice(0, 10).map((s) => {
            const hrs = round1(getFastElapsedHours(s));
            const deltas = getThreePointDeltas(s);
            return (
              <div key={s.id} className="space-y-1 rounded-xl border p-3 text-xs" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold tabular-nums">
                    {hrs}h fast {s.isSunnahFast ? '· Sunnah' : ''}{' '}
                    {s.refeedMealTag ? `· ${s.refeedMealTag.replace('_', ' ')}` : ''}
                  </p>
                  <button type="button" onClick={() => s.id !== undefined && void db.fastingSessions.delete(s.id)} style={{ color: 'var(--danger)' }}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="text-[10px] tabular-nums" style={{ color: 'var(--muted)' }}>
                  {new Date(s.startTime).toLocaleDateString()} · Target {s.targetHours}h
                </p>
                {(deltas.fastDropKg !== null || deltas.netDeltaKg !== null) && (
                  <p className="text-[10px] tabular-nums" style={{ color: 'var(--accent)' }}>
                    Fast drop: {deltas.fastDropKg !== null ? formatWeightDelta(deltas.fastDropKg, unit) : '—'} · Rebound:{' '}
                    {deltas.reboundKg !== null ? formatWeightDelta(deltas.reboundKg, unit) : '—'} · Net:{' '}
                    {deltas.netDeltaKg !== null ? formatWeightDelta(deltas.netDeltaKg, unit) : '—'}
                  </p>
                )}
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
