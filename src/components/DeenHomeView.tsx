import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Database,
  MapPin,
  Moon,
  Plus,
  Search,
  Sparkles,
  Sun,
  TrendingDown,
} from 'lucide-react';
import { triggerLightHaptic, triggerSuccessHaptic } from '../utils/haptics';
import { ISLAMIC_QUOTES } from '../data/islamicQuotes';
import type { DeenTab } from '../types/navigation';
import { GlobalSearchModal } from './GlobalSearchModal';
import { HijriHighlightStrip } from './HijriHighlightStrip';
import { JumuahSanctuarySheet } from './JumuahSanctuarySheet';
import { QiblaCompass } from './QiblaCompass';
import { RamadanSanctuarySheet } from './RamadanSanctuarySheet';
import { FARD_PRAYERS, FARD_PRAYER_LABELS, type FardPrayer } from '../constants/prayer';
import {
  DEFAULT_HOME_CARD_ORDER,
  DEFAULT_KHATAM_STATE,
  DEFAULT_QURAN_STATE,
  db,
  updateSettings,
  type AppSettings,
  type HomeCardId,
  type NamazStatus,
} from '../db/database';
import { extractDayNamazState } from '../db/namazActions';
import {
  formatClockTime,
  formatCountdown,
  formatHijriDate,
  formatLocalDateHeading,
  getLocalDateKey,
} from '../utils/dates';
import { getJumuahWindowStatus, isFridayLocal } from '../utils/jumuahEngine';
import {
  applyMoonPromptDecision,
  getActiveMoonPrompt,
  getRamadanWindowStatus,
  shouldShowRamadanUI,
  type HijriCalendarConfig,
} from '../utils/hijriCalendar';
import { computeKhatamStats } from '../utils/khatamEngine';
import { getLivePrayerTimingBadge } from '../utils/prayerTiming';
import { loadHisnDuas, loadQuranMeta, type QuranMetaFile } from '../utils/offlineData';
import { getLivePrayerSnapshot, PRAYER_SLOT_LABELS } from '../utils/prayerEngine';

interface DeenHomeViewProps {
  settings: AppSettings;
  onGoToNamaz: () => void;
  onGoToKhatm: () => void;
  onOpenSurahKahf: (ayah: number) => void;
  onContinueQuran: (surah: number, ayah: number) => void;
  onGoToFasting: () => void;
  onGoToTab: (tab: DeenTab) => void;
  onOpenDuaCategory: (categoryId: string) => void;
  onOpenSettings: () => void;
  openJumuahTrigger?: number;
  openRamadanTrigger?: number;
}

const STATUS_PILL_STYLE: Record<
  NamazStatus,
  { label: string; bg: string; color: string }
> = {
  jamaah: { label: "Jama'ah", bg: 'var(--accent)', color: 'var(--bg)' },
  on_time: { label: 'On Time', bg: 'var(--accent-soft)', color: 'var(--accent)' },
  delayed: { label: 'Delayed', bg: 'var(--warn-soft)', color: 'var(--warn)' },
  missed: { label: 'Missed', bg: 'var(--danger-soft)', color: 'var(--danger)' },
  unlogged: { label: 'Pending', bg: 'var(--elevated)', color: 'var(--muted)' },
};

function getAmbientGlowColor(currentPrayer: string): string {
  switch (currentPrayer) {
    case 'fajr':
      return 'rgba(99, 102, 241, 0.22)'; // Soft dawn indigo
    case 'maghrib':
      return 'rgba(245, 158, 11, 0.22)'; // Warm sunset amber
    case 'isha':
    case 'none':
      return 'rgba(30, 58, 138, 0.20)'; // Deep calm midnight
    default:
      return 'rgba(16, 185, 129, 0.16)'; // Clean daytime emerald
  }
}

export function DeenHomeView({
  settings,
  onGoToNamaz,
  onGoToKhatm,
  onOpenSurahKahf,
  onContinueQuran,
  onGoToFasting,
  onGoToTab,
  onOpenDuaCategory,
  onOpenSettings,
  openJumuahTrigger = 0,
  openRamadanTrigger = 0,
}: DeenHomeViewProps) {
  const [now, setNow] = useState(() => new Date());
  const [searchOpen, setSearchOpen] = useState(false);
  const [qiblaOpen, setQiblaOpen] = useState(false);
  const [jumuahOpen, setJumuahOpen] = useState(false);
  const [jumuahExpanded, setJumuahExpanded] = useState(false);
  const [previewJumuahChecks, setPreviewJumuahChecks] = useState<string[]>([]);
  const [previewSalawat, setPreviewSalawat] = useState(0);
  const [ramadanOpen, setRamadanOpen] = useState(false);
  const [morningTargetTotal, setMorningTargetTotal] = useState(15);
  const [eveningTargetTotal, setEveningTargetTotal] = useState(15);
  const [quranMeta, setQuranMeta] = useState<QuranMetaFile | null>(null);

  useEffect(() => {
    if (openJumuahTrigger > 0) setJumuahOpen(true);
  }, [openJumuahTrigger]);

  useEffect(() => {
    let active = true;
    loadHisnDuas()
      .then((d) => {
        if (active && d.morningAdhkar?.length) {
          setMorningTargetTotal(d.morningAdhkar.length);
        }
        if (active && d.eveningAdhkar?.length) {
          setEveningTargetTotal(d.eveningAdhkar.length);
        }
      })
      .catch(() => {});
    loadQuranMeta()
      .then((m) => {
        if (active) setQuranMeta(m);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const todayKey = getLocalDateKey(now);
  const currentMonthPrefix = todayKey.slice(0, 7);

  const todayLogs =
    useLiveQuery(
      () => db.namazLogs.where('date').equals(todayKey).toArray(),
      [todayKey],
    ) ?? [];

  const monthLogs =
    useLiveQuery(
      () =>
        db.namazLogs
          .where('date')
          .between(`${currentMonthPrefix}-01`, `${currentMonthPrefix}-31`, true, true)
          .toArray(),
      [currentMonthPrefix],
    ) ?? [];

  const qazaBank = useLiveQuery(() => db.qazaBank.toArray(), []) ?? [];
  const quranState =
    useLiveQuery(async () => (await db.quranState.get('default')) ?? DEFAULT_QURAN_STATE, []) ??
    DEFAULT_QURAN_STATE;
  const khatamState =
    useLiveQuery(async () => (await db.khatamState.get('default')) ?? DEFAULT_KHATAM_STATE, []) ??
    DEFAULT_KHATAM_STATE;
  const khatmHistoryCount = useLiveQuery(() => db.khatmHistory.count(), []) ?? 0;
  const khatmCompletedTotal =
    Math.max(khatamState.completedKhatams?.length ?? 0, khatmHistoryCount);
  const todaySpiritualLog = useLiveQuery(
    () => db.spiritualLogs.get(todayKey),
    [todayKey],
  );

  const snapshot = useMemo(() => getLivePrayerSnapshot(settings, now), [settings, now]);
  const jumuahStatus = useMemo(
    () => getJumuahWindowStatus(settings, now),
    [settings, now],
  );
  const jumuahLog = useLiveQuery(
    () => (jumuahStatus.cycleKey ? db.jumuahLogs.get(jumuahStatus.cycleKey) : undefined),
    [jumuahStatus.cycleKey],
  );
  const JUMUAH_CHECKLIST_ITEMS: { id: string; label: string; sub?: string }[] = [
    { id: 'kahf', label: 'Recite Surah Al-Kahf (Surah 18)', sub: 'Light from this Friday to the next' },
    { id: 'ghusl', label: 'Ghusl', sub: 'Friday bath' },
    { id: 'grooming', label: 'Clean clothes, Miswak & Perfume (Attar)' },
    { id: 'salawat', label: 'Abundant Salawat (Durood)' },
    { id: 'early', label: 'Early arrival & Khutbah focus' },
    { id: 'dua_hour', label: "Du'a in the Last Hour before Maghrib" },
  ];
  const activeJumuahChecks = new Set<string>(
    jumuahStatus.isPreview ? previewJumuahChecks : jumuahLog?.sunnahChecks ?? [],
  );
  const activeSalawatCount = jumuahStatus.isPreview
    ? previewSalawat
    : jumuahLog?.salawatTotal ?? 0;
  const jumuahDoneCount = JUMUAH_CHECKLIST_ITEMS.filter((it) =>
    activeJumuahChecks.has(it.id),
  ).length;
  const jumuahPct = Math.round((jumuahDoneCount / JUMUAH_CHECKLIST_ITEMS.length) * 100);

  const toggleHomeJumuahCheck = async (itemId: string) => {
    triggerLightHaptic();
    if (jumuahStatus.isPreview) {
      setPreviewJumuahChecks((prev) =>
        prev.includes(itemId) ? prev.filter((x) => x !== itemId) : [...prev, itemId],
      );
      return;
    }
    const cycleKey = jumuahStatus.cycleKey;
    const existing = await db.jumuahLogs.get(cycleKey);
    const prevChecks = existing?.sunnahChecks ?? [];
    const nextChecks = prevChecks.includes(itemId)
      ? prevChecks.filter((x) => x !== itemId)
      : [...prevChecks, itemId];
    const nextSalawat = existing?.salawatTotal ?? 0;
    const honored =
      Boolean(existing?.honored) ||
      nextChecks.length >= 2 ||
      (existing?.kahfSegments?.length ?? 0) > 0 ||
      nextSalawat >= 10;
    await db.jumuahLogs.put({
      weekKey: cycleKey,
      kahfSegments: existing?.kahfSegments ?? [],
      salawatTotal: nextSalawat,
      salawatMode: existing?.salawatMode ?? 'short',
      sunnahChecks: nextChecks,
      honored,
      updatedAt: getLocalDateKey(),
    });
    if (nextChecks.length === JUMUAH_CHECKLIST_ITEMS.length) {
      triggerSuccessHaptic();
    }
  };

  const bumpHomeSalawat = async () => {
    triggerLightHaptic();
    if (jumuahStatus.isPreview) {
      setPreviewSalawat((c) => c + 1);
      if (!previewJumuahChecks.includes('salawat')) {
        setPreviewJumuahChecks((prev) => [...prev, 'salawat']);
      }
      return;
    }
    const cycleKey = jumuahStatus.cycleKey;
    const existing = await db.jumuahLogs.get(cycleKey);
    const nextSalawat = (existing?.salawatTotal ?? 0) + 1;
    const prevChecks = existing?.sunnahChecks ?? [];
    const nextChecks = prevChecks.includes('salawat')
      ? prevChecks
      : [...prevChecks, 'salawat'];
    await db.jumuahLogs.put({
      weekKey: cycleKey,
      kahfSegments: existing?.kahfSegments ?? [],
      salawatTotal: nextSalawat,
      salawatMode: existing?.salawatMode ?? 'short',
      sunnahChecks: nextChecks,
      honored: Boolean(existing?.honored) || nextSalawat >= 10 || nextChecks.length >= 2,
      updatedAt: getLocalDateKey(),
    });
  };
  const ramadanStatus = useMemo(
    () => getRamadanWindowStatus(settings, now),
    [settings, now],
  );
  const showRamadanUI = shouldShowRamadanUI(ramadanStatus);

  useEffect(() => {
    if (openRamadanTrigger > 0 && showRamadanUI) setRamadanOpen(true);
  }, [openRamadanTrigger, showRamadanUI]);

  useEffect(() => {
    if (!showRamadanUI && ramadanOpen) setRamadanOpen(false);
  }, [showRamadanUI, ramadanOpen]);

  const dayState = useMemo(() => extractDayNamazState(todayLogs), [todayLogs]);

  const showMorningProgress = settings.showMorningProgress !== false;
  const showEveningProgress = settings.showEveningProgress !== false;
  const showDailyReadingGoal = settings.showDailyReadingGoal !== false;
  const morningDoneCount = Object.values(todaySpiritualLog?.morningCounts ?? {}).filter(
    (c) => c > 0,
  ).length;
  const morningPct = Math.min(
    100,
    Math.round((morningDoneCount / Math.max(1, morningTargetTotal)) * 100),
  );
  const eveningDoneCount = Object.values(todaySpiritualLog?.eveningCounts ?? {}).filter(
    (c) => c > 0,
  ).length;
  const eveningPct = Math.min(
    100,
    Math.round((eveningDoneCount / Math.max(1, eveningTargetTotal)) * 100),
  );
  const todayAyahsRead =
    quranState.lastReadDate === todayKey ? (quranState.ayahsReadToday ?? 0) : 0;
  const dailyAyahGoal = quranState.dailyAyahGoal ?? 20;
  const dailyGoalPct = Math.min(
    100,
    Math.round((todayAyahsRead / Math.max(1, dailyAyahGoal)) * 100),
  );

  const khatamStats = useMemo(
    () => computeKhatamStats(khatamState, quranMeta),
    [khatamState, quranMeta],
  );
  const currentKhatmNum = khatamState.activeKhatamNumber ?? quranState.khatmNumber ?? 1;
  const completedJuzCount = khatamStats.completedJuzCount;
  const khatmPct = khatamStats.pct;
  const khatmReadyToFinish = khatamStats.pct >= 100 || completedJuzCount >= 30;

  const weakestInsight = useMemo(() => {
    const stats = new Map<
      FardPrayer,
      { total: number; missed: number; delayed: number; onTimeOrJamaah: number }
    >();
    for (const p of FARD_PRAYERS) {
      stats.set(p, { total: 0, missed: 0, delayed: 0, onTimeOrJamaah: 0 });
    }
    let totalLogs = 0;
    for (const log of monthLogs) {
      if (log.status === 'unlogged') continue;
      const bucket = stats.get(log.prayer);
      if (!bucket) continue;
      bucket.total += 1;
      totalLogs += 1;
      if (log.status === 'missed') bucket.missed += 1;
      else if (log.status === 'delayed') bucket.delayed += 1;
      else bucket.onTimeOrJamaah += 1;
    }
    if (totalLogs === 0) return null;

    let weakest: {
      prayer: FardPrayer;
      missed: number;
      delayed: number;
      total: number;
      rate: number;
    } | null = null;
    for (const p of FARD_PRAYERS) {
      const bucket = stats.get(p)!;
      if (bucket.total === 0) continue;
      const rate = bucket.onTimeOrJamaah / bucket.total;
      if (!weakest || rate < weakest.rate || (rate === weakest.rate && bucket.missed > weakest.missed)) {
        weakest = { prayer: p, missed: bucket.missed, delayed: bucket.delayed, total: bucket.total, rate };
      }
    }
    return weakest;
  }, [monthLogs]);

  const hijriConfig = useMemo<HijriCalendarConfig>(
    () => ({
      hijriRegionPreset: settings.hijriRegionPreset ?? 'local-india',
      hijriMonthOverrides: settings.hijriMonthOverrides ?? {},
      moonPromptState: settings.moonPromptState ?? {},
    }),
    [settings.hijriRegionPreset, settings.hijriMonthOverrides, settings.moonPromptState],
  );
  const hijri = formatHijriDate(now, hijriConfig);

  // 2-Evening Cascading Moon-Sighting Prompt (strictly Ramadan YYYY-09 & Shawwal YYYY-10, 48h auto-dismiss)
  const activeMoonPrompt = useMemo(
    () => getActiveMoonPrompt(settings, now),
    [settings, now],
  );

  const handleMoonConfirm = (confirmNow: boolean) => {
    if (!activeMoonPrompt) return;
    const patch = applyMoonPromptDecision(settings, activeMoonPrompt, confirmNow, todayKey);
    void updateSettings(patch);
  };
  const gregorian = formatLocalDateHeading(now);
  const totalQaza = qazaBank.reduce((sum, item) => sum + item.count, 0);
  const dailyQuote = useMemo(() => {
    const daySeed = Number(todayKey.replace(/-/g, '')) || 1;
    return ISLAMIC_QUOTES[daySeed % ISLAMIC_QUOTES.length];
  }, [todayKey]);

  // Quiet monthly backup nudge if 30+ days overdue
  const backupOverdueDays = useMemo(() => {
    if (!settings.lastBackupAt) return null;
    const diff = Math.floor(
      (Date.now() - new Date(settings.lastBackupAt).getTime()) / 86_400_000,
    );
    return diff >= 30 ? diff : null;
  }, [settings.lastBackupAt]);

  const ambientColor = jumuahStatus.active && jumuahStatus.phase === 'golden'
    ? 'rgba(245, 158, 11, 0.26)'
    : getAmbientGlowColor(snapshot.currentPrayer);

  const hiddenSet = useMemo(
    () => new Set<HomeCardId>(settings.hiddenHomeCards ?? []),
    [settings.hiddenHomeCards],
  );
  const orderedCards = useMemo(() => {
    const saved = settings.homeCardOrder ?? [];
    const seen = new Set<HomeCardId>();
    const list: HomeCardId[] = [];
    for (const id of saved) {
      if (DEFAULT_HOME_CARD_ORDER.includes(id) && !seen.has(id)) {
        seen.add(id);
        list.push(id);
      }
    }
    for (const id of DEFAULT_HOME_CARD_ORDER) {
      if (!seen.has(id)) list.push(id);
    }
    return list;
  }, [settings.homeCardOrder]);

  const cardNodes: Record<HomeCardId, ReactNode> = {
    jumuah: jumuahStatus.active ? (
      <section
        key="jumuah"
        className="w-full overflow-hidden rounded-3xl transition-all"
        style={{
          background:
            jumuahStatus.phase === 'golden'
              ? 'linear-gradient(135deg, rgba(245,158,11,0.22), var(--surface))'
              : 'linear-gradient(135deg, rgba(16,185,129,0.20), rgba(212,175,55,0.14), var(--surface))',
          border:
            jumuahStatus.phase === 'golden'
              ? '1px solid rgba(245,158,11,0.45)'
              : '1px solid rgba(212,175,55,0.4)',
        }}
      >
        <button
          type="button"
          aria-expanded={jumuahExpanded}
          onClick={() => setJumuahExpanded((v) => !v)}
          className="tap-press w-full p-4 text-left"
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
              style={{
                backgroundColor:
                  jumuahStatus.phase === 'golden'
                    ? 'rgba(245,158,11,0.25)'
                    : 'rgba(212,175,55,0.22)',
                color: jumuahStatus.phase === 'golden' ? '#F59E0B' : '#D4AF37',
              }}
            >
              <Sparkles className="h-3 w-3" />
              {jumuahStatus.phase === 'eve'
                ? "Eve of Jumu'ah"
                : jumuahStatus.phase === 'morning'
                  ? "Jumu'ah Mubarak"
                  : 'Golden Hour'}
              {jumuahStatus.isPreview ? ' · Preview' : ''}
            </span>
            <div className="flex items-center gap-1.5">
              <span
                className="text-[11px] font-bold tabular-nums"
                style={{ color: jumuahStatus.phase === 'golden' ? '#F59E0B' : '#D4AF37' }}
              >
                {jumuahDoneCount} / {JUMUAH_CHECKLIST_ITEMS.length}
              </span>
              {jumuahExpanded ? (
                <ChevronUp
                  className="h-4 w-4"
                  style={{ color: jumuahStatus.phase === 'golden' ? '#F59E0B' : '#D4AF37' }}
                />
              ) : (
                <ChevronDown
                  className="h-4 w-4"
                  style={{ color: jumuahStatus.phase === 'golden' ? '#F59E0B' : '#D4AF37' }}
                />
              )}
            </div>
          </div>
          <p className="mt-2 text-sm font-bold">Jumu&apos;ah Mode</p>
          <p className="mt-0.5 text-[11px]" style={{ color: 'var(--muted)' }}>
            {jumuahDoneCount} / {JUMUAH_CHECKLIST_ITEMS.length} completed ·{' '}
            {jumuahExpanded ? 'Tap to collapse checklist' : 'Tap to open Friday Sunnah checklist'}
          </p>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'rgba(255,255,255,0.12)' }}>
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${jumuahPct}%`,
                backgroundColor: jumuahStatus.phase === 'golden' ? '#F59E0B' : '#D4AF37',
              }}
            />
          </div>
        </button>

        {jumuahExpanded && (
          <div
            className="space-y-2 border-t px-4 pb-4 pt-3"
            style={{ borderColor: 'rgba(212,175,55,0.22)' }}
          >
            {jumuahStatus.isPreview && (
              <p
                className="rounded-xl px-2.5 py-1.5 text-center text-[10px] font-semibold"
                style={{ backgroundColor: 'var(--warn-soft)', color: 'var(--warn)' }}
              >
                Preview Mode — changes are not saved
              </p>
            )}

            {JUMUAH_CHECKLIST_ITEMS.map((item) => {
              const checked = activeJumuahChecks.has(item.id);
              const accent = jumuahStatus.phase === 'golden' ? '#F59E0B' : '#D4AF37';
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-2 rounded-2xl px-3 py-2.5"
                  style={{
                    backgroundColor: checked ? 'rgba(16,185,129,0.12)' : 'var(--surface)',
                    border: `1px solid ${checked ? 'var(--accent)' : 'var(--hairline, var(--border))'}`,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void toggleHomeJumuahCheck(item.id)}
                      aria-pressed={checked}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <span
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md transition-colors"
                        style={{
                          backgroundColor: checked ? 'var(--accent)' : 'var(--elevated)',
                          border: `1px solid ${checked ? 'var(--accent)' : 'var(--border)'}`,
                          color: 'var(--bg)',
                        }}
                      >
                        {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                      </span>
                      <div className="min-w-0">
                        <p
                          className="text-xs font-semibold leading-snug"
                          style={{
                            color: checked ? 'var(--accent)' : 'var(--text)',
                            textDecoration: checked ? 'line-through' : 'none',
                            opacity: checked ? 0.88 : 1,
                          }}
                        >
                          {item.label}
                        </p>
                        {item.sub && (
                          <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
                            {item.sub}
                          </p>
                        )}
                      </div>
                    </button>

                    {item.id === 'salawat' && (
                      <button
                        type="button"
                        onClick={() => void bumpHomeSalawat()}
                        className="tap-press inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-lg px-2 text-[11px] font-bold tabular-nums"
                        style={{ backgroundColor: 'rgba(212,175,55,0.18)', color: accent }}
                        aria-label="Increment Salawat count"
                      >
                        <Plus className="h-3 w-3" />
                        <span>{activeSalawatCount}</span>
                      </button>
                    )}
                  </div>

                  {item.id === 'kahf' && (
                    <button
                      type="button"
                      onClick={() => onOpenSurahKahf(1)}
                      className="tap-press inline-flex min-h-[34px] w-full items-center justify-between rounded-xl px-3 text-[11px] font-bold"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent)',
                      }}
                    >
                      <span>Read Al-Kahf (Surah 18)</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => setJumuahOpen(true)}
              className="tap-press flex min-h-[36px] w-full items-center justify-center gap-1 rounded-xl text-[11px] font-semibold"
              style={{
                backgroundColor: 'var(--surface)',
                color: jumuahStatus.phase === 'golden' ? '#F59E0B' : '#D4AF37',
                border: '1px solid var(--hairline, var(--border))',
              }}
            >
              <span>Open Full Jumu&apos;ah Sanctuary</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </section>
    ) : null,

    countdown: (
      <section key="countdown" className="soft-card p-5">
        {snapshot.valid ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--muted)' }}>
                <Clock className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                <span>
                  Next: {PRAYER_SLOT_LABELS[snapshot.nextPrayer]}
                  {snapshot.isNextTomorrow ? ' (Tomorrow)' : ''}
                </span>
              </div>
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                {formatClockTime(snapshot.nextPrayerTime)}
              </span>
            </div>

            <div className="mt-3 flex items-baseline justify-between gap-3">
              <p className="text-4xl font-bold tabular-nums tracking-tight">
                {formatCountdown(snapshot.countdownMs)}
              </p>
              <div className="text-right text-xs" style={{ color: 'var(--muted)' }}>
                <p>Current</p>
                <p className="font-semibold" style={{ color: 'var(--text)' }}>
                  {PRAYER_SLOT_LABELS[snapshot.currentPrayer]}
                </p>
              </div>
            </div>

            {snapshot.activeMakruh && (
              <div
                className="mt-3 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium"
                style={{ backgroundColor: 'var(--warn-soft)', color: 'var(--warn)' }}
              >
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  Makruh: {snapshot.activeMakruh.label} (until {formatClockTime(snapshot.activeMakruh.end)})
                </span>
              </div>
            )}

            <div
              className="mt-4 grid grid-cols-2 gap-2.5 pt-3.5"
              style={{ borderTop: '1px solid var(--hairline, var(--border))' }}
            >
              <div className="flex items-center gap-2">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  <Moon className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[10px]" style={{ color: 'var(--muted)' }}>Tahajjud (Last ⅓)</p>
                  <p className="text-xs font-semibold tabular-nums">
                    {formatClockTime(snapshot.sunnah.lastThirdOfTheNight)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                  style={{ backgroundColor: 'var(--elevated)', color: 'var(--muted)' }}
                >
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[10px]" style={{ color: 'var(--muted)' }}>Sunrise</p>
                  <p className="text-xs font-semibold tabular-nums">
                    {formatClockTime(snapshot.times.sunrise)}
                  </p>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="py-2 text-center text-xs" style={{ color: 'var(--muted)' }}>
            <p>Unable to calculate prayer times for saved coordinates.</p>
            <button
              type="button"
              onClick={onOpenSettings}
              className="mt-2 font-semibold underline"
              style={{ color: 'var(--accent)' }}
            >
              Update coordinates in Settings
            </button>
          </div>
        )}
      </section>
    ),

    prayers: (
      <section key="prayers" className="soft-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Today&apos;s Prayers</h2>
          <button
            type="button"
            onClick={onGoToNamaz}
            className="inline-flex items-center gap-1 text-xs font-semibold"
            style={{ color: 'var(--accent)' }}
          >
            <span>Log</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-5 gap-1.5">
          {FARD_PRAYERS.map((prayer) => {
            const log = dayState.byPrayer.get(prayer);
            const status: NamazStatus = log?.status ?? 'unlogged';
            const pill = STATUS_PILL_STYLE[status];
            const isNext = snapshot.nextPrayer === prayer && !snapshot.isNextTomorrow;
            const label =
              prayer === 'dhuhr' && isFridayLocal(now) ? "Jumu'ah" : FARD_PRAYER_LABELS[prayer];
            const liveTiming =
              settings.showPrayerTimingBadges !== false && status === 'unlogged'
                ? getLivePrayerTimingBadge(prayer, snapshot.times, settings, now, { settings })
                : null;
            return (
              <button
                key={prayer}
                type="button"
                onClick={onGoToNamaz}
                className="tap-press flex min-h-[66px] flex-col items-center justify-between rounded-2xl px-1 py-2 text-center"
                style={{
                  backgroundColor: pill.bg,
                  border: isNext
                    ? '1px solid var(--accent)'
                    : liveTiming?.state === 'delayed'
                      ? '1px solid var(--warn)'
                      : '1px solid var(--hairline, transparent)',
                  color: pill.color,
                }}
              >
                <span className="text-[10px] font-semibold leading-none">{label}</span>
                <span className="text-[9px] font-medium leading-tight opacity-90">
                  {formatClockTime(snapshot.times[prayer])}
                </span>
                <span
                  className="text-[8px] font-bold leading-none"
                  style={{
                    color:
                      liveTiming?.state === 'on-time'
                        ? 'var(--accent)'
                        : liveTiming?.state === 'delayed'
                          ? 'var(--warn)'
                          : liveTiming?.state === 'missed'
                            ? 'var(--danger)'
                            : undefined,
                  }}
                >
                  {liveTiming && liveTiming.state !== 'upcoming'
                    ? liveTiming.shortLabel
                    : pill.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    ),

    weakest: weakestInsight ? (
      <section key="weakest" className="soft-card flex items-start gap-3 p-4">
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
          style={{
            backgroundColor: weakestInsight.rate < 0.7 ? 'var(--warn-soft)' : 'var(--accent-soft)',
            color: weakestInsight.rate < 0.7 ? 'var(--warn)' : 'var(--accent)',
          }}
        >
          <TrendingDown className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold">Weakest Prayer This Month</p>
          <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
            <span className="font-semibold" style={{ color: 'var(--text)' }}>
              {FARD_PRAYER_LABELS[weakestInsight.prayer]}
            </span>{' '}
            — {Math.round(weakestInsight.rate * 100)}% on time/Jama&apos;ah across{' '}
            {weakestInsight.total} logged {weakestInsight.total === 1 ? 'day' : 'days'}.
          </p>
        </div>
      </section>
    ) : null,

    khatm: (
      <button
        key="khatm"
        type="button"
        onClick={onGoToKhatm}
        className="soft-card tap-press w-full p-4 text-left"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="text-sm font-semibold">Quran Khatam</span>
          </div>
          <span
            className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
            style={{
              backgroundColor: khatmCompletedTotal > 0 ? 'var(--accent-soft)' : 'var(--elevated)',
              color: khatmCompletedTotal > 0 ? 'var(--accent)' : 'var(--muted)',
            }}
          >
            {khatmCompletedTotal === 0
              ? '0 Completed'
              : khatmCompletedTotal === 1
                ? '1 Finished'
                : `${khatmCompletedTotal} Finished`}
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline justify-between gap-2">
          <p className="text-xs font-medium">
            Khatam #{currentKhatmNum}{' '}
            <span style={{ color: 'var(--muted)' }}>
              · {khatamStats.completedAyahs.toLocaleString()} / 6,236 ayahs ({khatmPct}%)
            </span>
          </p>
          {khatmReadyToFinish && (
            <span className="text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>
              Complete →
            </span>
          )}
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--elevated)' }}>
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${khatmPct}%`, backgroundColor: 'var(--accent)' }}
          />
        </div>
      </button>
    ),

    dailyGoal: showDailyReadingGoal ? (
      <button
        key="dailyGoal"
        type="button"
        onClick={() => onGoToTab('quran')}
        className="soft-card tap-press w-full px-4 py-3 text-left"
      >
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold">
            {dailyAyahGoal === 312 ? '20-Day Reader Goal' : 'Daily Reader Goal'}
          </span>
          <span className="font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
            {todayAyahsRead} / {dailyAyahGoal} ayahs ({dailyGoalPct}%)
          </span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--elevated)' }}>
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${dailyGoalPct}%`, backgroundColor: 'var(--accent)' }}
          />
        </div>
      </button>
    ) : null,

    morningProgress: (showMorningProgress || showEveningProgress) ? (
      <div
        key="morningProgress"
        className={`grid gap-2 ${showMorningProgress && showEveningProgress ? 'grid-cols-2' : 'grid-cols-1'}`}
      >
        {showMorningProgress && (
          <button
            type="button"
            onClick={() => onGoToTab('duas')}
            className="soft-card tap-press w-full px-3 py-2.5 text-left"
          >
            <div className="flex items-center justify-between gap-1 text-[11px]">
              <span className="inline-flex min-w-0 items-center gap-1 font-semibold">
                <Sun className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                <span className="truncate">Morning</span>
              </span>
              <span className="shrink-0 font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
                {morningPct}%
              </span>
            </div>
            <p className="mt-0.5 text-[10px] tabular-nums" style={{ color: 'var(--muted)' }}>
              {morningDoneCount} / {morningTargetTotal} adhkar
            </p>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--elevated)' }}>
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${morningPct}%`, backgroundColor: 'var(--accent)' }}
              />
            </div>
          </button>
        )}
        {showEveningProgress && (
          <button
            type="button"
            onClick={() => onGoToTab('duas')}
            className="soft-card tap-press w-full px-3 py-2.5 text-left"
          >
            <div className="flex items-center justify-between gap-1 text-[11px]">
              <span className="inline-flex min-w-0 items-center gap-1 font-semibold">
                <Moon className="h-3.5 w-3.5 shrink-0" style={{ color: '#D4AF37' }} />
                <span className="truncate">Evening</span>
              </span>
              <span className="shrink-0 font-bold tabular-nums" style={{ color: '#D4AF37' }}>
                {eveningPct}%
              </span>
            </div>
            <p className="mt-0.5 text-[10px] tabular-nums" style={{ color: 'var(--muted)' }}>
              {eveningDoneCount} / {eveningTargetTotal} adhkar
            </p>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--elevated)' }}>
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${eveningPct}%`, backgroundColor: '#D4AF37' }}
              />
            </div>
          </button>
        )}
      </div>
    ) : null,

    qaza: (
      <button
        key="qaza"
        type="button"
        onClick={onGoToNamaz}
        className="soft-card tap-press flex min-h-[56px] w-full items-center justify-between px-4 py-3 text-left"
      >
        <div>
          <p className="text-xs font-semibold">Qaza Bank</p>
          <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
            {totalQaza === 0
              ? 'All caught up — Alhamdulillah'
              : settings.qadaPaceMode
                ? 'Pace mode ON · 1 with each Fard'
                : 'Tap to gently pay down missed prayers'}
          </p>
        </div>
        <span
          className="rounded-xl px-3 py-1 text-sm font-bold tabular-nums"
          style={{
            backgroundColor: totalQaza === 0 ? 'var(--accent-soft)' : 'var(--danger-soft)',
            color: totalQaza === 0 ? 'var(--accent)' : 'var(--danger)',
          }}
        >
          {totalQaza}
        </span>
      </button>
    ),

    hijriStrip: (
      <HijriHighlightStrip
        key="hijriStrip"
        onStartSunnahFast={onGoToFasting}
        hijriConfig={hijriConfig}
        showRamadanUI={showRamadanUI}
        ramadanDay={ramadanStatus.day}
      />
    ),

    qibla: (
      <section key="qibla" className="soft-card overflow-hidden">
        <button
          type="button"
          onClick={() => setQiblaOpen((o) => !o)}
          className="tap-press flex min-h-[54px] w-full items-center justify-between gap-2 px-4 py-3 text-left"
        >
          <div className="flex items-center gap-2.5">
            <Compass className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <div>
              <p className="text-xs font-semibold">Qibla Finder</p>
              <p className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
                {snapshot.qiblaBearing !== null
                  ? `${snapshot.qiblaBearing.toFixed(1)}° from North · Offline`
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
          <div className="p-3" style={{ borderTop: '1px solid var(--hairline, var(--border))' }}>
            <QiblaCompass
              bearing={snapshot.qiblaBearing}
              cityLabel={settings.cityLabel}
              lat={settings.lat}
              lng={settings.lng}
              onOpenSettings={onOpenSettings}
            />
          </div>
        )}
      </section>
    ),

    dailyQuote: (
      <section key="dailyQuote" className="soft-card p-4">
        <p
          className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider"
          style={{ color: 'var(--accent)' }}
        >
          <Sparkles className="h-3 w-3" />
          Daily Reminder · {dailyQuote.category}
        </p>
        <p className="mt-1.5 text-xs italic leading-relaxed" style={{ color: 'var(--text)' }}>
          &ldquo;{dailyQuote.text}&rdquo;
        </p>
        <p className="mt-1 text-[10px]" style={{ color: 'var(--muted)' }}>
          — {dailyQuote.source}
        </p>
      </section>
    ),

    continueReading: (
      <button
        key="continueReading"
        type="button"
        onClick={() => onContinueQuran(quranState.lastSurah || 1, quranState.lastAyah || 1)}
        className="tap-press flex min-h-[50px] w-full items-center justify-between rounded-2xl px-4 py-2.5 text-left"
        style={{
          backgroundColor: 'var(--accent-soft)',
          border: '1px solid var(--accent)',
        }}
      >
        <div className="text-xs">
          <p className="font-bold" style={{ color: 'var(--accent)' }}>
            Continue Reading
          </p>
          <p className="text-[11px]" style={{ color: 'var(--text)' }}>
            Quran {quranState.lastSurah}:{quranState.lastAyah} ·{' '}
            {(settings.quranExperienceMode ?? 'read') === 'recite' ? 'Recite Mode' : 'Read Mode'}
          </p>
        </div>
        <ArrowRight className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
      </button>
    ),
  };

  return (
    <div
      className="ambient-glow mx-auto flex w-full max-w-md flex-col gap-3.5 px-4 py-4 pb-8"
      style={{ '--ambient-color': ambientColor } as React.CSSProperties}
    >
      {/* Date Header + Compact Icon-Only Search Button */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {hijri && (
            <p className="text-xs font-semibold tracking-wide" style={{ color: 'var(--accent)' }}>
              {hijri}
            </p>
          )}
          <h1 className="mt-0.5 text-xl font-bold tracking-tight">{gregorian}</h1>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Open offline search"
            className="tap-press flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: 'var(--surface)',
              border: '1px solid var(--hairline, var(--border))',
              color: 'var(--accent)',
            }}
          >
            <Search className="h-4 w-4" strokeWidth={2.1} />
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="tap-press inline-flex min-h-[40px] max-w-[128px] items-center gap-1 rounded-2xl px-2.5 text-[11px] font-medium"
            style={{
              backgroundColor: 'var(--surface)',
              border: '1px solid var(--hairline, var(--border))',
              color: 'var(--muted)',
            }}
          >
            <MapPin className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="truncate">{settings.cityLabel}</span>
          </button>
        </div>
      </div>

      {/* Quiet Monthly Backup Nudge (only if 30+ days overdue) */}
      {backupOverdueDays !== null && (
        <button
          type="button"
          onClick={onOpenSettings}
          className="tap-press flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-left text-[11px]"
          style={{ backgroundColor: 'var(--warn-soft)', color: 'var(--warn)' }}
        >
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Database className="h-3.5 w-3.5" />
            Last backup was {backupOverdueDays} days ago
          </span>
          <span className="font-bold">Backup →</span>
        </button>
      )}

      {/* 2-Evening Cascading Moon-Sighting Prompts (29 Sha'ban & 29 Ramadan) */}
      {activeMoonPrompt && (
        <section
          className="soft-card space-y-3 p-4"
          style={{
            background: 'linear-gradient(135deg, rgba(212,175,55,0.16), var(--surface))',
            border: '1px solid #D4AF37',
          }}
        >
          <div>
            <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider" style={{ color: '#D4AF37' }}>
              <Moon className="h-3 w-3" />
              {activeMoonPrompt.kind === 'shaban29' ? 'Ramadan Moon Sighting' : 'Shawwal / Eid Moon Sighting'}
              {activeMoonPrompt.evening === 2 ? ' · Final Check' : ''}
              {activeMoonPrompt.isTest ? ' · Test' : ''}
            </p>
            <h2 className="mt-1 text-sm font-bold leading-snug">
              {activeMoonPrompt.kind === 'shaban29'
                ? 'Has the Ramadan moon been sighted in your locality?'
                : 'Has the Shawwal (Eid al-Fitr) moon been sighted?'}
            </h2>
          </div>

          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => handleMoonConfirm(true)}
              className="tap-press min-h-[40px] w-full rounded-xl px-3 text-xs font-bold"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
            >
              Yes, sighted (Starts tomorrow)
            </button>
            <button
              type="button"
              onClick={() => handleMoonConfirm(false)}
              className="tap-press min-h-[38px] w-full rounded-xl px-3 text-[11px] font-semibold"
              style={{ backgroundColor: 'var(--elevated)', color: 'var(--text)' }}
            >
              {activeMoonPrompt.evening === 2
                ? 'Not yet (Starts day after tomorrow)'
                : 'Not yet'}
            </button>
          </div>
        </section>
      )}

      {/* Single Automatic Deen-Only Ramadan Card (zero clutter 11 months of the year!) */}
      {showRamadanUI && (
        <button
          type="button"
          onClick={() => setRamadanOpen(true)}
          className="tap-press w-full rounded-3xl p-4 text-left"
          style={{
            background: ramadanStatus.isLastTen
              ? 'linear-gradient(135deg, rgba(212,175,55,0.24), var(--surface))'
              : 'linear-gradient(135deg, rgba(16,185,129,0.20), rgba(212,175,55,0.14), var(--surface))',
            border: ramadanStatus.isLastTen
              ? '1px solid #D4AF37'
              : '1px solid rgba(16,185,129,0.4)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
              style={{
                backgroundColor: 'rgba(212,175,55,0.2)',
                color: '#D4AF37',
              }}
            >
              <Moon className="h-3 w-3" />
              Day {ramadanStatus.day} · {ramadanStatus.ashra === 1 ? '1st Ashra' : ramadanStatus.ashra === 2 ? '2nd Ashra' : '3rd Ashra'}
              {ramadanStatus.isPreview ? ' · Preview' : ''}
            </span>
            {ramadanStatus.countdownTarget && ramadanStatus.countdownTarget.getTime() > now.getTime() && (
              <span className="text-xs font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
                {ramadanStatus.countdownLabel}{' '}
                {formatCountdown(ramadanStatus.countdownTarget.getTime() - now.getTime())}
              </span>
            )}
          </div>
          <p className="mt-2 text-sm font-bold">Open Ramadan Sanctuary</p>
          <p className="mt-0.5 text-[11px]" style={{ color: 'var(--muted)' }}>
            {ramadanStatus.isOddNight
              ? "Odd Night — Laylatul Qadr dua pinned inside"
              : 'Flexible Juz, Tarawih, Witr, Qunoot & 30-day reflection grid'}
          </p>
        </button>
      )}

      {/* Modular Ordered Home Cards */}
      {orderedCards.map((id) => (hiddenSet.has(id) ? null : cardNodes[id]))}

      {searchOpen && (
        <GlobalSearchModal
          onClose={() => setSearchOpen(false)}
          onNavigate={onGoToTab}
          onOpenAyah={onContinueQuran}
          onOpenDuaCategory={onOpenDuaCategory}
        />
      )}

      <JumuahSanctuarySheet
        open={jumuahOpen}
        onClose={() => setJumuahOpen(false)}
        status={jumuahStatus}
        settings={settings}
        onOpenSurahKahf={onOpenSurahKahf}
      />

      {showRamadanUI && (
        <RamadanSanctuarySheet
          open={ramadanOpen}
          onClose={() => setRamadanOpen(false)}
          status={ramadanStatus}
          settings={settings}
          quranMeta={quranMeta}
          onContinueQuran={() =>
            onContinueQuran(quranState.lastSurah || 1, quranState.lastAyah || 1)
          }
          onOpenDuas={() => onOpenDuaCategory('26')}
        />
      )}
    </div>
  );
}
