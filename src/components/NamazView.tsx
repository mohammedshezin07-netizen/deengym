import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  HelpCircle,
  Info,
  Link2,
  Minus,
  Plane,
  Plus,
  Star,
  X,
} from 'lucide-react';
import {
  FARD_PRAYERS,
  FARD_PRAYER_LABELS,
  type FardPrayer,
} from '../constants/prayer';
import { SUNNAH_GUIDE } from '../data/sunnahGuide';
import { registerBackHandler } from '../utils/backStack';
import { triggerLightHaptic } from '../utils/haptics';
import { isFridayLocal } from '../utils/jumuahEngine';
import { getLivePrayerTimingBadge, inferTimingStatusForLog } from '../utils/prayerTiming';
import {
  db,
  updateSettings,
  type AppSettings,
  type NamazLoggingMode,
  type NamazStatus,
  type TravelPlanSettings,
} from '../db/database';
import {
  NAFL_OPTIONS,
  adjustQazaCount,
  extractDayNamazState,
  setDayQasrMode,
  setNamazKhushu,
  setNamazStatus,
  setNamazTimingStatus,
  toggleDayNaflTag,
  toggleNamazCombined,
  toggleNamazSunnah,
} from '../db/namazActions';
import {
  addDaysToKey,
  formatClockTime,
  formatShortDateLabel,
  getLocalDateKey,
  parseLocalDateKey,
} from '../utils/dates';
import { computeDailyPrayerTimes } from '../utils/prayerEngine';
import { DEFAULT_TRAVEL_PLAN, analyzeTravelPlan } from '../utils/travelPlanner';
import { QiblaCompass } from './QiblaCompass';
import { TravelGuideModal, TravelPlannerPanel } from './TravelPlannerPanel';
import { NamazGuideView } from './NamazGuideView';

interface NamazViewProps {
  settings: AppSettings;
  onOpenSettings: () => void;
}

const FARD_STATUS_OPTIONS: {
  id: Exclude<NamazStatus, 'unlogged'>;
  label: string;
  activeBg: string;
  activeColor: string;
}[] = [
  { id: 'jamaah', label: "Jama'ah", activeBg: 'var(--accent)', activeColor: 'var(--bg)' },
  {
    id: 'on_time',
    label: 'On Time',
    activeBg: 'var(--accent-soft)',
    activeColor: 'var(--accent)',
  },
  {
    id: 'delayed',
    label: 'Delayed',
    activeBg: 'var(--warn-soft)',
    activeColor: 'var(--warn)',
  },
  {
    id: 'missed',
    label: 'Missed',
    activeBg: 'var(--danger-soft)',
    activeColor: 'var(--danger)',
  },
];

export function NamazView({ settings, onOpenSettings }: NamazViewProps) {
  const [selectedDateKey, setSelectedDateKey] = useState(() => getLocalDateKey());
  const [fridayUseDhuhr, setFridayUseDhuhr] = useState(false);
  const [qiblaOpen, setQiblaOpen] = useState(false);
  const [sunnahInfoPrayer, setSunnahInfoPrayer] = useState<FardPrayer | null>(null);
  const [combinePrompt, setCombinePrompt] = useState<{
    from: FardPrayer;
    to: FardPrayer;
    mode: NamazStatus;
  } | null>(null);

  useEffect(() => {
    if (!sunnahInfoPrayer) return;
    return registerBackHandler(4, () => setSunnahInfoPrayer(null));
  }, [sunnahInfoPrayer]);

  useEffect(() => {
    if (!combinePrompt) return;
    return registerBackHandler(4, () => setCombinePrompt(null));
  }, [combinePrompt]);

  const [travelGuideOpen, setTravelGuideOpen] = useState(false);
  const [namazGuideOpen, setNamazGuideOpen] = useState(false);

  useEffect(() => {
    if (!travelGuideOpen) return;
    return registerBackHandler(4, () => setTravelGuideOpen(false));
  }, [travelGuideOpen]);

  useEffect(() => {
    if (!namazGuideOpen) return;
    return registerBackHandler(2, () => setNamazGuideOpen(false));
  }, [namazGuideOpen]);
  const [now, setNow] = useState(() => new Date());

  // Refresh live clock every 30s so travel recommendations stay current
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const dayRows =
    useLiveQuery(
      () => db.namazLogs.where('date').equals(selectedDateKey).toArray(),
      [selectedDateKey],
    ) ?? [];

  const qazaRows = useLiveQuery(() => db.qazaBank.toArray(), []) ?? [];

  const dayState = useMemo(() => extractDayNamazState(dayRows), [dayRows]);

  const daily = useMemo(
    () => computeDailyPrayerTimes(settings, parseLocalDateKey(selectedDateKey)),
    [settings, selectedDateKey],
  );

  const travelPlan: TravelPlanSettings = settings.travelPlan ?? DEFAULT_TRAVEL_PLAN;

  const travelAnalysis = useMemo(
    () => analyzeTravelPlan(settings, selectedDateKey, travelPlan, now),
    [settings, selectedDateKey, travelPlan, now],
  );

  const handleUpdateTravelPlan = (next: TravelPlanSettings) => {
    void updateSettings({ travelPlan: next });
  };

  const qazaByPrayer = useMemo(() => {
    const map = new Map<FardPrayer, number>();
    for (const prayer of FARD_PRAYERS) {
      map.set(prayer, 0);
    }
    for (const row of qazaRows) {
      map.set(row.prayer, Math.max(0, row.count));
    }
    return map;
  }, [qazaRows]);

  const totalQaza = useMemo(() => {
    let total = 0;
    for (const count of qazaByPrayer.values()) total += count;
    return total;
  }, [qazaByPrayer]);

  const maxQazaForClear = useMemo(() => {
    let max = 0;
    for (const count of qazaByPrayer.values()) {
      if (count > max) max = count;
    }
    return max;
  }, [qazaByPrayer]);

  const isToday = selectedDateKey === getLocalDateKey();
  const namazMode: NamazLoggingMode = settings.namazMode ?? 'detailed';
  const visibleStatusOptions =
    namazMode === 'focus'
      ? FARD_STATUS_OPTIONS
      : FARD_STATUS_OPTIONS.filter((o) => o.id !== 'jamaah');

  if (namazGuideOpen) {
    return <NamazGuideView onClose={() => setNamazGuideOpen(false)} />;
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-4 pb-8">
      {/* Compact Header Row with Namaz Guide trigger */}
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-lg font-bold tracking-tight">Namaz Log</h1>
        <button
          type="button"
          onClick={() => setNamazGuideOpen(true)}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--accent)',
            color: 'var(--accent)',
          }}
        >
          <BookOpen className="h-3.5 w-3.5" />
          <span>Namaz Guide</span>
        </button>
      </div>

      {/* Date Switcher */}
      <div
        className="flex items-center justify-between gap-2 rounded-2xl border p-1.5"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
        }}
      >
        <button
          type="button"
          onClick={() => setSelectedDateKey((prev) => addDaysToKey(prev, -1))}
          aria-label="Previous day"
          className="tap-target flex items-center justify-center rounded-xl"
          style={{ color: 'var(--text)' }}
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() => setSelectedDateKey(getLocalDateKey())}
          className="flex min-h-[44px] flex-1 flex-col items-center justify-center rounded-xl px-2"
        >
          <span className="text-sm font-bold tracking-tight">
            {formatShortDateLabel(selectedDateKey)}
          </span>
          <span className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
            {selectedDateKey}
            {!isToday ? ' · Tap for Today' : ''}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSelectedDateKey((prev) => addDaysToKey(prev, 1))}
          aria-label="Next day"
          className="tap-target flex items-center justify-center rounded-xl"
          style={{ color: 'var(--text)' }}
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Traveler (Qasr & Jam') Card + Expandable Planner */}
      <section
        className="overflow-hidden rounded-2xl border"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: dayState.isQasr ? 'var(--accent)' : 'var(--border)',
        }}
      >
        <div
          className="flex items-center justify-between gap-2 px-4 py-3"
          style={{
            backgroundColor: dayState.isQasr ? 'var(--accent-soft)' : 'transparent',
          }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <Plane
              className="h-4 w-4 shrink-0"
              style={{ color: dayState.isQasr ? 'var(--accent)' : 'var(--muted)' }}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-xs font-semibold">Traveler Mode (Qasr)</p>
                <button
                  type="button"
                  onClick={() => setTravelGuideOpen(true)}
                  aria-label="How to pray Qasr and Jam"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border"
                  style={{
                    borderColor: 'var(--border)',
                    backgroundColor: 'var(--surface)',
                    color: 'var(--muted)',
                  }}
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                {dayState.isQasr
                  ? 'Travel Prayer Planner active'
                  : 'Qasr shortening & Jam’ combining planner'}
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={dayState.isQasr}
            onClick={() => void setDayQasrMode(selectedDateKey, !dayState.isQasr)}
            className="min-h-[38px] shrink-0 rounded-xl px-3 text-xs font-semibold transition-colors"
            style={{
              backgroundColor: dayState.isQasr ? 'var(--accent)' : 'var(--elevated)',
              color: dayState.isQasr ? 'var(--bg)' : 'var(--muted)',
            }}
          >
            {dayState.isQasr ? 'ON' : 'OFF'}
          </button>
        </div>

        {dayState.isQasr && (
          <TravelPlannerPanel
            travelPlan={travelPlan}
            analysis={travelAnalysis}
            onUpdatePlan={handleUpdateTravelPlan}
          />
        )}
      </section>

      {/* Makruh Windows Reference Strip */}
      {daily.valid && daily.makruhWindows.length > 0 && (
        <div
          className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border px-3 py-2 text-[10px]"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            color: 'var(--muted)',
          }}
        >
          <span className="inline-flex items-center gap-1 font-semibold" style={{ color: 'var(--warn)' }}>
            <AlertTriangle className="h-3 w-3" />
            Makruh:
          </span>
          {daily.makruhWindows.map((win) => (
            <span key={win.id} className="tabular-nums">
              {win.id === 'sunrise' ? 'Sunrise' : win.id === 'zawal' ? 'Zawal' : 'Pre-Maghrib'}{' '}
              {formatClockTime(win.start)}–{formatClockTime(win.end)}
            </span>
          ))}
        </div>
      )}

      {/* 5 Fard Prayer Cards */}
      <div className="space-y-3">
        {FARD_PRAYERS.map((prayer) => {
          const log = dayState.byPrayer.get(prayer);
          const status: NamazStatus = log?.status ?? 'unlogged';
          const sunnahDone = log?.sunnahDone ?? false;
          const khushu = log?.khushuRating ?? null;
          const isCombined = Boolean(log?.combined);
          const travelItem = travelAnalysis.breakdown[prayer];
          const isRawatibExcusedInTravel =
            dayState.isQasr &&
            (prayer === 'dhuhr' || prayer === 'maghrib' || prayer === 'isha');
          const canShowCombinedTag = dayState.isQasr && prayer !== 'fajr';

          return (
            <section
              key={prayer}
              className="rounded-2xl border p-3.5"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor:
                  status === 'missed'
                    ? 'var(--danger)'
                    : status === 'jamaah' || status === 'on_time'
                      ? 'var(--accent)'
                      : 'var(--border)',
              }}
            >
              {/* Card Header */}
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="text-base font-bold tracking-tight">
                    {prayer === 'dhuhr' && isFridayLocal(selectedDateKey) && !dayState.isQasr && !fridayUseDhuhr
                      ? "Jumu'ah (2 Rak'ahs)"
                      : FARD_PRAYER_LABELS[prayer]}
                  </h2>
                  {prayer === 'dhuhr' && isFridayLocal(selectedDateKey) && !dayState.isQasr && (
                    <button
                      type="button"
                      onClick={() => setFridayUseDhuhr((v) => !v)}
                      className="rounded-md px-1.5 py-0.5 text-[9px] font-medium"
                      style={{
                        backgroundColor: 'var(--elevated)',
                        color: 'var(--muted)',
                      }}
                    >
                      {fridayUseDhuhr ? "Switch to Jumu'ah (2)" : 'Or Dhuhr (4)'}
                    </button>
                  )}
                  {dayState.isQasr && (
                    <span
                      className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                      style={{
                        backgroundColor:
                          travelItem.badgeTone === 'home'
                            ? 'var(--warn-soft)'
                            : travelItem.badgeTone === 'qasr'
                              ? 'var(--accent-soft)'
                              : 'var(--elevated)',
                        color:
                          travelItem.badgeTone === 'home'
                            ? 'var(--warn)'
                            : travelItem.badgeTone === 'qasr'
                              ? 'var(--accent)'
                              : 'var(--muted)',
                      }}
                    >
                      {travelItem.cardBadgeLabel}
                    </span>
                  )}
                  {/* Compact Live On Time / Delayed / Missed Badge */}
                  {settings.showPrayerTimingBadges !== false && (() => {
                    if (status !== 'unlogged' && status !== 'missed') {
                      const t = log?.timingStatus ?? (status === 'delayed' ? 'delayed' : 'on-time');
                      const isDelayed = t === 'delayed';
                      return (
                        <button
                          type="button"
                          onClick={() =>
                            void setNamazTimingStatus(
                              selectedDateKey,
                              prayer,
                              isDelayed ? 'on-time' : 'delayed',
                            )
                          }
                          title="Tap to toggle On Time / Delayed"
                          className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-bold"
                          style={{
                            backgroundColor: isDelayed ? 'var(--warn-soft)' : 'var(--accent-soft)',
                            color: isDelayed ? 'var(--warn)' : 'var(--accent)',
                          }}
                        >
                          <span>{isDelayed ? '● Delayed' : '● On Time'}</span>
                        </button>
                      );
                    }
                    if (!isToday) return null;
                    const live = getLivePrayerTimingBadge(prayer, daily.times, settings, now, { settings });
                    if (live.state === 'upcoming') return null;
                    return (
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-bold"
                        style={{
                          backgroundColor:
                            live.state === 'on-time'
                              ? 'var(--accent-soft)'
                              : live.state === 'delayed'
                                ? 'var(--warn-soft)'
                                : 'var(--danger-soft)',
                          color:
                            live.state === 'on-time'
                              ? 'var(--accent)'
                              : live.state === 'delayed'
                                ? 'var(--warn)'
                                : 'var(--muted)',
                        }}
                      >
                        {live.state === 'on-time' && '● On Time'}
                        {live.state === 'delayed' && `◷ ${live.label}`}
                        {live.state === 'missed' && 'Missed'}
                      </span>
                    );
                  })()}
                </div>
                <span
                  className="text-xs font-semibold tabular-nums"
                  style={{ color: 'var(--muted)' }}
                >
                  {formatClockTime(daily.times[prayer])}
                </span>
              </div>

              {/* Status Controls (mode-aware: Simple | Detailed | Focus) */}
              {namazMode === 'simple' ? (
                (() => {
                  const isPrayed =
                    status === 'on_time' || status === 'jamaah' || status === 'delayed';
                  return (
                    <button
                      type="button"
                      aria-pressed={isPrayed}
                      onClick={() => {
                        const inferred = inferTimingStatusForLog(
                          prayer,
                          'on_time',
                          daily.times,
                          settings,
                          isToday,
                          now,
                          { settings },
                        );
                        void setNamazStatus(selectedDateKey, prayer, 'on_time', inferred, {
                          skipQazaSync: true,
                          clearIfLogged: true,
                        });
                        void triggerLightHaptic();
                      }}
                      className="tap-press flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-colors"
                      style={{
                        backgroundColor: isPrayed ? 'var(--accent)' : 'var(--elevated)',
                        borderColor: isPrayed ? 'var(--accent)' : 'var(--border)',
                        color: isPrayed ? 'var(--bg)' : 'var(--muted)',
                      }}
                    >
                      {isPrayed && <Check className="h-4 w-4" strokeWidth={2.8} />}
                      <span>{isPrayed ? 'Prayed' : 'Mark Prayed'}</span>
                    </button>
                  );
                })()
              ) : (
                <div className={`grid gap-1.5 ${namazMode === 'focus' ? 'grid-cols-4' : 'grid-cols-3'}`}>
                  {visibleStatusOptions.map((opt) => {
                    const active = status === opt.id;
                    const pairedNext: FardPrayer | null =
                      dayState.isQasr && (opt.id === 'on_time' || opt.id === 'jamaah')
                        ? prayer === 'dhuhr'
                          ? 'asr'
                          : prayer === 'maghrib'
                            ? 'isha'
                            : null
                        : null;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          const inferred = inferTimingStatusForLog(
                            prayer,
                            opt.id,
                            daily.times,
                            settings,
                            isToday,
                            now,
                            { settings },
                          );
                          void setNamazStatus(selectedDateKey, prayer, opt.id, inferred);
                          void triggerLightHaptic();
                          if (pairedNext) {
                            setCombinePrompt({ from: prayer, to: pairedNext, mode: opt.id });
                          }
                        }}
                        aria-pressed={active}
                        className="min-h-[40px] rounded-xl border px-1 text-[11px] font-semibold transition-colors"
                        style={{
                          backgroundColor: active ? opt.activeBg : 'var(--elevated)',
                          borderColor: active ? 'transparent' : 'var(--border)',
                          color: active ? opt.activeColor : 'var(--muted)',
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Sunnah Mu'akkadah & Khushu Stars (Focus Mode only) + Travel Jam' row */}
              {(namazMode === 'focus' || isRawatibExcusedInTravel || canShowCombinedTag) && (
                <div
                  className="mt-2.5 space-y-2 border-t pt-2.5"
                  style={{ borderColor: 'var(--border)' }}
                >
                  {namazMode === 'focus' && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void toggleNamazSunnah(selectedDateKey, prayer)}
                          aria-pressed={sunnahDone}
                          className="min-h-[36px] rounded-lg border px-2.5 text-[11px] font-semibold transition-all"
                          style={{
                            backgroundColor: sunnahDone
                              ? 'var(--accent-soft)'
                              : 'transparent',
                            borderColor: sunnahDone ? 'var(--accent)' : 'var(--border)',
                            color: sunnahDone ? 'var(--accent)' : 'var(--muted)',
                            opacity: isRawatibExcusedInTravel && !sunnahDone ? 0.52 : 1,
                          }}
                        >
                          {sunnahDone ? '✓ Sunnah Done' : 'Sunnah Mu’akkadah'}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSunnahInfoPrayer(prayer);
                          }}
                          aria-label={`About ${FARD_PRAYER_LABELS[prayer]} Sunnah prayer`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border transition-colors"
                          style={{
                            borderColor: 'var(--border)',
                            backgroundColor: 'var(--elevated)',
                            color: 'var(--muted)',
                          }}
                        >
                          <Info className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-0.5" aria-label={`Khushu rating for ${FARD_PRAYER_LABELS[prayer]}`}>
                        <span className="mr-1 text-[10px]" style={{ color: 'var(--muted)' }}>
                          Khushu
                        </span>
                        {([1, 2, 3] as const).map((starValue) => {
                          const filled = khushu !== null && starValue <= khushu;
                          return (
                            <button
                              key={starValue}
                              type="button"
                              onClick={() =>
                                void setNamazKhushu(selectedDateKey, prayer, starValue)
                              }
                              aria-label={`${starValue} star khushu`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg"
                            >
                              <Star
                                className="h-4 w-4"
                                style={{
                                  color: filled ? 'var(--warn)' : 'var(--muted)',
                                  fill: filled ? 'var(--warn)' : 'transparent',
                                }}
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {(isRawatibExcusedInTravel || canShowCombinedTag) && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {isRawatibExcusedInTravel ? (
                        <span className="text-[10px] italic" style={{ color: 'var(--muted)' }}>
                          Rawatib Sunnah excused while traveling; Fajr Sunnah &amp; Witr remain
                        </span>
                      ) : (
                        <span />
                      )}

                      {canShowCombinedTag && (
                        <button
                          type="button"
                          onClick={() => void toggleNamazCombined(selectedDateKey, prayer)}
                          aria-pressed={isCombined}
                          className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-lg border px-2 text-[10px] font-semibold transition-colors"
                          style={{
                            backgroundColor: isCombined
                              ? 'var(--accent-soft)'
                              : 'var(--elevated)',
                            borderColor: isCombined ? 'var(--accent)' : 'var(--border)',
                            color: isCombined ? 'var(--accent)' : 'var(--muted)',
                          }}
                        >
                          <Link2 className="h-3 w-3" />
                          <span>{isCombined ? '✓ Combined (Jam’)' : 'Combined (Jam’)'}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Nafl Quick-Toggle Bar */}
      <section
        className="rounded-2xl border p-4"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
        }}
      >
        <h2 className="mb-2.5 text-sm font-semibold">Nafl Prayers</h2>
        <div className="grid grid-cols-4 gap-1.5">
          {NAFL_OPTIONS.map((tag) => {
            const active = dayState.naflTags.has(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => void toggleDayNaflTag(selectedDateKey, tag)}
                aria-pressed={active}
                className="min-h-[42px] rounded-xl border px-1 text-[11px] font-semibold transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--elevated)',
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  color: active ? 'var(--accent)' : 'var(--muted)',
                }}
              >
                {tag}
              </button>
            );
          })}
        </div>
      </section>

      {/* Qaza Bank Section (Detailed & Focus Modes only — hidden in Simple Mode) */}
      {namazMode !== 'simple' && (
      <section
        className="rounded-2xl border p-4"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="mb-1 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Qaza Bank</h2>
          <span
            className="rounded-lg px-2 py-0.5 text-[11px] font-semibold tabular-nums"
            style={{
              backgroundColor:
                totalQaza === 0 ? 'var(--accent-soft)' : 'var(--danger-soft)',
              color: totalQaza === 0 ? 'var(--accent)' : 'var(--danger)',
            }}
          >
            {totalQaza} remaining
          </span>
        </div>
        <p className="mb-2.5 text-[11px]" style={{ color: 'var(--muted)' }}>
          Pressure-free Qaza tracker — auto-synced when prayers move to/from Missed.{' '}
          {maxQazaForClear > 0
            ? `Est. ${maxQazaForClear} ${maxQazaForClear === 1 ? 'day' : 'days'} to clear at 1 Qaza/prayer.`
            : 'All Qaza cleared.'}
        </p>

        {/* Pace Mode Toggle: Pray 1 Qada with each Fard */}
        <button
          type="button"
          onClick={() =>
            void updateSettings({ qadaPaceMode: !settings.qadaPaceMode })
          }
          aria-pressed={Boolean(settings.qadaPaceMode)}
          className="tap-press mb-3 flex min-h-[38px] w-full items-center justify-between rounded-xl px-3 text-left text-[11px] font-semibold"
          style={{
            backgroundColor: settings.qadaPaceMode ? 'var(--accent-soft)' : 'var(--elevated)',
            color: settings.qadaPaceMode ? 'var(--accent)' : 'var(--muted)',
          }}
        >
          <span>Pace Mode: Pray 1 Qada with each Fard</span>
          <span>{settings.qadaPaceMode ? 'ON' : 'OFF'}</span>
        </button>

        <div className="space-y-2">
          {FARD_PRAYERS.map((prayer) => {
            const count = qazaByPrayer.get(prayer) ?? 0;
            return (
              <div
                key={prayer}
                className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2"
                style={{
                  backgroundColor: 'var(--elevated)',
                  borderColor: 'var(--border)',
                }}
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold">
                    {FARD_PRAYER_LABELS[prayer]}
                  </p>
                  <p className="text-[10px] tabular-nums" style={{ color: 'var(--muted)' }}>
                    {count === 0
                      ? 'Cleared'
                      : `${count} ${count === 1 ? 'day' : 'days'} at 1/day`}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={count === 0}
                    onClick={() => void adjustQazaCount(prayer, -1)}
                    className="min-h-[36px] rounded-lg px-2.5 text-[11px] font-semibold transition-opacity disabled:opacity-40"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent)',
                    }}
                  >
                    +1 Prayed
                  </button>
                  <button
                    type="button"
                    disabled={count === 0}
                    onClick={() => void adjustQazaCount(prayer, -1)}
                    aria-label={`Decrement ${FARD_PRAYER_LABELS[prayer]} Qaza`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border disabled:opacity-40"
                    style={{
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                    }}
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-6 text-center text-sm font-bold tabular-nums">
                    {count}
                  </span>
                  <button
                    type="button"
                    onClick={() => void adjustQazaCount(prayer, 1)}
                    aria-label={`Increment ${FARD_PRAYER_LABELS[prayer]} Qaza`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border"
                    style={{
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
      )}

      {/* Collapsible Offline Qibla Compass */}
      <section
        className="overflow-hidden rounded-2xl border"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
        }}
      >
        <button
          type="button"
          onClick={() => setQiblaOpen((prev) => !prev)}
          aria-expanded={qiblaOpen}
          className="flex min-h-[54px] w-full items-center justify-between px-4 py-3 text-left"
        >
          <div className="flex items-center gap-2.5">
            <Compass className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            <div>
              <p className="text-sm font-semibold">Offline Qibla Compass</p>
              <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                {daily.qiblaBearing !== null
                  ? `${daily.qiblaBearing.toFixed(1)}° from North · ${settings.cityLabel}`
                  : 'Update coordinates in Settings'}
              </p>
            </div>
          </div>
          {qiblaOpen ? (
            <ChevronUp className="h-4 w-4" style={{ color: 'var(--muted)' }} />
          ) : (
            <ChevronDown className="h-4 w-4" style={{ color: 'var(--muted)' }} />
          )}
        </button>

        {qiblaOpen && (
          <div
            className="border-t px-4 pb-4 pt-3"
            style={{ borderColor: 'var(--border)' }}
          >
            <QiblaCompass
              bearing={daily.qiblaBearing}
              cityLabel={settings.cityLabel}
              lat={settings.lat}
              lng={settings.lng}
              onOpenSettings={onOpenSettings}
            />
          </div>
        )}
      </section>

      {/* Sunnah Guide Bottom Sheet Modal */}
      {sunnahInfoPrayer && (() => {
        const guide = SUNNAH_GUIDE[sunnahInfoPrayer];
        return (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sunnah-guide-title"
            onClick={() => setSunnahInfoPrayer(null)}
          >
            <div
              className="safe-bottom w-full max-w-[440px] rounded-t-3xl border border-b-0 p-5 shadow-2xl"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <span
                    className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent)',
                    }}
                  >
                    {guide.classification}
                  </span>
                  <h2
                    id="sunnah-guide-title"
                    className="mt-1.5 text-lg font-bold tracking-tight"
                  >
                    {guide.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSunnahInfoPrayer(null)}
                  aria-label="Close Sunnah guide"
                  className="tap-target flex items-center justify-center rounded-xl border"
                  style={{
                    backgroundColor: 'var(--elevated)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3.5 text-xs leading-relaxed">
                <div
                  className="rounded-2xl border p-3.5"
                  style={{
                    backgroundColor: 'var(--elevated)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <p
                    className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--accent)' }}
                  >
                    How to pray it
                  </p>
                  <ul className="mb-2 space-y-1 font-semibold">
                    {guide.rakahBreakdown.map((item) => (
                      <li key={item} className="flex items-center gap-2">
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: 'var(--accent)' }}
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  <p style={{ color: 'var(--muted)' }}>{guide.howToPray}</p>
                </div>

                <div
                  className="rounded-2xl border p-3.5"
                  style={{
                    backgroundColor: 'var(--elevated)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <p
                    className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--accent)' }}
                  >
                    Importance &amp; Virtue
                  </p>
                  <p className="mb-2" style={{ color: 'var(--text)' }}>
                    {guide.importance}
                  </p>
                  <div
                    className="space-y-1.5 border-t pt-2"
                    style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                  >
                    {guide.hadithReferences.map((ref) => (
                      <p key={ref} className="italic">
                        {ref}
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Qasr & Jam' Guide Modal */}
      {travelGuideOpen && (
        <TravelGuideModal onClose={() => setTravelGuideOpen(false)} />
      )}

      {/* Smart 1-Tap Paired Combined Prayer (Jam' Taqdim) Prompt */}
      {combinePrompt && (
        <div
          className="fixed inset-x-0 bottom-20 z-40 mx-auto max-w-md px-4"
          role="dialog"
          aria-label="Combined prayer prompt"
        >
          <div
            className="space-y-2.5 rounded-2xl border p-3.5 shadow-xl"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--accent)',
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-semibold leading-snug">
                Also log <strong style={{ color: 'var(--accent)' }}>{FARD_PRAYER_LABELS[combinePrompt.to]}</strong> now (Jam&apos; Taqdim with {FARD_PRAYER_LABELS[combinePrompt.from]})?
              </p>
              <button
                type="button"
                onClick={() => setCombinePrompt(null)}
                aria-label="Dismiss"
                style={{ color: 'var(--muted)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={async () => {
                  await setNamazStatus(selectedDateKey, combinePrompt.to, combinePrompt.mode);
                  await toggleNamazCombined(selectedDateKey, combinePrompt.from);
                  await toggleNamazCombined(selectedDateKey, combinePrompt.to);
                  void triggerLightHaptic();
                  setCombinePrompt(null);
                }}
                className="min-h-[38px] rounded-xl text-xs font-bold"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
              >
                Log {FARD_PRAYER_LABELS[combinePrompt.to]} (Qasr 2)
              </button>
              <button
                type="button"
                onClick={async () => {
                  await setNamazStatus(selectedDateKey, combinePrompt.to, combinePrompt.mode);
                  await toggleNamazCombined(selectedDateKey, combinePrompt.from);
                  await toggleNamazCombined(selectedDateKey, combinePrompt.to);
                  void triggerLightHaptic();
                  setCombinePrompt(null);
                }}
                className="min-h-[38px] rounded-xl border text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--elevated)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              >
                Log Full (4)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
