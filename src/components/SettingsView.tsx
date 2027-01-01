import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bell,
  Check,
  ChevronDown,
  Copy,
  Database,
  Download,
  Dumbbell,
  Fingerprint,
  LayoutGrid,
  MapPin,
  Navigation,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Share2,
  Trash2,
  Upload,
  Volume2,
  Wrench,
} from 'lucide-react';
import { CALC_METHOD_OPTIONS, DEFAULT_GYM_TAGS, FARD_PRAYERS, FARD_PRAYER_LABELS } from '../constants/prayer';
import {
  downloadBackupJson,
  getTableCounts,
  parseAndValidateBackup,
  restoreBackupPayload,
  shareBackupJson,
  type ParsedBackupSummary,
  type TableCounts,
} from '../db/backup';
import {
  DEFAULT_HOME_CARD_ORDER,
  DEFAULT_QURAN_STATE,
  DEFAULT_SETTINGS,
  db,
  updateSettings,
  type AppSettings,
  type HomeCardId,
} from '../db/database';
import { ensureQuranStateRow } from '../db/quranActions';
import type { AppTheme } from '../types/navigation';
import { formatHijriDate } from '../utils/dates';
import {
  formatHijriMonthKey,
  getHijriParts,
  getRamadanWindowStatus,
  shouldShowRamadanUI,
  type HijriCalendarConfig,
} from '../utils/hijriCalendar';
import { ensureNotificationPermission } from '../utils/notifications';
import {
  CURRENT_APP_VERSION,
  checkForAppUpdate,
  openUpdateDownload,
  parseReleaseNotesBullets,
} from '../utils/appUpdater';
import { OfflineDownloadsPanel } from './OfflineDownloadsPanel';
import {
  DEFAULT_RECITER_ID,
  formatBytes,
  getAudioCacheUsage,
  getReciterById,
  type AudioCacheUsage,
} from '../utils/quranAudio';
import { getSubtitleCacheUsage } from '../utils/quranSubtitles';

interface SettingsViewProps {
  settings: AppSettings;
  onClose: () => void;
  openUpdateTrigger?: number;
  initialUpdate?: {
    latestVersion: string;
    downloadUrl: string;
    releaseNotes: string;
  } | null;
}

type AccordionKey =
  | 'appearance'
  | 'prayer'
  | 'notifications'
  | 'home'
  | 'gym'
  | 'privacy'
  | 'backup'
  | 'audio'
  | 'share'
  | 'developer';

const ANDROID_APK_URL =
  'https://github.com/mohammedshezin07-netizen/deengym/releases/latest';
const LIVE_PWA_URL = 'https://agnmt.vercel.app';

const THEME_CHOICES: { id: AppTheme; label: string; swatches: [string, string, string] }[] = [
  { id: 'amoled', label: 'AMOLED Dark', swatches: ['#000000', '#0D0F12', '#10B981'] },
  { id: 'light', label: 'Calm Light', swatches: ['#F8FAFC', '#FFFFFF', '#059669'] },
  { id: 'sepia', label: 'Mushaf Sepia', swatches: ['#F5ECD7', '#EDE0C4', '#7C5A2B'] },
  { id: 'midnight-gold', label: 'Midnight Gold', swatches: ['#0C101C', '#131A2C', '#D4AF37'] },
];

const HOME_CARD_LABELS: Record<HomeCardId, string> = {
  jumuah: "Jumu'ah Card",
  countdown: 'Prayer Countdown',
  prayers: "Today's Prayers",
  weakest: 'Weakest Prayer',
  khatm: 'Quran Khatam',
  dailyGoal: 'Daily Reader Goal',
  morningProgress: 'Morning & Evening Progress',
  qaza: 'Qaza Bank',
  hijriStrip: 'Hijri Fasting Strip',
  qibla: 'Qibla Finder',
  dailyQuote: 'Daily Reminder',
  continueReading: 'Continue Reading',
};

export function SettingsView({
  settings,
  onClose,
  openUpdateTrigger = 0,
  initialUpdate = null,
}: SettingsViewProps) {
  // Single-open accordion: all sections collapsed by default!
  const [openKey, setOpenKey] = useState<AccordionKey | null>(null);
  const [hijriExpanded, setHijriExpanded] = useState(false);
  const [customGraceOpen, setCustomGraceOpen] = useState(false);
  const [homeCardsOpen, setHomeCardsOpen] = useState(false);
  const [versionTapCount, setVersionTapCount] = useState(0);
  const [devToast, setDevToast] = useState<string | null>(null);
  const devToastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (devToastTimerRef.current) window.clearTimeout(devToastTimerRef.current);
    };
  }, []);

  const handleVersionTap = () => {
    if (settings.developerOptionsUnlocked) return;
    const next = versionTapCount + 1;
    setVersionTapCount(next);
    if (next >= 5) {
      setVersionTapCount(0);
      void updateSettings({ developerOptionsUnlocked: true });
      setDevToast('Developer options unlocked');
      if (devToastTimerRef.current) window.clearTimeout(devToastTimerRef.current);
      devToastTimerRef.current = window.setTimeout(() => setDevToast(null), 2600);
    }
  };

  const toggleSection = (key: AccordionKey) => {
    setOpenKey((prev) => (prev === key ? null : key));
  };

  // Location & prayer calculation local draft
  const [cityLabel, setCityLabel] = useState(settings.cityLabel);
  const [latInput, setLatInput] = useState(String(settings.lat));
  const [lngInput, setLngInput] = useState(String(settings.lng));
  const [calcMethod, setCalcMethod] = useState(settings.calcMethod);
  const [locStatus, setLocStatus] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);

  useEffect(() => {
    setCityLabel(settings.cityLabel);
    setLatInput(String(settings.lat));
    setLngInput(String(settings.lng));
    setCalcMethod(settings.calcMethod);
  }, [settings.cityLabel, settings.lat, settings.lng, settings.calcMethod]);

  // Gym tags draft
  const [newTag, setNewTag] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingValue, setEditingValue] = useState('');

  // Backup state
  const [tableCounts, setTableCounts] = useState<TableCounts | null>(null);
  const [backupStatus, setBackupStatus] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);
  const [pendingImport, setPendingImport] = useState<ParsedBackupSummary | null>(null);
  const [isBusyBackup, setIsBusyBackup] = useState(false);
  const [excludePhotos, setExcludePhotos] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Quran goal & audio cache
  const quranState =
    useLiveQuery(async () => (await db.quranState.get('default')) ?? DEFAULT_QURAN_STATE, []) ??
    DEFAULT_QURAN_STATE;
  const selectedReciterId = settings.quranReciterId ?? DEFAULT_RECITER_ID;
  const selectedReciter = getReciterById(selectedReciterId);
  const [audioUsage, setAudioUsage] = useState<AudioCacheUsage>(() =>
    getAudioCacheUsage(selectedReciterId),
  );
  const [subSavedCount, setSubSavedCount] = useState(() => getSubtitleCacheUsage().savedCount);
  const [updateChecking, setUpdateChecking] = useState(false);
  const [updateMsg, setUpdateMsg] = useState<{
    text: string;
    downloadUrl?: string;
    bullets?: string[];
    tone: 'neutral' | 'success' | 'warn';
  } | null>(null);
  const updateCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (openUpdateTrigger <= 0) return;
    setOpenKey('backup');
    if (initialUpdate) {
      setUpdateMsg({
        text: `Update v${initialUpdate.latestVersion} available → Download`,
        downloadUrl: initialUpdate.downloadUrl,
        bullets: parseReleaseNotesBullets(initialUpdate.releaseNotes),
        tone: 'success',
      });
    }
    const timer = window.setTimeout(() => {
      updateCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [openUpdateTrigger, initialUpdate]);

  useEffect(() => {
    setAudioUsage(getAudioCacheUsage(selectedReciterId));
  }, [selectedReciterId]);

  useEffect(() => {
    if (openKey === 'backup') {
      void getTableCounts().then(setTableCounts).catch(() => {});
    }
  }, [openKey, settings]);

  const hijriPreset = settings.hijriRegionPreset ?? 'local-india';
  const hijriOverrides = settings.hijriMonthOverrides ?? {};
  const hijriConfig: HijriCalendarConfig = {
    hijriRegionPreset: hijriPreset,
    hijriMonthOverrides: hijriOverrides,
    moonPromptState: settings.moonPromptState ?? {},
  };
  const currentHijriParts = getHijriParts(new Date(), hijriConfig);
  const liveHijriPreview = formatHijriDate(new Date(), hijriConfig) ?? '—';
  const anchorHijriYear =
    currentHijriParts && currentHijriParts.month >= 11
      ? currentHijriParts.year + 1
      : currentHijriParts?.year ?? null;
  const ramadanAnchorKey = anchorHijriYear ? formatHijriMonthKey(anchorHijriYear, 9) : '';
  const shawwalAnchorKey = anchorHijriYear ? formatHijriMonthKey(anchorHijriYear, 10) : '';
  const savedRamadanDate = ramadanAnchorKey ? hijriOverrides[ramadanAnchorKey] ?? '' : '';
  const savedShawwalDate = shawwalAnchorKey ? hijriOverrides[shawwalAnchorKey] ?? '' : '';
  const hijriPresetShort = hijriPreset === 'umm-al-qura' ? 'Umm al-Qura' : 'Kerala/India';

  const setMonthAnchor = async (monthKey: string, dateVal: string) => {
    if (!monthKey) return;
    const next = { ...hijriOverrides };
    if (dateVal) {
      next[monthKey] = dateVal;
    } else {
      delete next[monthKey];
    }
    await updateSettings({ hijriMonthOverrides: next });
  };

  const ramadanStatus = getRamadanWindowStatus(settings, new Date());
  const showRamadanUI = shouldShowRamadanUI(ramadanStatus);
  const notificationItems = [
    { key: 'notifPrayerEnd' as const, label: '10m before prayer ends', sub: 'Offline alert per Fard window' },
    { key: 'notifGoldenHour' as const, label: "Jumu'ah Golden Hour & Al-Kahf", sub: 'Deep-links to Sanctuary & Surah 18' },
    { key: 'notifFastingMilestones' as const, label: 'Fasting milestones (16/24/32h)', sub: 'Extended fast local alerts' },
    ...(showRamadanUI
      ? ([
          { key: 'notifSuhoorEnd' as const, label: 'Ramadan: Suhoor ending (15m)', sub: 'Active only during Ramadan' },
          { key: 'notifIftarGolden' as const, label: 'Ramadan: Iftar golden (15m)', sub: 'Active only during Ramadan' },
        ] as const)
      : []),
  ];

  const graceMins = settings.prayerGraceMinutes ?? 15;
  const activeThemeLabel =
    THEME_CHOICES.find((t) => t.id === settings.theme)?.label ?? 'AMOLED Dark';
  const currentDailyGoal = quranState.dailyAyahGoal ?? 20;

  const hiddenSet = new Set<HomeCardId>(settings.hiddenHomeCards ?? []);
  const cardOrder: HomeCardId[] = [];
  for (const id of settings.homeCardOrder ?? []) {
    if (DEFAULT_HOME_CARD_ORDER.includes(id) && !cardOrder.includes(id)) cardOrder.push(id);
  }
  for (const id of DEFAULT_HOME_CARD_ORDER) {
    if (!cardOrder.includes(id)) cardOrder.push(id);
  }

  const moveCard = async (index: number, delta: -1 | 1) => {
    const next = [...cardOrder];
    const swap = index + delta;
    if (swap < 0 || swap >= next.length) return;
    [next[index], next[swap]] = [next[swap], next[index]];
    await updateSettings({ homeCardOrder: next });
  };

  const toggleCardVisibility = async (id: HomeCardId) => {
    const next = hiddenSet.has(id)
      ? (settings.hiddenHomeCards ?? []).filter((x) => x !== id)
      : [...(settings.hiddenHomeCards ?? []), id];
    await updateSettings({ hiddenHomeCards: next });
  };

  const handleSaveLocation = async (e: FormEvent) => {
    e.preventDefault();
    const lat = Number.parseFloat(latInput);
    const lng = Number.parseFloat(lngInput);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      setLocStatus({ tone: 'error', message: 'Enter valid latitude (-90..90) and longitude (-180..180).' });
      return;
    }
    await updateSettings({
      cityLabel: cityLabel.trim() || 'Custom Coordinates',
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      calcMethod,
      madhab: 'shafi',
    });
    setLocStatus({ tone: 'success', message: 'Saved offline prayer location.' });
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setLocStatus({ tone: 'error', message: 'GPS unavailable on this device.' });
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setLatInput(String(lat));
        setLngInput(String(lng));
        setCityLabel('Current Location (GPS)');
        await updateSettings({ cityLabel: 'Current Location (GPS)', lat, lng, calcMethod, madhab: 'shafi' });
        setLocStatus({ tone: 'success', message: `Updated to ${lat}, ${lng}.` });
        setLocatingGps(false);
      },
      () => {
        setLocatingGps(false);
        setLocStatus({ tone: 'error', message: 'Location denied. Saved coordinates kept.' });
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  };

  const handleAddTag = async (e: FormEvent) => {
    e.preventDefault();
    const clean = newTag.trim();
    if (!clean) return;
    if (settings.customGymTags.some((t) => t.toLowerCase() === clean.toLowerCase())) return;
    await updateSettings({ customGymTags: [...settings.customGymTags, clean] });
    setNewTag('');
  };

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const summary = parseAndValidateBackup(await file.text());
      setPendingImport(summary);
      setBackupStatus(null);
    } catch (err) {
      setBackupStatus({ tone: 'error', message: err instanceof Error ? err.message : 'Invalid backup file.' });
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-2.5 px-4 py-4 pb-10">
      <div className="mb-1 flex items-center gap-2.5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Back"
          className="tap-press flex h-10 w-10 items-center justify-center rounded-2xl"
          style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--hairline, var(--border))' }}
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-xl font-bold tracking-tight">Settings</h1>
          <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
            Tap a category to expand · Saved offline
          </p>
        </div>
      </div>

      {/* 1. Appearance & Theme */}
      <AccordionRow
        icon={<Palette className="h-4 w-4" />}
        title="Appearance & Theme"
        summary={activeThemeLabel}
        open={openKey === 'appearance'}
        onToggle={() => toggleSection('appearance')}
      >
        <div className="space-y-2">
          {THEME_CHOICES.map((c) => {
            const active = settings.theme === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => void updateSettings({ theme: c.id })}
                className="tap-press flex min-h-[46px] w-full items-center justify-between rounded-xl px-3"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--elevated)',
                  border: `1px solid ${active ? 'var(--accent)' : 'transparent'}`,
                }}
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex -space-x-1">
                    {c.swatches.map((hex) => (
                      <span
                        key={hex}
                        className="h-4 w-4 rounded-full border border-white/25"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <span className="text-xs font-semibold">{c.label}</span>
                </div>
                {active && <Check className="h-4 w-4" style={{ color: 'var(--accent)' }} />}
              </button>
            );
          })}
          <p className="pt-2 text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
            Default Quran Reader Theme
          </p>
          <div className="grid grid-cols-4 gap-1.5">
            {(['amoled', 'light', 'sepia', 'midnight-gold'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => void updateSettings({ quranTheme: t })}
                className="min-h-[34px] rounded-lg text-[10px] font-bold"
                style={{
                  backgroundColor: settings.quranTheme === t ? 'var(--accent)' : 'var(--elevated)',
                  color: settings.quranTheme === t ? 'var(--bg)' : 'var(--muted)',
                }}
              >
                {t === 'amoled' ? 'AMOLED' : t === 'light' ? 'Paper' : t === 'sepia' ? 'Sepia' : 'Gold'}
              </button>
            ))}
          </div>
        </div>
      </AccordionRow>

      {/* 2. Prayer, Grace Window & Hijri Moon Sighting */}
      <AccordionRow
        icon={<MapPin className="h-4 w-4" />}
        title="Prayer & Hijri Settings"
        summary={`${(settings.namazMode ?? 'detailed') === 'simple' ? 'Simple' : (settings.namazMode ?? 'detailed') === 'focus' ? 'Focus' : 'Detailed'} · ${graceMins}m grace · ${hijriPreset === 'umm-al-qura' ? 'Saudi' : 'Kerala/India'}`}
        open={openKey === 'prayer'}
        onToggle={() => toggleSection('prayer')}
      >
        <div className="space-y-3.5">
          {/* Minimalist Collapsed Sub-Row: Hijri & Moon Sighting */}
          <div
            className="overflow-hidden rounded-xl"
            style={{ backgroundColor: 'var(--elevated)' }}
          >
            <button
              type="button"
              aria-expanded={hijriExpanded}
              onClick={() => setHijriExpanded((v) => !v)}
              className="tap-press flex min-h-[48px] w-full items-center justify-between gap-2 px-3 py-2 text-left"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold leading-tight">Hijri &amp; Moon Sighting</p>
                <p className="mt-0.5 truncate text-[10px]" style={{ color: 'var(--accent)' }}>
                  {hijriPresetShort} · {liveHijriPreview}
                </p>
              </div>
              <ChevronDown
                className="h-4 w-4 shrink-0 transition-transform duration-200"
                style={{
                  color: 'var(--muted)',
                  transform: hijriExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                }}
              />
            </button>

            {hijriExpanded && (
              <div
                className="space-y-3 border-t px-3 py-3"
                style={{ borderColor: 'var(--hairline, var(--border))' }}
              >
                <div>
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                    Locality Baseline
                  </p>
                  <div className="grid grid-cols-2 gap-1 rounded-xl p-1" style={{ backgroundColor: 'var(--surface)' }}>
                    {([
                      { id: 'local-india' as const, label: 'Local (Kerala/India)' },
                      { id: 'umm-al-qura' as const, label: 'Umm al-Qura' },
                    ]).map((opt) => {
                      const active = hijriPreset === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => void updateSettings({ hijriRegionPreset: opt.id })}
                          className="tap-press min-h-[34px] rounded-lg px-2 text-[10px] font-bold"
                          style={{
                            backgroundColor: active ? 'var(--accent)' : 'transparent',
                            color: active ? 'var(--bg)' : 'var(--muted)',
                          }}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {anchorHijriYear && (
                  <div className="space-y-2.5">
                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label
                          htmlFor="ramadan-anchor-date"
                          className="text-[10px] font-bold uppercase tracking-wide"
                          style={{ color: 'var(--muted)' }}
                        >
                          1 Ramadan Start ({anchorHijriYear})
                        </label>
                        {savedRamadanDate && (
                          <button
                            type="button"
                            onClick={() => void setMonthAnchor(ramadanAnchorKey, '')}
                            className="text-[10px] font-semibold"
                            style={{ color: 'var(--accent)' }}
                          >
                            Reset to Auto
                          </button>
                        )}
                      </div>
                      <input
                        id="ramadan-anchor-date"
                        type="date"
                        value={savedRamadanDate}
                        onChange={(e) => void setMonthAnchor(ramadanAnchorKey, e.target.value)}
                        className="min-h-[38px] w-full rounded-xl px-3 text-xs tabular-nums outline-none"
                        style={{ backgroundColor: 'var(--surface)', color: 'var(--text)' }}
                      />
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label
                          htmlFor="shawwal-anchor-date"
                          className="text-[10px] font-bold uppercase tracking-wide"
                          style={{ color: 'var(--muted)' }}
                        >
                          1 Shawwal / Eid al-Fitr ({anchorHijriYear})
                        </label>
                        {savedShawwalDate && (
                          <button
                            type="button"
                            onClick={() => void setMonthAnchor(shawwalAnchorKey, '')}
                            className="text-[10px] font-semibold"
                            style={{ color: 'var(--accent)' }}
                          >
                            Reset to Auto
                          </button>
                        )}
                      </div>
                      <input
                        id="shawwal-anchor-date"
                        type="date"
                        value={savedShawwalDate}
                        onChange={(e) => void setMonthAnchor(shawwalAnchorKey, e.target.value)}
                        className="min-h-[38px] w-full rounded-xl px-3 text-xs tabular-nums outline-none"
                        style={{ backgroundColor: 'var(--surface)', color: 'var(--text)' }}
                      />
                    </div>
                  </div>
                )}

                <p className="text-[10px] leading-relaxed" style={{ color: 'var(--muted)' }}>
                  Remaining months (Dhul-Hijjah, Arafah, Ashura, White Days) adjust automatically for Kerala/India.
                </p>
              </div>
            )}
          </div>

          {/* On-Time / Delayed Badges & Grace Window */}
          <div className="space-y-2 border-t pt-3" style={{ borderColor: 'var(--hairline, var(--border))' }}>
            {/* Namaz Logging Mode 3-option segmented control */}
            <div className="pb-1">
              <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                Namaz Logging Mode
              </p>
              <div
                role="tablist"
                aria-label="Namaz Logging Mode"
                className="grid grid-cols-3 gap-1 rounded-xl p-1"
                style={{ backgroundColor: 'var(--elevated)' }}
              >
                {([
                  { id: 'simple' as const, label: 'Simple' },
                  { id: 'detailed' as const, label: 'Detailed' },
                  { id: 'focus' as const, label: 'Focus' },
                ]).map((opt) => {
                  const active = (settings.namazMode ?? 'detailed') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => void updateSettings({ namazMode: opt.id })}
                      className="tap-press min-h-[34px] rounded-lg text-[11px] font-bold transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--accent)' : 'transparent',
                        color: active ? 'var(--bg)' : 'var(--muted)',
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1 text-[10px]" style={{ color: 'var(--muted)' }}>
                {(settings.namazMode ?? 'detailed') === 'simple'
                  ? '1-tap Prayed toggle only · Qaza Bank hidden.'
                  : (settings.namazMode ?? 'detailed') === 'focus'
                    ? "Full layout with Jama'ah, Sunnah, Khushu & Qaza Bank."
                    : 'On Time, Delayed, Missed & Qaza Bank.'}
              </p>
            </div>

            <SwitchRow
              label="Show On-Time / Delayed Badges"
              sub="Live status pills next to all 5 prayers"
              checked={settings.showPrayerTimingBadges !== false}
              onToggle={() =>
                void updateSettings({ showPrayerTimingBadges: settings.showPrayerTimingBadges === false })
              }
            />
            <p className="text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
              Global Grace Window
            </p>
            <div className="grid grid-cols-4 gap-1.5">
              {[10, 15, 20, 30].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => void updateSettings({ prayerGraceMinutes: m })}
                  className="min-h-[34px] rounded-lg text-[11px] font-bold tabular-nums"
                  style={{
                    backgroundColor: graceMins === m ? 'var(--accent)' : 'var(--elevated)',
                    color: graceMins === m ? 'var(--bg)' : 'var(--muted)',
                  }}
                >
                  {m}m
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setCustomGraceOpen((v) => !v)}
              className="text-[11px] font-semibold"
              style={{ color: 'var(--accent)' }}
            >
              {customGraceOpen ? 'Hide per-prayer grace ▲' : 'Customize per prayer ▼'}
            </button>
            {customGraceOpen && (
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                {FARD_PRAYERS.map((p) => (
                  <label
                    key={p}
                    className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[11px]"
                    style={{ backgroundColor: 'var(--elevated)' }}
                  >
                    <span>{FARD_PRAYER_LABELS[p]}</span>
                    <input
                      type="number"
                      min={0}
                      max={120}
                      value={settings.perPrayerGraceMinutes?.[p] ?? graceMins}
                      onChange={(e) => {
                        const val = Math.max(0, Math.min(120, Number(e.target.value) || 0));
                        void updateSettings({
                          perPrayerGraceMinutes: {
                            ...(settings.perPrayerGraceMinutes ?? {}),
                            [p]: val,
                          },
                        });
                      }}
                      className="w-12 rounded px-1 py-0.5 text-center text-[11px] font-bold tabular-nums outline-none"
                      style={{ backgroundColor: 'var(--surface)', color: 'var(--text)' }}
                    />
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Location & Calculation */}
          <form onSubmit={(e) => void handleSaveLocation(e)} className="space-y-2 border-t pt-3" style={{ borderColor: 'var(--hairline, var(--border))' }}>
            <input
              type="text"
              value={cityLabel}
              onChange={(e) => setCityLabel(e.target.value)}
              placeholder="Location label"
              className="min-h-[40px] w-full rounded-xl px-3 text-xs outline-none"
              style={{ backgroundColor: 'var(--elevated)', color: 'var(--text)' }}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                step="any"
                value={latInput}
                onChange={(e) => setLatInput(e.target.value)}
                placeholder="Latitude"
                className="min-h-[40px] rounded-xl px-3 text-xs tabular-nums outline-none"
                style={{ backgroundColor: 'var(--elevated)', color: 'var(--text)' }}
              />
              <input
                type="number"
                step="any"
                value={lngInput}
                onChange={(e) => setLngInput(e.target.value)}
                placeholder="Longitude"
                className="min-h-[40px] rounded-xl px-3 text-xs tabular-nums outline-none"
                style={{ backgroundColor: 'var(--elevated)', color: 'var(--text)' }}
              />
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={locatingGps}
                onClick={handleUseGps}
                className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-lg text-[10px] font-semibold"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                <Navigation className="h-3 w-3" />
                <span>{locatingGps ? 'Locating…' : 'Use GPS'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCityLabel(DEFAULT_SETTINGS.cityLabel);
                  setLatInput(String(DEFAULT_SETTINGS.lat));
                  setLngInput(String(DEFAULT_SETTINGS.lng));
                  setCalcMethod(DEFAULT_SETTINGS.calcMethod);
                  void updateSettings({
                    cityLabel: DEFAULT_SETTINGS.cityLabel,
                    lat: DEFAULT_SETTINGS.lat,
                    lng: DEFAULT_SETTINGS.lng,
                    calcMethod: DEFAULT_SETTINGS.calcMethod,
                    madhab: 'shafi',
                  });
                  setLocStatus({ tone: 'success', message: 'Reset to Thachanattukara (678583).' });
                }}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-[10px] font-semibold"
                style={{ backgroundColor: 'var(--elevated)', color: 'var(--muted)' }}
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset 678583</span>
              </button>
            </div>
            <select
              value={calcMethod}
              onChange={(e) => {
                setCalcMethod(e.target.value);
                void updateSettings({ calcMethod: e.target.value });
              }}
              className="min-h-[40px] w-full rounded-xl px-3 text-xs outline-none"
              style={{ backgroundColor: 'var(--elevated)', color: 'var(--text)' }}
            >
              {CALC_METHOD_OPTIONS.map((m) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </select>
            <button
              type="submit"
              className="min-h-[40px] w-full rounded-xl text-xs font-bold"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
            >
              Save Location
            </button>
            {locStatus && <InlineBanner tone={locStatus.tone} message={locStatus.message} />}
          </form>
        </div>
      </AccordionRow>

      {/* 3. Offline Local Notifications */}
      <AccordionRow
        icon={<Bell className="h-4 w-4" />}
        title="Offline Notifications"
        summary={`${notificationItems.filter((item) => Boolean(settings[item.key])).length} active`}
        open={openKey === 'notifications'}
        onToggle={() => toggleSection('notifications')}
      >
        <div className="space-y-2">
          {notificationItems.map((item) => (
            <SwitchRow
              key={item.key}
              label={item.label}
              sub={item.sub}
              checked={Boolean(settings[item.key])}
              onToggle={async () => {
                const next = !settings[item.key];
                if (next) await ensureNotificationPermission();
                await updateSettings({ [item.key]: next });
              }}
            />
          ))}
        </div>
      </AccordionRow>

      {/* 5. Home Layout, Startup & Morning/Evening/Goal Toggles */}
      <AccordionRow
        icon={<LayoutGrid className="h-4 w-4" />}
        title="Home & Goal Settings"
        summary={`Start: ${(settings.defaultStartupSpace ?? 'last').toUpperCase()}`}
        open={openKey === 'home'}
        onToggle={() => toggleSection('home')}
      >
        <div className="space-y-3">
          {/* Sleek 3-pill Startup Mode */}
          <div className="grid grid-cols-3 gap-1.5 rounded-xl p-1" style={{ backgroundColor: 'var(--elevated)' }}>
            {(['last', 'deen', 'dunya'] as const).map((opt) => {
              const active = (settings.defaultStartupSpace ?? 'last') === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => void updateSettings({ defaultStartupSpace: opt })}
                  className="min-h-[34px] rounded-lg text-xs font-bold capitalize"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'transparent',
                    color: active ? 'var(--bg)' : 'var(--muted)',
                  }}
                >
                  {opt === 'last' ? 'Last Used' : opt}
                </button>
              );
            })}
          </div>

          <SwitchRow
            label="Morning Progress"
            sub="Show Morning Adhkar bar on Home"
            checked={settings.showMorningProgress !== false}
            onToggle={() =>
              void updateSettings({ showMorningProgress: settings.showMorningProgress === false })
            }
          />
          <SwitchRow
            label="Evening Progress"
            sub="Show Evening Adhkar bar on Home"
            checked={settings.showEveningProgress !== false}
            onToggle={() =>
              void updateSettings({ showEveningProgress: settings.showEveningProgress === false })
            }
          />
          <SwitchRow
            label="Daily / 20-Day Reader Goal"
            sub="Show daily Quran target bar"
            checked={settings.showDailyReadingGoal !== false}
            onToggle={() =>
              void updateSettings({ showDailyReadingGoal: settings.showDailyReadingGoal === false })
            }
          />
          {settings.showDailyReadingGoal !== false && (
            <div className="flex flex-wrap items-center gap-1">
              {[10, 20, 30, 50, 312].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={async () => {
                    const row = await ensureQuranStateRow();
                    await db.quranState.put({ ...row, dailyAyahGoal: g });
                  }}
                  className="rounded-lg px-2 py-1 text-[10px] font-bold"
                  style={{
                    backgroundColor: currentDailyGoal === g ? 'var(--accent)' : 'var(--elevated)',
                    color: currentDailyGoal === g ? 'var(--bg)' : 'var(--muted)',
                  }}
                >
                  {g === 312 ? '20-Day' : `${g}/d`}
                </button>
              ))}
            </div>
          )}

          {/* Collapsed sub-accordion: Customize Home Cards */}
          <div className="border-t pt-2.5" style={{ borderColor: 'var(--hairline, var(--border))' }}>
            <button
              type="button"
              onClick={() => setHomeCardsOpen((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-semibold"
              style={{ color: 'var(--accent)' }}
            >
              <span>Customize Home Cards</span>
              <ChevronDown
                className="h-4 w-4 transition-transform"
                style={{ transform: homeCardsOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}
              />
            </button>
            {homeCardsOpen && (
              <ul className="mt-2 space-y-1.5">
                {cardOrder.map((id, idx) => {
                  const visible = !hiddenSet.has(id);
                  return (
                    <li
                      key={id}
                      className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5"
                      style={{ backgroundColor: 'var(--elevated)' }}
                    >
                      <button
                        type="button"
                        onClick={() => void toggleCardVisibility(id)}
                        className="flex flex-1 items-center gap-2 text-left text-xs"
                      >
                        <span
                          className="flex h-4 w-4 items-center justify-center rounded"
                          style={{
                            backgroundColor: visible ? 'var(--accent)' : 'var(--border)',
                            color: 'var(--bg)',
                          }}
                        >
                          {visible && <Check className="h-3 w-3" strokeWidth={3} />}
                        </span>
                        <span style={{ opacity: visible ? 1 : 0.5 }}>{HOME_CARD_LABELS[id]}</span>
                      </button>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => void moveCard(idx, -1)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg disabled:opacity-30"
                          style={{ backgroundColor: 'var(--surface)', color: 'var(--muted)' }}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === cardOrder.length - 1}
                          onClick={() => void moveCard(idx, 1)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg disabled:opacity-30"
                          style={{ backgroundColor: 'var(--surface)', color: 'var(--muted)' }}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </AccordionRow>

      {/* 6. Custom Gym Split Tags */}
      <AccordionRow
        icon={<Dumbbell className="h-4 w-4" />}
        title="Gym Split Tags"
        summary={`${settings.customGymTags.length} tags`}
        open={openKey === 'gym'}
        onToggle={() => toggleSection('gym')}
      >
        <div className="space-y-2.5">
          <form onSubmit={(e) => void handleAddTag(e)} className="flex gap-1.5">
            <input
              type="text"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              placeholder="Add split tag (e.g. Abs)"
              className="min-h-[40px] flex-1 rounded-xl px-3 text-xs outline-none"
              style={{ backgroundColor: 'var(--elevated)', color: 'var(--text)' }}
            />
            <button
              type="submit"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
            >
              <Plus className="h-4 w-4" />
            </button>
          </form>
          <ul className="space-y-1.5">
            {settings.customGymTags.map((tag, i) => (
              <li
                key={`${tag}-${i}`}
                className="flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-xs"
                style={{ backgroundColor: 'var(--elevated)' }}
              >
                {editingIndex === i ? (
                  <>
                    <input
                      value={editingValue}
                      onChange={(e) => setEditingValue(e.target.value)}
                      className="flex-1 rounded px-2 py-1 text-xs outline-none"
                      style={{ backgroundColor: 'var(--surface)', color: 'var(--text)' }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const clean = editingValue.trim();
                        if (clean) {
                          void updateSettings({
                            customGymTags: settings.customGymTags.map((t, idx) => (idx === i ? clean : t)),
                          });
                        }
                        setEditingIndex(null);
                      }}
                      className="rounded px-2 py-1 text-[10px] font-bold"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
                    >
                      Save
                    </button>
                  </>
                ) : (
                  <>
                    <span className="truncate font-medium">{tag}</span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingIndex(i);
                          setEditingValue(tag);
                        }}
                        className="p-1.5"
                        style={{ color: 'var(--muted)' }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void updateSettings({
                            customGymTags: settings.customGymTags.filter((_, idx) => idx !== i),
                          })
                        }
                        className="p-1.5"
                        style={{ color: 'var(--danger)' }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => void updateSettings({ customGymTags: [...DEFAULT_GYM_TAGS] })}
            className="inline-flex items-center gap-1 text-[11px] font-semibold"
            style={{ color: 'var(--muted)' }}
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset Default Tags</span>
          </button>
        </div>
      </AccordionRow>

      {/* 7. Privacy & Biometric */}
      <AccordionRow
        icon={<Fingerprint className="h-4 w-4" />}
        title="Privacy & Vault"
        summary={settings.biometricVaultEnabled ? 'Biometric + PIN' : 'PIN Only'}
        open={openKey === 'privacy'}
        onToggle={() => toggleSection('privacy')}
      >
        <SwitchRow
          label="Biometric Unlock (Fallback to PIN)"
          sub="PIN vault is active now; native fingerprint prompt coming soon"
          checked={Boolean(settings.biometricVaultEnabled)}
          onToggle={() =>
            void updateSettings({ biometricVaultEnabled: !settings.biometricVaultEnabled })
          }
        />
      </AccordionRow>

      {/* 8. Backup & Restore */}
      <AccordionRow
        icon={<Database className="h-4 w-4" />}
        title="Backup & Restore"
        summary={
          settings.lastBackupAt
            ? `Last: ${new Date(settings.lastBackupAt).toLocaleDateString()}`
            : '24 Dexie tables'
        }
        open={openKey === 'backup'}
        onToggle={() => toggleSection('backup')}
      >
        <div className="space-y-2.5">
          {tableCounts && (
            <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
              {tableCounts.total} total records across 24 tables (incl. Clean Cut: {tableCounts.cleanEatingLogs}, Ramadan: {tableCounts.ramadanLogs}, Khatam: {tableCounts.khatamState}).
            </p>
          )}
          <label className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs" style={{ backgroundColor: 'var(--elevated)' }}>
            <input
              type="checkbox"
              checked={excludePhotos}
              onChange={(e) => setExcludePhotos(e.target.checked)}
              className="h-4 w-4 accent-emerald-500"
            />
            <span>Exclude progress photos</span>
          </label>
          <input ref={fileInputRef} type="file" accept=".json,application/json" onChange={(e) => void handleFileSelected(e)} className="hidden" />
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              disabled={isBusyBackup}
              onClick={async () => {
                setIsBusyBackup(true);
                try {
                  const res = await downloadBackupJson({ excludePhotos });
                  setBackupStatus({ tone: 'success', message: `Exported ${res.recordCount} records.` });
                } catch (err) {
                  setBackupStatus({ tone: 'error', message: err instanceof Error ? err.message : 'Export failed.' });
                } finally {
                  setIsBusyBackup(false);
                }
              }}
              className="flex min-h-[40px] items-center justify-center gap-1 rounded-xl text-[11px] font-bold"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export</span>
            </button>
            <button
              type="button"
              disabled={isBusyBackup}
              onClick={async () => {
                setIsBusyBackup(true);
                try {
                  const res = await shareBackupJson({ excludePhotos });
                  setBackupStatus({ tone: 'success', message: `Shared ${res.recordCount} records.` });
                } catch (err) {
                  setBackupStatus({ tone: 'error', message: err instanceof Error ? err.message : 'Share failed.' });
                } finally {
                  setIsBusyBackup(false);
                }
              }}
              className="flex min-h-[40px] items-center justify-center gap-1 rounded-xl text-[11px] font-bold"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Share</span>
            </button>
            <button
              type="button"
              disabled={isBusyBackup}
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[40px] items-center justify-center gap-1 rounded-xl text-[11px] font-bold"
              style={{ backgroundColor: 'var(--elevated)', color: 'var(--text)' }}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Import</span>
            </button>
          </div>
          {pendingImport && (
            <div className="flex items-center justify-between gap-2 rounded-xl p-2.5 text-xs" style={{ backgroundColor: 'var(--elevated)' }}>
              <span>Restore {pendingImport.recordCount} records?</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    const count = await restoreBackupPayload(pendingImport.payload);
                    setPendingImport(null);
                    setBackupStatus({ tone: 'success', message: `Restored ${count} records.` });
                    void getTableCounts().then(setTableCounts);
                  }}
                  className="rounded-lg px-2.5 py-1 text-[10px] font-bold"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
                >
                  Yes
                </button>
                <button
                  type="button"
                  onClick={() => setPendingImport(null)}
                  className="rounded-lg px-2 py-1 text-[10px]"
                  style={{ color: 'var(--muted)' }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
          {backupStatus && <InlineBanner tone={backupStatus.tone} message={backupStatus.message} />}

          {/* Compact 1-line Manual Update Check */}
          <div
            ref={updateCardRef}
            className="border-t pt-2.5"
            style={{ borderColor: 'var(--hairline, var(--border))' }}
          >
            <button
              type="button"
              disabled={updateChecking}
              onClick={async () => {
                setUpdateChecking(true);
                setUpdateMsg({ text: 'Checking…', tone: 'neutral' });
                const res = await checkForAppUpdate(true);
                setUpdateChecking(false);
                if (res.status === 'update-available') {
                  setUpdateMsg({
                    text: `Update v${res.latestVersion} available → Download`,
                    downloadUrl: res.downloadUrl,
                    bullets: parseReleaseNotesBullets(res.releaseNotes),
                    tone: 'success',
                  });
                } else if (res.status === 'up-to-date') {
                  setUpdateMsg({
                    text: "You're on the latest version",
                    tone: 'neutral',
                  });
                } else {
                  setUpdateMsg({
                    text: 'Connect to internet to check',
                    tone: 'warn',
                  });
                }
              }}
              className="tap-press flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xl px-3 text-xs font-semibold disabled:opacity-60"
              style={{ backgroundColor: 'var(--elevated)', color: 'var(--text)' }}
            >
              <span>Check for Updates</span>
              <span className="text-[10px] font-medium tabular-nums" style={{ color: 'var(--muted)' }}>
                v{CURRENT_APP_VERSION}
              </span>
            </button>
            {updateMsg && (
              updateMsg.downloadUrl ? (
                <div className="mt-1.5 space-y-1.5">
                  {updateMsg.bullets && updateMsg.bullets.length > 0 && (
                    <div
                      className="rounded-xl px-3 py-2 text-[11px]"
                      style={{
                        backgroundColor: 'var(--elevated)',
                        border: '1px solid var(--hairline, var(--border))',
                      }}
                    >
                      <p className="mb-1 text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--accent)' }}>
                        What&apos;s New
                      </p>
                      <ul className="space-y-0.5 pl-3.5 list-disc" style={{ color: 'var(--text)' }}>
                        {updateMsg.bullets.map((line, i) => (
                          <li key={i} className="leading-snug">{line}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => openUpdateDownload(updateMsg.downloadUrl!)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-bold"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{updateMsg.text}</span>
                  </button>
                </div>
              ) : (
                <p
                  className="mt-1.5 text-center text-[11px] font-medium"
                  style={{
                    color:
                      updateMsg.tone === 'warn'
                        ? 'var(--warn)'
                        : 'var(--muted)',
                  }}
                >
                  {updateMsg.text}
                </p>
              )
            )}
          </div>
        </div>
      </AccordionRow>

      {/* 9. Offline Downloads (Audio + Subtitles) */}
      <AccordionRow
        icon={<Volume2 className="h-4 w-4" />}
        title="Offline Downloads"
        summary={`${selectedReciter.shortName} · ${formatBytes(audioUsage.totalBytes)} · ${subSavedCount}/114 text`}
        open={openKey === 'audio'}
        onToggle={() => toggleSection('audio')}
      >
        <OfflineDownloadsPanel
          reciterId={selectedReciterId}
          onReciterChange={(next) => void updateSettings({ quranReciterId: next })}
          onChanged={() => {
            setAudioUsage(getAudioCacheUsage(selectedReciterId));
            setSubSavedCount(getSubtitleCacheUsage().savedCount);
          }}
        />
      </AccordionRow>

      {/* 10. Share DeenGym */}
      <AccordionRow
        icon={<Share2 className="h-4 w-4" />}
        title="Share DeenGym"
        summary="Android APK & Web App (iOS / Android)"
        open={openKey === 'share'}
        onToggle={() => toggleSection('share')}
      >
        <ShareDeenGymPanel
          onCopied={(msg) => {
            setDevToast(msg);
            if (devToastTimerRef.current) window.clearTimeout(devToastTimerRef.current);
            devToastTimerRef.current = window.setTimeout(() => setDevToast(null), 2200);
          }}
        />
      </AccordionRow>

      {/* Hidden Developer Options (unlocked by tapping version footer 5 times) */}
      {settings.developerOptionsUnlocked && (
        <AccordionRow
          icon={<Wrench className="h-4 w-4" />}
          title="Developer Options"
          summary="Preview modes & testing tools"
          open={openKey === 'developer'}
          onToggle={() => toggleSection('developer')}
        >
          <div className="space-y-3.5">
            {/* Ramadan Debug / Preview */}
            <div className="space-y-2">
              <SwitchRow
                label="Ramadan Mode Override"
                sub="Automatic by default (debugging only)"
                checked={settings.ramadanModeEnabled !== false}
                onToggle={() =>
                  void updateSettings({ ramadanModeEnabled: settings.ramadanModeEnabled === false })
                }
              />
              <p className="text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                Preview Ramadan Day
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                {([
                  { id: null, label: 'Auto' },
                  { id: 1, label: 'Day 1' },
                  { id: 15, label: 'Day 15' },
                  { id: 27, label: 'Day 27' },
                ] as const).map((o) => (
                  <button
                    key={String(o.id)}
                    type="button"
                    onClick={() => void updateSettings({ ramadanPreviewDay: o.id })}
                    className="min-h-[32px] rounded-lg text-[10px] font-bold"
                    style={{
                      backgroundColor: (settings.ramadanPreviewDay ?? null) === o.id ? 'var(--accent)' : 'var(--elevated)',
                      color: (settings.ramadanPreviewDay ?? null) === o.id ? 'var(--bg)' : 'var(--muted)',
                    }}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Jumu'ah Debug / Preview */}
            <div className="space-y-2 border-t pt-3" style={{ borderColor: 'var(--hairline, var(--border))' }}>
              <SwitchRow
                label="Jumu'ah Mode Override"
                sub="Automatic Thu–Fri Maghrib (debugging only)"
                checked={settings.jumuahModeEnabled !== false}
                onToggle={() =>
                  void updateSettings({ jumuahModeEnabled: settings.jumuahModeEnabled === false })
                }
              />
              <p className="text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                Preview Jumu&apos;ah Phase
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                {([
                  { id: null, label: 'Auto' },
                  { id: 'eve', label: 'Eve' },
                  { id: 'morning', label: 'Morning' },
                  { id: 'golden', label: 'Golden Hr' },
                ] as const).map((o) => (
                  <button
                    key={String(o.id)}
                    type="button"
                    onClick={() => void updateSettings({ jumuahPreviewMode: o.id })}
                    className="min-h-[32px] rounded-lg text-[10px] font-bold"
                    style={{
                      backgroundColor: (settings.jumuahPreviewMode ?? null) === o.id ? '#D4AF37' : 'var(--elevated)',
                      color: (settings.jumuahPreviewMode ?? null) === o.id ? '#0B1215' : 'var(--muted)',
                    }}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Test Moon-Sighting Prompts (100% sandboxed — never writes real overrides) */}
            <div className="space-y-2 border-t pt-3" style={{ borderColor: 'var(--hairline, var(--border))' }}>
              <p className="text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                Test Moon-Sighting Prompts (Sandboxed)
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {([
                  { id: 'shaban29' as const, label: "Sha'ban · Eve 1", bg: 'var(--accent-soft)', color: 'var(--accent)' },
                  { id: 'shaban29_e2' as const, label: "Sha'ban · Eve 2", bg: 'var(--accent-soft)', color: 'var(--accent)' },
                  { id: 'ramadan29' as const, label: 'Eid · Eve 1', bg: 'rgba(212,175,55,0.18)', color: '#D4AF37' },
                  { id: 'ramadan29_e2' as const, label: 'Eid · Eve 2', bg: 'rgba(212,175,55,0.18)', color: '#D4AF37' },
                ]).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      void updateSettings({ ramadanPromptTest: item.id });
                      setDevToast(`${item.label} prompt enabled on Home (test only)`);
                      if (devToastTimerRef.current) window.clearTimeout(devToastTimerRef.current);
                      devToastTimerRef.current = window.setTimeout(() => setDevToast(null), 2600);
                    }}
                    className="tap-press min-h-[36px] rounded-xl px-2 text-[11px] font-bold"
                    style={{ backgroundColor: item.bg, color: item.color }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setOpenKey(null);
                  void updateSettings({
                    developerOptionsUnlocked: false,
                    ramadanPreviewDay: null,
                    jumuahPreviewMode: null,
                    ramadanPromptTest: false,
                    ramadanModeEnabled: true,
                    jumuahModeEnabled: true,
                  });
                }}
                className="tap-press min-h-[38px] w-full rounded-xl text-xs font-semibold"
                style={{ backgroundColor: 'var(--elevated)', color: 'var(--danger)' }}
              >
                Hide Developer Options
              </button>
            </div>
          </div>
        </AccordionRow>
      )}

      {devToast && (
        <p
          role="status"
          className="rounded-xl px-3 py-2 text-center text-xs font-semibold"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
        >
          {devToast}
        </p>
      )}

      <button
        type="button"
        onClick={handleVersionTap}
        className="w-full pt-2 pb-1 text-center text-[10px]"
        style={{ color: 'var(--muted)' }}
      >
        DeenGym · v{CURRENT_APP_VERSION} · 100% Offline-First · DeenAndDisciplineDB
      </button>
    </div>
  );
}

function AccordionRow({
  icon,
  title,
  summary,
  open,
  onToggle,
  children,
}: {
  icon: ReactNode;
  title: string;
  summary: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <section
      className="soft-card overflow-hidden transition-colors"
      style={{
        borderColor: open ? 'var(--accent)' : 'var(--hairline, var(--border))',
      }}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="tap-press flex min-h-[54px] w-full items-center justify-between gap-2.5 px-4 py-3 text-left"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            {icon}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-tight">{title}</p>
            <p className="truncate text-[10px]" style={{ color: 'var(--muted)' }}>
              {summary}
            </p>
          </div>
        </div>
        <ChevronDown
          className="h-4 w-4 shrink-0 transition-transform duration-200"
          style={{
            color: 'var(--muted)',
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
          }}
        />
      </button>
      {open && (
        <div
          className="border-t px-4 py-3.5"
          style={{ borderColor: 'var(--hairline, var(--border))' }}
        >
          {children}
        </div>
      )}
    </section>
  );
}

function SwitchRow({
  label,
  sub,
  checked,
  onToggle,
}: {
  label: string;
  sub: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div
      className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5"
      style={{ backgroundColor: 'var(--elevated)' }}
    >
      <div className="min-w-0">
        <p className="text-xs font-semibold leading-tight">{label}</p>
        <p className="mt-0.5 text-[10px]" style={{ color: 'var(--muted)' }}>
          {sub}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className="relative h-6 w-11 shrink-0 rounded-full p-0.5 transition-colors"
        style={{ backgroundColor: checked ? 'var(--accent)' : 'var(--border)' }}
      >
        <span
          className="block h-5 w-5 rounded-full bg-white shadow transition-transform"
          style={{ transform: checked ? 'translateX(20px)' : 'translateX(0px)' }}
        />
      </button>
    </div>
  );
}

function ShareDeenGymPanel({ onCopied }: { onCopied: (msg: string) => void }) {
  const handleCopy = async (url: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const ta = document.createElement('textarea');
        ta.value = url;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      onCopied('Link copied');
    } catch {
      onCopied('Could not copy link');
    }
  };

  const handleShare = async (title: string, text: string, url: string) => {
    if (Capacitor.isNativePlatform()) {
      try {
        await Share.share({ title, text, url, dialogTitle: title });
        return;
      } catch {
        // Fall through to clipboard copy if user cancels/unavailable
      }
    }
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch {
        // Cancelled or unsupported -> fall back to copy
      }
    }
    await handleCopy(url);
  };

  return (
    <div className="space-y-3">
      {/* Android */}
      <div className="space-y-1.5">
        <p className="text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
          Android
        </p>

        <div
          className="flex items-center justify-between gap-2 rounded-xl px-3 py-2.5"
          style={{ backgroundColor: 'var(--elevated)' }}
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold leading-tight">APK (Direct Install)</p>
            <p className="mt-0.5 truncate text-[10px]" style={{ color: 'var(--muted)' }}>
              Latest signed GitHub Release
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleCopy(ANDROID_APK_URL)}
              aria-label="Copy Android APK link"
              className="tap-press flex h-8 w-8 items-center justify-center rounded-lg"
              style={{ backgroundColor: 'var(--surface)', color: 'var(--muted)' }}
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                void handleShare(
                  'DeenGym for Android',
                  'Install DeenGym on Android (latest signed APK):',
                  ANDROID_APK_URL,
                )
              }
              aria-label="Share Android APK link"
              className="tap-press inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Share</span>
            </button>
          </div>
        </div>

        <div
          className="flex items-center justify-between gap-2 rounded-xl px-3 py-2.5"
          style={{ backgroundColor: 'var(--elevated)' }}
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold leading-tight">Web App (PWA)</p>
            <p className="mt-0.5 truncate text-[10px]" style={{ color: 'var(--muted)' }}>
              Open in Chrome → Install App
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleCopy(LIVE_PWA_URL)}
              aria-label="Copy Android Web App link"
              className="tap-press flex h-8 w-8 items-center justify-center rounded-lg"
              style={{ backgroundColor: 'var(--surface)', color: 'var(--muted)' }}
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                void handleShare(
                  'DeenGym Web App',
                  'Open DeenGym in Chrome and tap Install App:',
                  LIVE_PWA_URL,
                )
              }
              aria-label="Share Android Web App link"
              className="tap-press inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Share</span>
            </button>
          </div>
        </div>
      </div>

      {/* iPhone (iOS) — Web App (PWA) ONLY */}
      <div className="space-y-1.5 border-t pt-2.5" style={{ borderColor: 'var(--hairline, var(--border))' }}>
        <p className="text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
          iPhone (iOS)
        </p>

        <div
          className="flex items-center justify-between gap-2 rounded-xl px-3 py-2.5"
          style={{ backgroundColor: 'var(--elevated)' }}
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold leading-tight">Web App (PWA)</p>
            <p className="mt-0.5 text-[10px]" style={{ color: 'var(--muted)' }}>
              Open in Safari → Share → Add to Home Screen
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleCopy(LIVE_PWA_URL)}
              aria-label="Copy iPhone Web App link"
              className="tap-press flex h-8 w-8 items-center justify-center rounded-lg"
              style={{ backgroundColor: 'var(--surface)', color: 'var(--muted)' }}
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                void handleShare(
                  'DeenGym for iPhone',
                  'Open in Safari → Share → Add to Home Screen:',
                  LIVE_PWA_URL,
                )
              }
              aria-label="Share iPhone Web App link"
              className="tap-press inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Share</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function InlineBanner({ tone, message }: { tone: 'success' | 'error'; message: string }) {
  const isError = tone === 'error';
  return (
    <div
      role="status"
      className="flex items-center gap-2 rounded-xl px-3 py-2 text-[11px]"
      style={{
        backgroundColor: isError ? 'var(--danger-soft)' : 'var(--accent-soft)',
        color: isError ? 'var(--danger)' : 'var(--accent)',
      }}
    >
      {isError ? <AlertCircle className="h-3.5 w-3.5 shrink-0" /> : <Check className="h-3.5 w-3.5 shrink-0" />}
      <span>{message}</span>
    </div>
  );
}
