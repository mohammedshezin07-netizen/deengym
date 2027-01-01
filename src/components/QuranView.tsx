import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  Captions,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CloudDownload,
  Copy,
  Eye,
  EyeOff,
  Headphones,
  Maximize2,
  Minimize2,
  Minus,
  Pause,
  Play,
  Plus,
  Search,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import { registerBackHandler } from '../utils/backStack';
import { scoreFuzzyMatch } from '../utils/fuzzySearch';
import { useKeepScreenAwake } from '../utils/keepAwake';
import { getJumuahWindowStatus, KAHF_SEGMENTS } from '../utils/jumuahEngine';
import { triggerLightHaptic, triggerSuccessHaptic } from '../utils/haptics';
import {
  addAyahRange,
  computeKhatamStats,
  isAyahCompleted,
  removeAyahRange,
} from '../utils/khatamEngine';
import { syncNativeStatusBar } from '../utils/statusBar';
import {
  DEFAULT_KHATAM_STATE,
  DEFAULT_QURAN_STATE,
  db,
  updateSettings,
  type AppSettings,
  type KhatamState,
  type QuranExperienceMode,
} from '../db/database';
import {
  ensureQuranStateRow,
  resetCurrentKhatam,
} from '../db/quranActions';
import type { AppTheme } from '../types/navigation';
import { diffLocalDays, getLocalDateKey, normalizeToLocalDateKey } from '../utils/dates';
import {
  loadQuranFull,
  loadQuranMeta,
  type QuranFullFile,
  type QuranMetaFile,
  type SurahContent,
  type SurahMeta,
} from '../utils/offlineData';
import {
  DEFAULT_RECITER_ID,
  downloadSurahAudio,
  getDownloadedSurahsForReciter,
} from '../utils/quranAudio';
import {
  cacheSurahSubtitles,
  getSavedSubtitlesSet,
} from '../utils/quranSubtitles';
import { useOfflineDownloads } from '../utils/offlineDownloadManager';
import { BottomSheet } from './BottomSheet';
import { KhatamSheet } from './KhatamSheet';
import { OfflineDownloadsPanel } from './OfflineDownloadsPanel';
import { QuranAudioBar } from './QuranAudioBar';

interface QuranViewProps {
  settings: AppSettings;
  initialSubTab?: QuranSubTab | null;
  onSubTabConsumed?: () => void;
  initialSurahJump?: { surah: number; ayah: number } | null;
  onSurahJumpConsumed?: () => void;
  openOfflineTrigger?: number;
  onOfflineTriggerConsumed?: () => void;
}

type QuranSubTab = 'surahs' | 'khatm' | 'bookmarks';
type ReaderMode = 'arabic' | 'english' | 'simple' | 'mushaf';

const BISMILLAH_PREFIX = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';

function toArabicDigits(num: number): string {
  const digits = '٠١٢٣٤٥٦٧٨٩';
  return String(num).replace(/\d/g, (d) => digits[Number(d)] ?? d);
}

function cleanBismillahForHeader(text: string, surahNumber: number, ayahNumber: number): string {
  if (ayahNumber === 1 && surahNumber !== 1 && surahNumber !== 9) {
    return text.replace(/^بِسْمِ\s+ٱللَّهِ\s+ٱلرَّحْمَٰنِ\s+ٱلرَّحِيمِ\s*/u, '').trim() || text;
  }
  return text;
}

export function QuranView({
  settings,
  initialSubTab,
  onSubTabConsumed,
  initialSurahJump,
  onSurahJumpConsumed,
  openOfflineTrigger = 0,
  onOfflineTriggerConsumed,
}: QuranViewProps) {
  const quranState =
    useLiveQuery(async () => (await db.quranState.get('default')) ?? DEFAULT_QURAN_STATE, []) ??
    DEFAULT_QURAN_STATE;
  const dbKhatamState =
    useLiveQuery(async () => (await db.khatamState.get('default')) ?? DEFAULT_KHATAM_STATE, []) ??
    DEFAULT_KHATAM_STATE;

  // Optimistic Khatam state + debounced Dexie batch writer (60fps taps!)
  const [optimisticKhatam, setOptimisticKhatam] = useState<KhatamState | null>(null);
  const khatamState = optimisticKhatam ?? dbKhatamState;
  const khatamWriteTimerRef = useRef<number | null>(null);
  const pendingKhatamRef = useRef<KhatamState | null>(null);
  const [khatamSheetOpen, setKhatamSheetOpen] = useState(false);

  // Flush pending optimistic write & timers on unmount
  useEffect(() => {
    return () => {
      if (khatamWriteTimerRef.current) {
        window.clearTimeout(khatamWriteTimerRef.current);
      }
      if (longPressTimerRef.current) {
        window.clearTimeout(longPressTimerRef.current);
      }
      if (pendingKhatamRef.current) {
        void db.khatamState.put(pendingKhatamRef.current);
      }
    };
  }, []);

  const [meta, setMeta] = useState<QuranMetaFile | null>(null);
  const [fullData, setFullData] = useState<QuranFullFile | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadingFull, setLoadingFull] = useState(false);

  const [subTab, setSubTab] = useState<QuranSubTab>('surahs');
  const [searchQuery, setSearchQuery] = useState('');

  // Allow direct navigation from Deen Home's Khatam card straight into the unified KhatamSheet
  useEffect(() => {
    if (initialSubTab) {
      if (initialSubTab === 'khatm') {
        setActiveSurahNum(null);
        setKhatamSheetOpen(true);
      } else {
        setActiveSurahNum(null);
        setSubTab(initialSubTab);
      }
      onSubTabConsumed?.();
    }
  }, [initialSubTab, onSubTabConsumed]);

  // Allow direct jump from Jumu'ah Sanctuary (e.g. Surah Al-Kahf 18) into exact ayah
  useEffect(() => {
    if (initialSurahJump) {
      void openSurah(initialSurahJump.surah, initialSurahJump.ayah);
      onSurahJumpConsumed?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSurahJump, onSurahJumpConsumed]);

  // Reader state
  const [activeSurahNum, setActiveSurahNum] = useState<number | null>(null);
  const [activeAudioAyah, setActiveAudioAyah] = useState<number>(1);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [playRequest, setPlayRequest] = useState<{ ayah: number; seq: number } | null>(null);
  const playSeqRef = useRef(0);
  const [autoScroll, setAutoScroll] = useState(true);
  const [audioTick, setAudioTick] = useState(0);
  const [jumpToAyah, setJumpToAyah] = useState<number | null>(null);
  const [readerMode, setReaderMode] = useState<ReaderMode>('english');
  const experienceMode: QuranExperienceMode = settings.quranExperienceMode ?? 'read';
  const [modeFading, setModeFading] = useState(false);
  const [selectedReciteAyah, setSelectedReciteAyah] = useState<number | null>(null);
  const [peekTranslationAyah, setPeekTranslationAyah] = useState<number | null>(null);
  const [renderLimit, setRenderLimit] = useState<number>(40);
  const visibleAyahRef = useRef<number>(1);
  const longPressTimerRef = useRef<number | null>(null);
  const [readerTheme, setReaderTheme] = useState<AppTheme>(settings.quranTheme);
  const [arabicFontSize, setArabicFontSize] = useState(26);
  const [hifzMode, setHifzMode] = useState(false);
  const [revealedAyahs, setRevealedAyahs] = useState<Set<string>>(() => new Set());
  const [immersive, setImmersive] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [settingsSheetOpen, setSettingsSheetOpen] = useState(false);
  const [audioSheetOpen, setAudioSheetOpen] = useState(false);
  const [autoScrollSpeed, setAutoScrollSpeed] = useState(0); // 0 = off, 1..5
  const [editingNoteKey, setEditingNoteKey] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [keywordMode, setKeywordMode] = useState(false);
  const ayahRefs = useRef<Record<number, HTMLElement | null>>({});
  const readerRootRef = useRef<HTMLDivElement | null>(null);
  const [offlineSheetOpen, setOfflineSheetOpen] = useState(false);
  const globalDownloads = useOfflineDownloads();

  useEffect(() => {
    if (openOfflineTrigger > 0) {
      setActiveSurahNum(null);
      setOfflineSheetOpen(true);
      onOfflineTriggerConsumed?.();
    }
  }, [openOfflineTrigger, onOfflineTriggerConsumed]);
  const [subTick, setSubTick] = useState(0);
  const [rowAudioPct, setRowAudioPct] = useState<Record<number, number>>({});
  const [rowSubPct, setRowSubPct] = useState<Record<number, number>>({});
  const [offlineToast, setOfflineToast] = useState<string | null>(null);
  const offlineToastTimerRef = useRef<number | null>(null);

  const showOfflineToast = (msg: string) => {
    setOfflineToast(msg);
    if (offlineToastTimerRef.current) window.clearTimeout(offlineToastTimerRef.current);
    offlineToastTimerRef.current = window.setTimeout(() => setOfflineToast(null), 3000);
  };

  useEffect(() => {
    return () => {
      if (offlineToastTimerRef.current) window.clearTimeout(offlineToastTimerRef.current);
    };
  }, []);

  const handleRowAudioDownload = async (surah: SurahMeta) => {
    if (rowAudioPct[surah.number] !== undefined) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      showOfflineToast('Connect once to download for offline use.');
      return;
    }
    const rid = settings.quranReciterId ?? DEFAULT_RECITER_ID;
    setRowAudioPct((prev) => ({ ...prev, [surah.number]: 1 }));
    try {
      await downloadSurahAudio(rid, surah.number, surah.numberOfAyahs, (done, total) => {
        setRowAudioPct((prev) => ({
          ...prev,
          [surah.number]: Math.max(2, Math.round((done / Math.max(1, total)) * 100)),
        }));
      });
      setAudioTick((t) => t + 1);
      triggerSuccessHaptic();
    } catch (err) {
      showOfflineToast(
        err instanceof Error ? err.message : 'Connect once to download for offline use.',
      );
    } finally {
      setRowAudioPct((prev) => {
        const next = { ...prev };
        delete next[surah.number];
        return next;
      });
    }
  };

  const handleRowSubtitleDownload = async (surah: SurahMeta) => {
    if (rowSubPct[surah.number] !== undefined) return;
    setRowSubPct((prev) => ({ ...prev, [surah.number]: 30 }));
    try {
      await cacheSurahSubtitles(surah.number);
      setSubTick((t) => t + 1);
      triggerLightHaptic();
    } catch {
      showOfflineToast('Connect once to download for offline use.');
    } finally {
      setRowSubPct((prev) => {
        const next = { ...prev };
        delete next[surah.number];
        return next;
      });
    }
  };

  // Keep screen awake automatically while reading Quran
  useKeepScreenAwake(activeSurahNum !== null);

  // Sync native status bar icons with active Quran reader theme when reading
  useEffect(() => {
    if (activeSurahNum !== null) {
      void syncNativeStatusBar(readerTheme);
    } else {
      void syncNativeStatusBar(settings.theme);
    }
  }, [activeSurahNum, readerTheme, settings.theme]);

  // Android back-button priority stack inside Quran reader
  useEffect(() => {
    if (!settingsSheetOpen) return;
    return registerBackHandler(4, () => setSettingsSheetOpen(false));
  }, [settingsSheetOpen]);

  useEffect(() => {
    if (!audioSheetOpen) return;
    return registerBackHandler(4, () => setAudioSheetOpen(false));
  }, [audioSheetOpen]);

  useEffect(() => {
    if (!immersive) return;
    return registerBackHandler(3, () => {
      setImmersive(false);
      setControlsVisible(true);
    });
  }, [immersive]);

  useEffect(() => {
    if (activeSurahNum === null) return;
    return registerBackHandler(2, () => {
      setAutoScrollSpeed(0);
      setAudioSheetOpen(false);
      setSettingsSheetOpen(false);
      setActiveSurahNum(null);
    });
  }, [activeSurahNum]);

  /**
   * Reliable scroll helper that ensures the active playing Ayah (including badge + Arabic + translation)
   * is ALWAYS fully visible with generous top breathing room below the slim header & status bar.
   */
  const scrollAyahIntoCleanView = (ayahNum: number) => {
    const el = ayahRefs.current[ayahNum];
    if (!el) return;
    const scrollParent = (
      immersive ? readerRootRef.current : readerRootRef.current?.closest('.scroll-area')
    ) as HTMLElement | null;
    if (scrollParent) {
      const parentRect = scrollParent.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const topPadding = immersive ? 104 : 84;
      const desiredTop = scrollParent.scrollTop + (elRect.top - parentRect.top) - topPadding;
      scrollParent.scrollTo({ top: Math.max(0, desiredTop), behavior: 'smooth' });
    } else {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Hands-free gentle auto-scroll inside reader
  useEffect(() => {
    if (activeSurahNum === null || autoScrollSpeed <= 0) return;
    const scroller = readerRootRef.current?.closest('.scroll-area') as HTMLElement | null;
    const timer = window.setInterval(() => {
      if (immersive && readerRootRef.current) {
        readerRootRef.current.scrollBy({ top: autoScrollSpeed * 1.1 });
      } else if (scroller) {
        scroller.scrollBy({ top: autoScrollSpeed * 1.1 });
      } else {
        window.scrollBy({ top: autoScrollSpeed * 1.1 });
      }
    }, 32);
    return () => window.clearInterval(timer);
  }, [activeSurahNum, autoScrollSpeed, immersive]);

  // Sync reader theme with Settings preset whenever Settings changes
  useEffect(() => {
    setReaderTheme(settings.quranTheme);
  }, [settings.quranTheme]);

  // Load lightweight 24 KB metadata immediately
  useEffect(() => {
    let active = true;
    loadQuranMeta()
      .then((data) => {
        if (active) setMeta(data);
      })
      .catch((err: unknown) => {
        if (active) setLoadError(err instanceof Error ? err.message : 'Failed to load Quran metadata.');
      });
    return () => {
      active = false;
    };
  }, []);

  // Load full offline Quran JSON when entering a Surah
  const openSurah = async (surahNum: number, targetAyah?: number) => {
    setActiveSurahNum(surahNum);
    const startAyah = targetAyah ?? 1;
    setActiveAudioAyah(startAyah);
    visibleAyahRef.current = startAyah;
    setSelectedReciteAyah(null);
    setPeekTranslationAyah(null);
    // Ensure chunked window includes target ayah immediately
    setRenderLimit(Math.max(40, startAyah + 24));
    setJumpToAyah(targetAyah ?? null);
    setRevealedAyahs(new Set());
    setReaderTheme(settings.quranTheme);
    // Quietly auto-cache this Surah's Arabic, translations & sync metadata permanently
    void cacheSurahSubtitles(surahNum)
      .then(() => setSubTick((t) => t + 1))
      .catch(() => {});

    if (!fullData) {
      setLoadingFull(true);
      try {
        const data = await loadQuranFull();
        setFullData(data);
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : 'Failed to load Quran text.');
      } finally {
        setLoadingFull(false);
      }
    }

    const row = await ensureQuranStateRow();
    await db.quranState.put({
      ...row,
      lastSurah: surahNum,
      lastAyah: targetAyah ?? (row.lastSurah === surahNum ? row.lastAyah : 1),
    });
  };

  // Track currently visible ayah via IntersectionObserver for exact-ayah scroll anchoring
  useEffect(() => {
    if (!activeSurahNum || !fullData || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        let topMost: { ayah: number; top: number } | null = null;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const attr = entry.target.getAttribute('data-ayah-num');
          if (!attr) continue;
          const n = Number(attr);
          const top = Math.abs(entry.boundingClientRect.top - 96);
          if (!topMost || top < topMost.top) {
            topMost = { ayah: n, top };
          }
        }
        if (topMost) visibleAyahRef.current = topMost.ayah;
      },
      { threshold: [0.15, 0.5] },
    );
    const els = Object.values(ayahRefs.current);
    for (const el of els) {
      if (el) obs.observe(el);
    }
    return () => obs.disconnect();
  }, [activeSurahNum, fullData, experienceMode, readerMode, renderLimit]);

  // Smooth switch between Recite Mode & Read Mode anchored on the exact visible Ayah
  const switchExperienceMode = (nextMode: QuranExperienceMode) => {
    if (nextMode === experienceMode) return;
    const anchorAyah = activeSurahNum ? visibleAyahRef.current : 1;
    setSelectedReciteAyah(null);
    setPeekTranslationAyah(null);
    setModeFading(true);
    void updateSettings({ quranExperienceMode: nextMode });
    if (activeSurahNum) {
      setRenderLimit((prev) => Math.max(prev, anchorAyah + 24));
      setJumpToAyah(anchorAyah);
    }
    window.setTimeout(() => setModeFading(false), 160);
  };

  // Scroll to target ayah once content is ready
  useEffect(() => {
    if (!activeSurahNum || !jumpToAyah || !fullData) return;
    const timer = window.setTimeout(() => {
      scrollAyahIntoCleanView(jumpToAyah);
      setJumpToAyah(null);
    }, 150);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSurahNum, jumpToAyah, fullData, readerMode, experienceMode]);

  const filteredSurahs = useMemo(() => {
    if (!meta) return [];
    const q = searchQuery.trim();
    if (!q) return meta.surahs;
    return meta.surahs
      .map((s) => {
        if (String(s.number) === q) return { s, score: 1200 };
        if (s.name.includes(q)) return { s, score: 1000 };
        const m = scoreFuzzyMatch(q, s.englishName, `${s.englishNameTranslation} ${s.revelationType}`);
        return { s, score: m.score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.s);
  }, [meta, searchQuery]);

  const bookmarkSet = useMemo(
    () => new Set((quranState.bookmarks ?? []).map((b) => `${b.surah}:${b.ayah}`)),
    [quranState.bookmarks],
  );

  const memorizedAyahSet = useMemo(
    () => new Set(quranState.memorizedAyahs ?? []),
    [quranState.memorizedAyahs],
  );

  const memorizedSurahSet = useMemo(
    () => new Set(quranState.memorizedSurahs ?? []),
    [quranState.memorizedSurahs],
  );

  // Unified Khatam stats across all 114 Surahs / 6,236 Ayahs / 30 Juz (exact per-ayah Juz when fullData loaded)
  const khatamStats = useMemo(
    () => computeKhatamStats(khatamState, meta, fullData),
    [khatamState, meta, fullData],
  );

  // Optimistic + debounced writer for Khatam Ayah ranges (zero stutter, zero double-count)
  const commitKhatamRange = (
    surahNum: number,
    startAyah: number,
    endAyah: number,
    markDone: boolean,
  ) => {
    const base = pendingKhatamRef.current ?? khatamState;
    const prevRanges = base.completedBySurah?.[surahNum] ?? [];
    const prevCount = prevRanges.reduce((sum, [s, e]) => sum + (e - s + 1), 0);
    const nextBySurah = { ...(base.completedBySurah ?? {}) };
    nextBySurah[surahNum] = markDone
      ? addAyahRange(nextBySurah[surahNum], startAyah, endAyah)
      : removeAyahRange(nextBySurah[surahNum], startAyah, endAyah);
    const nextCount = nextBySurah[surahNum].reduce((sum, [s, e]) => sum + (e - s + 1), 0);
    const newlyAdded = Math.max(0, nextCount - prevCount);
    const updated: KhatamState = {
      ...base,
      id: 'default',
      completedBySurah: nextBySurah,
    };
    pendingKhatamRef.current = updated;
    setOptimisticKhatam(updated);

    if (markDone) {
      void triggerLightHaptic();
      // Sync last read / exact daily goal delta / Al-Kahf Jumu'ah tracker with end of completed range
      void handleSetLastRead(surahNum, endAyah, newlyAdded > 0, newlyAdded);
    }

    if (khatamWriteTimerRef.current) {
      window.clearTimeout(khatamWriteTimerRef.current);
    }
    khatamWriteTimerRef.current = window.setTimeout(() => {
      const toSave = pendingKhatamRef.current;
      pendingKhatamRef.current = null;
      if (!toSave) return;
      void (async () => {
        await db.khatamState.put(toSave);
        // Mirror completed Juzs into legacy quranState for Deen Home card compatibility
        if (meta) {
          const stats = computeKhatamStats(toSave, meta, fullData);
          const doneJuzNums = stats.juzStatuses
            .map((st, i) => (st === 'done' ? i + 1 : 0))
            .filter((n) => n > 0);
          const qRow = await ensureQuranStateRow();
          await db.quranState.put({ ...qRow, completedJuz: doneJuzNums });
        }
        setOptimisticKhatam(null);
      })();
    }, 240);
  };

  const handleCompleteKhatamUnified = async () => {
    const todayKey = getLocalDateKey();
    const current = pendingKhatamRef.current ?? khatamState;
    const started = normalizeToLocalDateKey(current.startedAt ?? todayKey);
    const daysTaken = Math.max(1, diffLocalDays(started, todayKey) + 1);
    const archivedNum = current.activeKhatamNumber;
    const nextState: KhatamState = {
      id: 'default',
      activeKhatamNumber: archivedNum + 1,
      startedAt: todayKey,
      completedBySurah: {},
      completedKhatams: [
        {
          khatamNumber: archivedNum,
          startedAt: started,
          completedAt: todayKey,
          daysTaken,
        },
        ...(current.completedKhatams ?? []),
      ],
    };
    pendingKhatamRef.current = null;
    setOptimisticKhatam(null);
    await db.transaction('rw', [db.khatamState, db.quranState, db.khatmHistory], async () => {
      await db.khatamState.put(nextState);
      await db.khatmHistory.add({
        khatmNumber: archivedNum,
        startedAt: started,
        completedAt: todayKey,
        durationDays: daysTaken,
      });
      const qRow = await ensureQuranStateRow();
      await db.quranState.put({
        ...qRow,
        khatmNumber: archivedNum + 1,
        startedAt: todayKey,
        completedJuz: [],
      });
    });
    void triggerSuccessHaptic();
  };

  const handleResetKhatamUnified = async () => {
    const todayKey = getLocalDateKey();
    const current = pendingKhatamRef.current ?? khatamState;
    const nextState: KhatamState = {
      ...current,
      id: 'default',
      startedAt: todayKey,
      completedBySurah: {},
    };
    pendingKhatamRef.current = null;
    setOptimisticKhatam(null);
    await db.khatamState.put(nextState);
    await resetCurrentKhatam();
  };

  const handleToggleBookmark = async (
    surah: number,
    ayah: number,
    label: string,
    tag: 'Favorite' | 'Memorize' | 'Reflect' = 'Favorite',
  ) => {
    const row = await ensureQuranStateRow();
    const existing = row.bookmarks ?? [];
    const exists = existing.some((b) => b.surah === surah && b.ayah === ayah);
    const nextBookmarks = exists
      ? existing.filter((b) => !(b.surah === surah && b.ayah === ayah))
      : [{ surah, ayah, label, tag, createdAt: getLocalDateKey() }, ...existing];
    await db.quranState.put({ ...row, bookmarks: nextBookmarks });
    void triggerLightHaptic();
  };

  const handleSetBookmarkTag = async (
    surah: number,
    ayah: number,
    tag: 'Favorite' | 'Memorize' | 'Reflect',
  ) => {
    const row = await ensureQuranStateRow();
    const nextBookmarks = (row.bookmarks ?? []).map((b) =>
      b.surah === surah && b.ayah === ayah ? { ...b, tag } : b,
    );
    await db.quranState.put({ ...row, bookmarks: nextBookmarks });
  };

  const handleSaveAyahNote = async (key: string, text: string) => {
    const row = await ensureQuranStateRow();
    const nextNotes = { ...(row.ayahNotes ?? {}) };
    if (text.trim()) nextNotes[key] = text.trim();
    else delete nextNotes[key];
    await db.quranState.put({ ...row, ayahNotes: nextNotes });
    setEditingNoteKey(null);
    setNoteDraft('');
  };

  const handleCopyAyah = async (key: string, ar: string, en: string) => {
    try {
      await navigator.clipboard.writeText(`${ar}\n\n"${en}"\n— Quran ${key}`);
      setCopiedKey(key);
      void triggerLightHaptic();
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard blocked on some previews
    }
  };

  const handleQuickJump = async (raw = searchQuery) => {
    const m = /^(\d{1,3})\s*[:.]\s*(\d{1,3})$/.exec(raw.trim());
    if (!m) return;
    const sNum = Number(m[1]);
    const aNum = Number(m[2]);
    const totalSurahs = meta?.surahs.length ?? 114;
    if (sNum < 1 || sNum > totalSurahs || aNum < 1) return;
    setSearchQuery('');
    await openSurah(sNum, aNum);
  };

  const handleEnableKeywordSearch = async () => {
    setKeywordMode((prev) => !prev);
    if (!fullData && !loadingFull) {
      setLoadingFull(true);
      try {
        setFullData(await loadQuranFull());
      } finally {
        setLoadingFull(false);
      }
    }
  };

  const handleSetLastRead = async (
    surah: number,
    ayah: number,
    countIncrement = true,
    incrementBy = 1,
  ) => {
    const todayKey = getLocalDateKey();
    const row = await ensureQuranStateRow();
    const isSameAyah = row.lastSurah === surah && row.lastAyah === ayah;
    const prevCount = row.lastReadDate === todayKey ? row.ayahsReadToday : 0;
    const delta =
      countIncrement && (incrementBy > 1 || !isSameAyah) ? Math.max(1, incrementBy) : 0;
    await db.quranState.put({
      ...row,
      lastSurah: surah,
      lastAyah: ayah,
      lastReadDate: todayKey,
      ayahsReadToday: prevCount + delta,
    });

    // Auto-sync Surah Al-Kahf (Surah 18) progress ONLY during the real Jumu'ah window (Thu Maghrib – Fri Maghrib)
    if (surah === 18) {
      const jumuah = getJumuahWindowStatus(settings, new Date());
      if (jumuah.active && !jumuah.isPreview) {
        const { cycleKey } = jumuah;
        const existing = await db.jumuahLogs.get(cycleKey);
        const prevSegs = new Set(existing?.kahfSegments ?? []);
        let changed = false;
        for (const seg of KAHF_SEGMENTS) {
          if (ayah >= seg.endAyah && !prevSegs.has(seg.id)) {
            prevSegs.add(seg.id);
            changed = true;
          }
        }
        if (!existing || changed || !existing.honored) {
          const nextSegs = Array.from(prevSegs).sort((a, b) => a - b);
          const prevSunnah = existing?.sunnahChecks ?? [];
          const nextSunnah =
            nextSegs.length === 4 && !prevSunnah.includes('kahf')
              ? [...prevSunnah, 'kahf']
              : prevSunnah;
          await db.jumuahLogs.put({
            weekKey: cycleKey,
            kahfSegments: nextSegs,
            salawatTotal: existing?.salawatTotal ?? 0,
            salawatMode: existing?.salawatMode ?? 'short',
            sunnahChecks: nextSunnah,
            honored: true,
            updatedAt: todayKey,
          });
        }
      }
    }
  };

  const triggerPlayAyah = (ayahNum: number) => {
    if (!activeSurahNum) return;
    setActiveAudioAyah(ayahNum);
    playSeqRef.current += 1;
    setPlayRequest({ ayah: ayahNum, seq: playSeqRef.current });
    void handleSetLastRead(activeSurahNum, ayahNum, false);
    void triggerLightHaptic();
    window.setTimeout(() => scrollAyahIntoCleanView(ayahNum), 60);
  };

  const handleJumpToJuz = (juz: number) => {
    const entry = meta?.juzStarts?.[juz - 1];
    if (entry && typeof entry.surah === 'number' && typeof entry.ayah === 'number') {
      void openSurah(entry.surah, entry.ayah);
      return;
    }
    const found = meta?.surahs.find((s) => s.startJuz === juz);
    if (found) void openSurah(found.number, 1);
  };

  const handleToggleMemorizedAyah = async (surah: number, ayah: number) => {
    const key = `${surah}:${ayah}`;
    const row = await ensureQuranStateRow();
    const next = new Set(row.memorizedAyahs ?? []);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    await db.quranState.put({ ...row, memorizedAyahs: Array.from(next) });
  };

  const handleToggleMemorizedSurah = async (surahNum: number) => {
    const row = await ensureQuranStateRow();
    const next = new Set(row.memorizedSurahs ?? []);
    if (next.has(surahNum)) next.delete(surahNum);
    else next.add(surahNum);
    await db.quranState.put({ ...row, memorizedSurahs: Array.from(next) });
  };

  if (loadError) {
    return (
      <div className="mx-auto max-w-md px-4 py-8 text-center text-xs" style={{ color: 'var(--danger)' }}>
        <p className="font-semibold">Offline Quran Data Error</p>
        <p className="mt-1" style={{ color: 'var(--muted)' }}>
          {loadError}
        </p>
      </div>
    );
  }

  // ---------------- READER VIEW ----------------
  if (activeSurahNum !== null && meta) {
    const surahMeta: SurahMeta | undefined = meta.surahs[activeSurahNum - 1];
    const surahContent: SurahContent | undefined = fullData?.surahs[activeSurahNum - 1];
    const isSurahMemorized = memorizedSurahSet.has(activeSurahNum);

    // Group ayahs by Madani Mushaf Page for Mushaf mode
    const mushafPages: { page: number; ayahs: { num: number; ar: string }[] }[] = [];
    if (surahContent) {
      for (let idx = 0; idx < surahContent.ar.length; idx += 1) {
        const pageNum = surahContent.page[idx];
        const ayahNum = idx + 1;
        const text = cleanBismillahForHeader(surahContent.ar[idx], activeSurahNum, ayahNum);
        const lastGroup = mushafPages[mushafPages.length - 1];
        if (lastGroup && lastGroup.page === pageNum) {
          lastGroup.ayahs.push({ num: ayahNum, ar: text });
        } else {
          mushafPages.push({ page: pageNum, ayahs: [{ num: ayahNum, ar: text }] });
        }
      }
    }

    const showChrome = !immersive || controlsVisible || audioSheetOpen || settingsSheetOpen;
    return (
      <div
        ref={readerRootRef}
        data-theme={readerTheme}
        data-space="deen"
        className={`${
          immersive ? 'fixed inset-0 z-50 overflow-y-auto' : 'min-h-full'
        } transition-colors duration-200`}
        style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
      >
        {/* Solid Status-Bar Safe-Area Shield so verses never pass behind clock/battery */}
        {immersive && (
          <div
            aria-hidden="true"
            className="immersion-top fixed inset-x-0 top-0 z-40 pointer-events-none"
            style={{ backgroundColor: 'var(--bg)' }}
          />
        )}

        {/* Ultra-Slim Single-Row Reader Top Bar (80%+ pure reading screen!) */}
        <div
          className={`${
            immersive ? 'immersion-top fixed inset-x-0 top-0' : 'sticky top-0'
          } z-30 border-b px-3 py-2 backdrop-blur-md transition-opacity duration-200 ${
            showChrome ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="mx-auto flex max-w-md items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                if (immersive) {
                  setImmersive(false);
                  setControlsVisible(true);
                } else {
                  setAutoScrollSpeed(0);
                  setAudioSheetOpen(false);
                  setSettingsSheetOpen(false);
                  setActiveSurahNum(null);
                }
              }}
              aria-label={immersive ? 'Exit full screen' : 'Back to Surah list'}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
              style={{
                backgroundColor: 'var(--elevated)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              <ArrowLeft className="h-4 w-4" />
            </button>

            <div className="min-w-0 flex-1 text-center">
              <p className="truncate text-sm font-bold leading-tight">
                {surahMeta?.number}. {surahMeta?.englishName}
              </p>
              <div className="mt-0.5 flex items-center justify-center gap-1">
                <div
                  className="inline-grid grid-cols-2 rounded-lg p-0.5"
                  style={{ backgroundColor: 'var(--elevated)' }}
                  role="tablist"
                  aria-label="Quran mode"
                >
                  {(['recite', 'read'] as const).map((m) => {
                    const active = experienceMode === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => switchExperienceMode(m)}
                        className="rounded-md px-2.5 py-0.5 text-[10px] font-bold capitalize transition-colors"
                        style={{
                          backgroundColor: active ? 'var(--accent)' : 'transparent',
                          color: active ? 'var(--bg)' : 'var(--muted)',
                        }}
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setSettingsSheetOpen(false);
                  setAudioSheetOpen((p) => !p);
                }}
                aria-label="Audio & reciter controls"
                className="flex h-10 w-10 items-center justify-center rounded-xl border"
                style={{
                  backgroundColor: audioSheetOpen || isAudioPlaying ? 'var(--accent-soft)' : 'var(--elevated)',
                  borderColor: audioSheetOpen || isAudioPlaying ? 'var(--accent)' : 'var(--border)',
                  color: audioSheetOpen || isAudioPlaying ? 'var(--accent)' : 'var(--text)',
                }}
              >
                <Headphones className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setAudioSheetOpen(false);
                  setSettingsSheetOpen((p) => !p);
                }}
                aria-label="Reading settings"
                className="flex h-10 min-w-[40px] items-center justify-center rounded-xl border px-2 text-xs font-bold"
                style={{
                  backgroundColor: settingsSheetOpen ? 'var(--accent-soft)' : 'var(--elevated)',
                  borderColor: settingsSheetOpen ? 'var(--accent)' : 'var(--border)',
                  color: settingsSheetOpen ? 'var(--accent)' : 'var(--text)',
                }}
              >
                Aa
              </button>

              <button
                type="button"
                onClick={() =>
                  setImmersive((prev) => {
                    const next = !prev;
                    setControlsVisible(!next);
                    setSettingsSheetOpen(false);
                    return next;
                  })
                }
                aria-label={immersive ? 'Exit full screen' : 'Enter full screen'}
                className="flex h-10 w-10 items-center justify-center rounded-xl border"
                style={{
                  backgroundColor: immersive ? 'var(--accent-soft)' : 'var(--elevated)',
                  borderColor: immersive ? 'var(--accent)' : 'var(--border)',
                  color: immersive ? 'var(--accent)' : 'var(--text)',
                }}
              >
                {immersive ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>

        {/* Reader Body — tap center in immersive mode to fade controls in/out */}
        <div
          onClick={() => {
            if (immersive && !audioSheetOpen && !settingsSheetOpen) {
              setControlsVisible((v) => !v);
            }
          }}
          className={`mx-auto max-w-md px-4 ${immersive ? 'pt-24 pb-32' : 'py-4 pb-24'}`}
        >
          {/* Surah Banner & Bismillah */}
          {surahMeta && (
            <div
              className="mb-4 rounded-2xl border p-4 text-center"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
              }}
            >
              <p className="arabic-text text-2xl font-bold" style={{ color: 'var(--accent)' }}>
                {surahMeta.name}
              </p>
              <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
                {surahMeta.revelationType} · Juz {surahMeta.startJuz} · Page {surahMeta.startPage}
              </p>
              {activeSurahNum !== 1 && activeSurahNum !== 9 && (
                <p
                  className="arabic-text mt-3 border-t pt-3 text-xl"
                  style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                >
                  {BISMILLAH_PREFIX}
                </p>
              )}
            </div>
          )}

          {loadingFull || !surahContent ? (
            <div className="py-12 text-center text-xs" style={{ color: 'var(--muted)' }}>
              Loading offline Surah text…
            </div>
          ) : experienceMode === 'recite' ? (
            <div
              className={`space-y-5 transition-opacity duration-150 ${
                modeFading ? 'opacity-30' : 'opacity-100'
              }`}
            >
              {mushafPages
                .filter((pg) => pg.ayahs[0].num <= renderLimit)
                .map((pg) => {
                  const firstAyah = pg.ayahs[0].num;
                  const lastAyah = pg.ayahs[pg.ayahs.length - 1].num;
                  const surahRanges = khatamState.completedBySurah[activeSurahNum];
                  const pageAllDone = pg.ayahs.every((a) => isAyahCompleted(surahRanges, a.num));
                  const pageJuz = surahContent.juz[firstAyah - 1];

                  return (
                    <article
                      key={pg.page}
                      className="rounded-2xl px-4 py-5"
                      style={{
                        backgroundColor: 'var(--surface)',
                        border: '1px solid var(--hairline, var(--border))',
                      }}
                    >
                      <div
                        className="mb-3 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider"
                        style={{ color: 'var(--muted)' }}
                      >
                        <span>Juz {pageJuz}</span>
                        <span>Page {pg.page}</span>
                      </div>

                      <p
                        className="arabic-text text-justify"
                        style={{
                          fontSize: `${arabicFontSize}px`,
                          lineHeight: 2.3,
                          color: 'var(--text)',
                        }}
                      >
                        {pg.ayahs.map((ayah) => {
                          const key = `${activeSurahNum}:${ayah.num}`;
                          const hidden = hifzMode && !revealedAyahs.has(key);
                          const isActivePlaying = isAudioPlaying && activeAudioAyah === ayah.num;
                          const isSelected = selectedReciteAyah === ayah.num;
                          const isDone = isAyahCompleted(surahRanges, ayah.num);
                          return (
                            <span
                              key={ayah.num}
                              data-ayah-num={ayah.num}
                              ref={(el) => {
                                ayahRefs.current[ayah.num] = el;
                              }}
                              onClick={() => {
                                if (hifzMode) {
                                  setRevealedAyahs((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(key)) next.delete(key);
                                    else next.add(key);
                                    return next;
                                  });
                                } else {
                                  setSelectedReciteAyah((prev) =>
                                    prev === ayah.num ? null : ayah.num,
                                  );
                                  setPeekTranslationAyah(null);
                                  setActiveAudioAyah(ayah.num);
                                }
                              }}
                              className={isActivePlaying || isSelected ? 'rounded-lg px-1' : undefined}
                              style={{
                                cursor: 'pointer',
                                filter: hidden ? 'blur(7px)' : 'none',
                                backgroundColor: isActivePlaying
                                  ? 'rgba(212, 175, 55, 0.24)'
                                  : isSelected
                                    ? 'var(--accent-soft)'
                                    : isDone
                                      ? 'rgba(16, 185, 129, 0.08)'
                                      : 'transparent',
                                transition: 'filter 180ms ease, background-color 180ms ease',
                              }}
                            >
                              {ayah.ar}{' '}
                              <span
                                className="mx-0.5 text-[0.72em]"
                                style={{
                                  color: isDone ? 'var(--accent)' : '#D4AF37',
                                  filter: 'none',
                                }}
                              >
                                ﴿{toArabicDigits(ayah.num)}﴾
                              </span>{' '}
                            </span>
                          );
                        })}
                      </p>

                      {/* Floating Quick Action Pill when an Ayah is tapped in Recite Mode */}
                      {selectedReciteAyah !== null &&
                        selectedReciteAyah >= firstAyah &&
                        selectedReciteAyah <= lastAyah && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="mt-3 space-y-2 rounded-2xl p-2.5"
                            style={{
                              backgroundColor: 'var(--elevated)',
                              border: '1px solid var(--accent)',
                            }}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <span className="text-[11px] font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
                                {activeSurahNum}:{selectedReciteAyah}
                              </span>
                              <div className="flex flex-wrap items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    commitKhatamRange(activeSurahNum, 1, selectedReciteAyah, true);
                                    setSelectedReciteAyah(null);
                                  }}
                                  className="tap-press inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[10px] font-bold"
                                  style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
                                >
                                  <Check className="h-3 w-3" />
                                  <span>Done up to here</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleToggleBookmark(
                                      activeSurahNum,
                                      selectedReciteAyah,
                                      surahMeta?.englishName ?? `Surah ${activeSurahNum}`,
                                    )
                                  }
                                  className="tap-press flex h-8 w-8 items-center justify-center rounded-lg"
                                  style={{
                                    backgroundColor: bookmarkSet.has(
                                      `${activeSurahNum}:${selectedReciteAyah}`,
                                    )
                                      ? 'var(--accent-soft)'
                                      : 'var(--surface)',
                                    color: 'var(--accent)',
                                  }}
                                  aria-label="Bookmark ayah"
                                >
                                  <Bookmark
                                    className="h-3.5 w-3.5"
                                    fill={
                                      bookmarkSet.has(`${activeSurahNum}:${selectedReciteAyah}`)
                                        ? 'currentColor'
                                        : 'none'
                                    }
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => triggerPlayAyah(selectedReciteAyah)}
                                  className="tap-press flex h-8 w-8 items-center justify-center rounded-lg"
                                  style={{ backgroundColor: 'var(--surface)', color: 'var(--accent)' }}
                                  aria-label="Play from this ayah"
                                >
                                  <Play className="h-3.5 w-3.5" fill="currentColor" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPeekTranslationAyah((p) =>
                                      p === selectedReciteAyah ? null : selectedReciteAyah,
                                    )
                                  }
                                  className="tap-press inline-flex h-8 items-center rounded-lg px-2 text-[10px] font-semibold"
                                  style={{ backgroundColor: 'var(--surface)', color: 'var(--text)' }}
                                >
                                  Peek
                                </button>
                              </div>
                            </div>
                            {peekTranslationAyah === selectedReciteAyah && (
                              <p
                                className="rounded-xl p-2.5 text-xs leading-relaxed"
                                style={{ backgroundColor: 'var(--surface)', color: 'var(--text)' }}
                              >
                                {surahContent.en[selectedReciteAyah - 1]}
                              </p>
                            )}
                          </div>
                        )}

                      {/* End-of-Page 1-Tap Complete */}
                      <div
                        className="mt-4 flex items-center justify-between gap-2 pt-2.5"
                        style={{ borderTop: '1px solid var(--hairline, var(--border))' }}
                      >
                        <span className="text-[10px] font-semibold tabular-nums" style={{ color: 'var(--muted)' }}>
                          Ayahs {firstAyah}–{lastAyah}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            commitKhatamRange(activeSurahNum, firstAyah, lastAyah, !pageAllDone)
                          }
                          className="tap-press inline-flex min-h-[32px] items-center gap-1 rounded-xl px-2.5 text-[10px] font-bold"
                          style={{
                            backgroundColor: pageAllDone ? 'var(--accent-soft)' : 'var(--elevated)',
                            color: pageAllDone ? 'var(--accent)' : 'var(--muted)',
                          }}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{pageAllDone ? `Page ${pg.page} Done` : `Mark Page ${pg.page}`}</span>
                        </button>
                      </div>
                    </article>
                  );
                })}

              {/* Progressive chunk load button for long Surahs */}
              {renderLimit < surahContent.ar.length && (
                <button
                  type="button"
                  onClick={() => setRenderLimit((l) => l + 40)}
                  className="tap-press flex min-h-[44px] w-full items-center justify-center rounded-2xl text-xs font-bold"
                  style={{ backgroundColor: 'var(--elevated)', color: 'var(--accent)' }}
                >
                  Load more ayahs ({renderLimit} / {surahContent.ar.length})
                </button>
              )}

              {/* End-of-Surah 1-Tap Complete */}
              {renderLimit >= surahContent.ar.length && (
                <button
                  type="button"
                  onClick={() => {
                    commitKhatamRange(activeSurahNum, 1, surahContent.ar.length, true);
                    void triggerSuccessHaptic();
                  }}
                  className="tap-press flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl text-xs font-bold"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Mark Entire Surah {activeSurahNum} Complete</span>
                </button>
              )}
            </div>
          ) : (
            <div
              className={`space-y-3 transition-opacity duration-150 ${
                modeFading ? 'opacity-30' : 'opacity-100'
              }`}
            >
              {surahContent.ar.slice(0, renderLimit).map((rawArabic, idx) => {
                const ayahNum = idx + 1;
                const key = `${activeSurahNum}:${ayahNum}`;
                const arabicText = cleanBismillahForHeader(rawArabic, activeSurahNum, ayahNum);
                const isBookmarked = bookmarkSet.has(key);
                const isMemorized = memorizedAyahSet.has(key);
                const isCompleted = isAyahCompleted(
                  khatamState.completedBySurah[activeSurahNum],
                  ayahNum,
                );
                const isLastRead =
                  quranState.lastSurah === activeSurahNum && quranState.lastAyah === ayahNum;
                const isActivePlaying = isAudioPlaying && activeAudioAyah === ayahNum;
                const isBlurred = hifzMode && !revealedAyahs.has(key);

                return (
                  <div
                    key={key}
                    data-ayah-num={ayahNum}
                    ref={(el) => {
                      ayahRefs.current[ayahNum] = el;
                    }}
                    onClick={() => {
                      if (isAudioPlaying) {
                        triggerPlayAyah(ayahNum);
                      }
                    }}
                    onTouchStart={() => {
                      longPressTimerRef.current = window.setTimeout(() => {
                        commitKhatamRange(activeSurahNum, 1, ayahNum, true);
                      }, 520);
                    }}
                    onTouchEnd={() => {
                      if (longPressTimerRef.current) {
                        window.clearTimeout(longPressTimerRef.current);
                        longPressTimerRef.current = null;
                      }
                    }}
                    onTouchMove={() => {
                      if (longPressTimerRef.current) {
                        window.clearTimeout(longPressTimerRef.current);
                        longPressTimerRef.current = null;
                      }
                    }}
                    className={`rounded-2xl border p-4 transition-colors duration-200 ${
                      isAudioPlaying ? 'cursor-pointer' : ''
                    }`}
                    style={{
                      backgroundColor: isActivePlaying
                        ? 'var(--accent-soft)'
                        : 'var(--surface)',
                      borderColor: isActivePlaying
                        ? 'var(--accent)'
                        : isLastRead
                          ? 'var(--accent)'
                          : 'var(--border)',
                      borderLeftWidth: isCompleted ? '3px' : undefined,
                      borderLeftColor: isCompleted ? 'var(--accent)' : undefined,
                      borderWidth: isActivePlaying ? '2px' : undefined,
                    }}
                  >
                    {/* Ayah Top Action Bar */}
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span
                        className="inline-flex h-7 items-center rounded-lg px-2 text-[11px] font-bold tabular-nums"
                        style={{
                          backgroundColor: isLastRead ? 'var(--accent)' : 'var(--elevated)',
                          color: isLastRead ? 'var(--bg)' : 'var(--accent)',
                        }}
                      >
                        {activeSurahNum}:{ayahNum}
                        <span className="ml-1.5 font-normal opacity-75">
                          J{surahContent.juz[idx]} · P{surahContent.page[idx]}
                        </span>
                      </span>

                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => triggerPlayAyah(ayahNum)}
                          aria-label={
                            isActivePlaying
                              ? `Playing ayah ${ayahNum}`
                              : `Play ayah ${ayahNum}`
                          }
                          className="tap-press inline-flex h-8 min-w-[34px] items-center justify-center gap-1 rounded-lg border px-2 text-[10px] font-semibold"
                          style={{
                            backgroundColor: isActivePlaying
                              ? 'var(--accent)'
                              : 'var(--elevated)',
                            borderColor: isActivePlaying
                              ? 'var(--accent)'
                              : 'var(--border)',
                            color: isActivePlaying ? 'var(--bg)' : 'var(--accent)',
                          }}
                        >
                          {isActivePlaying ? (
                            <Pause className="h-3 w-3" fill="currentColor" />
                          ) : (
                            <Play className="h-3 w-3 translate-x-[0.5px]" fill="currentColor" />
                          )}
                        </button>
                        {hifzMode && (
                          <button
                            type="button"
                            onClick={() => void handleToggleMemorizedAyah(activeSurahNum, ayahNum)}
                            aria-label="Toggle ayah memorized"
                            className="inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-[10px] font-semibold"
                            style={{
                              backgroundColor: isMemorized ? 'var(--accent-soft)' : 'var(--elevated)',
                              borderColor: isMemorized ? 'var(--accent)' : 'var(--border)',
                              color: isMemorized ? 'var(--accent)' : 'var(--muted)',
                            }}
                          >
                            <Check className="h-3 w-3" />
                            <span>{isMemorized ? 'Saved' : 'Hifz'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            commitKhatamRange(activeSurahNum, ayahNum, ayahNum, !isCompleted)
                          }
                          aria-label={isCompleted ? 'Unmark ayah completed' : 'Mark ayah completed'}
                          className="tap-press inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-[10px] font-bold"
                          style={{
                            backgroundColor: isCompleted ? 'var(--accent)' : 'var(--elevated)',
                            borderColor: isCompleted ? 'transparent' : 'var(--border)',
                            color: isCompleted ? 'var(--bg)' : 'var(--muted)',
                          }}
                        >
                          <Check className="h-3 w-3" strokeWidth={2.6} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSetLastRead(activeSurahNum, ayahNum)}
                          aria-label="Mark as last read"
                          className="inline-flex h-8 items-center rounded-lg border px-2 text-[10px] font-semibold"
                          style={{
                            backgroundColor: isLastRead ? 'var(--accent-soft)' : 'var(--elevated)',
                            borderColor: isLastRead ? 'var(--accent)' : 'var(--border)',
                            color: isLastRead ? 'var(--accent)' : 'var(--muted)',
                          }}
                        >
                          {isLastRead ? 'Reading' : 'Mark'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleToggleBookmark(
                              activeSurahNum,
                              ayahNum,
                              surahMeta?.englishName ?? `Surah ${activeSurahNum}`,
                            )
                          }
                          aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark ayah'}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border"
                          style={{
                            backgroundColor: isBookmarked ? 'var(--accent-soft)' : 'var(--elevated)',
                            borderColor: isBookmarked ? 'var(--accent)' : 'var(--border)',
                            color: isBookmarked ? 'var(--accent)' : 'var(--muted)',
                          }}
                        >
                          <Bookmark
                            className="h-3.5 w-3.5"
                            fill={isBookmarked ? 'currentColor' : 'none'}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Ayah Content (tap to reveal/hide in Hifz mode) */}
                    <div
                      onClick={(e) => {
                        if (!hifzMode) return;
                        e.stopPropagation();
                        setRevealedAyahs((prev) => {
                          const next = new Set(prev);
                          if (next.has(key)) next.delete(key);
                          else next.add(key);
                          return next;
                        });
                      }}
                      style={{ cursor: hifzMode ? 'pointer' : undefined }}
                    >
                      <div style={{ filter: isBlurred ? 'blur(8px)' : 'none', transition: 'filter 180ms ease' }}>
                        <p
                          className="arabic-text text-right"
                          style={{
                            fontSize: `${arabicFontSize}px`,
                            color: 'var(--text)',
                          }}
                        >
                          {arabicText}
                        </p>

                        {readerMode === 'english' && (
                          <p
                            className="mt-3 border-t pt-3 text-sm leading-relaxed"
                            style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                          >
                            {surahContent.en[idx]}
                          </p>
                        )}

                        {readerMode === 'simple' && (
                          <p
                            className="mt-3 border-t pt-3 text-sm leading-relaxed"
                            style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                          >
                            {surahContent.simple[idx]}
                          </p>
                        )}
                      </div>

                      {isBlurred && (
                        <p
                          className="mt-1.5 text-center text-[11px] font-semibold"
                          style={{ color: 'var(--accent)' }}
                        >
                          Tap to reveal ayah
                        </p>
                      )}
                    </div>

                    {/* Ayah Utility Row: Copy, Note & Bookmark Tag */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mt-3 flex flex-wrap items-center justify-between gap-1.5 border-t pt-2.5"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyAyah(key, arabicText, surahContent.en[idx])
                          }
                          className="inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[10px] font-semibold"
                          style={{
                            backgroundColor: 'var(--elevated)',
                            borderColor: 'var(--border)',
                            color: copiedKey === key ? 'var(--accent)' : 'var(--muted)',
                          }}
                        >
                          <Copy className="h-3 w-3" />
                          <span>{copiedKey === key ? 'Copied' : 'Copy'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (editingNoteKey === key) {
                              setEditingNoteKey(null);
                            } else {
                              setEditingNoteKey(key);
                              setNoteDraft(quranState.ayahNotes?.[key] ?? '');
                            }
                          }}
                          className="inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[10px] font-semibold"
                          style={{
                            backgroundColor: quranState.ayahNotes?.[key]
                              ? 'var(--accent-soft)'
                              : 'var(--elevated)',
                            borderColor: quranState.ayahNotes?.[key]
                              ? 'var(--accent)'
                              : 'var(--border)',
                            color: quranState.ayahNotes?.[key]
                              ? 'var(--accent)'
                              : 'var(--muted)',
                          }}
                        >
                          <StickyNote className="h-3 w-3" />
                          <span>{quranState.ayahNotes?.[key] ? 'Note' : '+Note'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => commitKhatamRange(activeSurahNum, 1, ayahNum, true)}
                          className="tap-press inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[10px] font-semibold"
                          style={{
                            backgroundColor: 'var(--elevated)',
                            borderColor: 'var(--border)',
                            color: 'var(--muted)',
                          }}
                        >
                          <span>Up to here</span>
                        </button>
                      </div>

                      {isBookmarked && (
                        <div className="flex items-center gap-1">
                          {(['Favorite', 'Memorize', 'Reflect'] as const).map((t) => {
                            const bEntry = quranState.bookmarks.find(
                              (b) => b.surah === activeSurahNum && b.ayah === ayahNum,
                            );
                            const active = (bEntry?.tag ?? 'Favorite') === t;
                            return (
                              <button
                                key={t}
                                type="button"
                                onClick={() =>
                                  void handleSetBookmarkTag(activeSurahNum, ayahNum, t)
                                }
                                className="rounded-md border px-1.5 py-0.5 text-[9px] font-semibold"
                                style={{
                                  backgroundColor: active
                                    ? 'var(--accent-soft)'
                                    : 'transparent',
                                  borderColor: active
                                    ? 'var(--accent)'
                                    : 'var(--border)',
                                  color: active ? 'var(--accent)' : 'var(--muted)',
                                }}
                              >
                                {t}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {quranState.ayahNotes?.[key] && editingNoteKey !== key && (
                      <p
                        className="mt-2 rounded-lg border px-2.5 py-1.5 text-[11px] italic"
                        style={{
                          backgroundColor: 'var(--elevated)',
                          borderColor: 'var(--border)',
                          color: 'var(--text)',
                        }}
                      >
                        📝 {quranState.ayahNotes[key]}
                      </p>
                    )}

                    {editingNoteKey === key && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="mt-2 flex gap-1.5"
                      >
                        <input
                          type="text"
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder="Private reflection note for this Ayah…"
                          className="min-h-[34px] flex-1 rounded-lg border px-2.5 text-xs outline-none"
                          style={{
                            backgroundColor: 'var(--elevated)',
                            borderColor: 'var(--border)',
                            color: 'var(--text)',
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => void handleSaveAyahNote(key, noteDraft)}
                          className="min-h-[34px] rounded-lg px-3 text-[11px] font-bold"
                          style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
                        >
                          Save
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              {renderLimit < surahContent.ar.length && (
                <button
                  type="button"
                  onClick={() => setRenderLimit((l) => l + 40)}
                  className="tap-press flex min-h-[44px] w-full items-center justify-center rounded-2xl text-xs font-bold"
                  style={{ backgroundColor: 'var(--elevated)', color: 'var(--accent)' }}
                >
                  Load more ayahs ({renderLimit} / {surahContent.ar.length})
                </button>
              )}
            </div>
          )}

          {/* Previous / Next Surah Footer */}
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={activeSurahNum <= 1}
              onClick={() => void openSurah(activeSurahNum - 1, 1)}
              className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border px-3 text-xs font-semibold disabled:opacity-40"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Previous Surah</span>
            </button>
            <button
              type="button"
              disabled={activeSurahNum >= 114}
              onClick={() => void openSurah(activeSurahNum + 1, 1)}
              className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border px-3 text-xs font-semibold disabled:opacity-40"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              <span>Next Surah</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Persistent Single-Instance Floating Audio Bar + Unified Opaque Bottom Sheet */}
        {surahMeta && (
          <div
            className={`${
              immersive ? 'fixed inset-x-0 bottom-0' : 'sticky bottom-0'
            } z-30 mx-auto max-w-md px-3 pb-2 pointer-events-none`}
          >
            <QuranAudioBar
              reciterId={settings.quranReciterId ?? DEFAULT_RECITER_ID}
              onReciterChange={(id) => {
                void updateSettings({ quranReciterId: id });
                setAudioTick((t) => t + 1);
              }}
              surahNumber={activeSurahNum}
              surahTitle={surahMeta.englishName}
              totalAyahs={surahMeta.numberOfAyahs}
              activeAyah={activeAudioAyah}
              autoScroll={autoScroll}
              onToggleAutoScroll={() => setAutoScroll((prev) => !prev)}
              onPlayingStateChange={setIsAudioPlaying}
              onAyahChange={(ayah, isAutoAdvance) => {
                setActiveAudioAyah(ayah);
                void handleSetLastRead(activeSurahNum, ayah, isAutoAdvance);
                if (isAutoAdvance && settings.quranAutoMarkOnAudio && ayah > 1) {
                  commitKhatamRange(activeSurahNum, ayah - 1, ayah - 1, true);
                }
                if (autoScroll && isAutoAdvance) {
                  setRenderLimit((prev) => Math.max(prev, ayah + 16));
                  window.setTimeout(() => scrollAyahIntoCleanView(ayah), 80);
                }
              }}
              onSurahEnd={() => {
                if (settings.quranAutoMarkOnAudio && surahMeta) {
                  commitKhatamRange(
                    activeSurahNum,
                    surahMeta.numberOfAyahs,
                    surahMeta.numberOfAyahs,
                    true,
                  );
                }
              }}
              onNextSurah={
                activeSurahNum < 114
                  ? () => void openSurah(activeSurahNum + 1, 1)
                  : undefined
              }
              onDownloadedChange={() => setAudioTick((t) => t + 1)}
              sheetOpen={audioSheetOpen}
              miniVisible={showChrome}
              playRequest={playRequest}
              onOpenSheet={() => {
                setSettingsSheetOpen(false);
                setAudioSheetOpen(true);
              }}
              onCloseSheet={() => setAudioSheetOpen(false)}
            />
          </div>
        )}

        {/* Aa Reading Settings Bottom Sheet */}
        {settingsSheetOpen && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            onClick={() => setSettingsSheetOpen(false)}
          >
            <div
              className="immersion-bottom w-full max-w-md space-y-3.5 rounded-3xl border p-4 shadow-2xl"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--accent)',
                color: 'var(--text)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold">Reading Settings</p>
                <button
                  type="button"
                  onClick={() => setSettingsSheetOpen(false)}
                  aria-label="Close settings"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border"
                  style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--muted)' }}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Translation Mode (hidden in Recite mode — Recite is pure Arabic Mushaf flow) */}
              {experienceMode === 'read' && (
                <div>
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                    Translation
                  </p>
                  <div className="grid grid-cols-3 gap-1 rounded-xl border p-1" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
                    {(
                      [
                        { id: 'english', label: 'English' },
                        { id: 'simple', label: 'Simple' },
                        { id: 'arabic', label: 'Arabic' },
                      ] as const
                    ).map((mode) => {
                      const active = readerMode === mode.id;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => setReaderMode(mode.id)}
                          className="min-h-[36px] rounded-lg text-[11px] font-semibold"
                          style={{
                            backgroundColor: active ? 'var(--accent)' : 'transparent',
                            color: active ? 'var(--bg)' : 'var(--muted)',
                          }}
                        >
                          {mode.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Theme */}
              <div>
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                  Theme
                </p>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['light', 'sepia', 'midnight-gold', 'amoled'] as AppTheme[]).map((t) => {
                    const active = readerTheme === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setReaderTheme(t)}
                        className="min-h-[36px] rounded-xl border text-[11px] font-semibold"
                        style={{
                          backgroundColor: active ? 'var(--accent-soft)' : 'var(--elevated)',
                          borderColor: active ? 'var(--accent)' : 'var(--border)',
                          color: active ? 'var(--accent)' : 'var(--muted)',
                        }}
                      >
                        {t === 'amoled'
                          ? 'AMOLED'
                          : t === 'light'
                            ? 'Paper'
                            : t === 'midnight-gold'
                              ? 'Gold'
                              : 'Sepia'}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Font Size + Auto-Scroll */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                    Arabic Size ({arabicFontSize})
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setArabicFontSize((s) => Math.max(20, s - 2))}
                      className="flex h-9 flex-1 items-center justify-center rounded-xl border"
                      style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setArabicFontSize((s) => Math.min(40, s + 2))}
                      className="flex h-9 flex-1 items-center justify-center rounded-xl border"
                      style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                    Auto-Scroll ({autoScrollSpeed === 0 ? 'Off' : `${autoScrollSpeed}x`})
                  </p>
                  <input
                    type="range"
                    min={0}
                    max={5}
                    step={1}
                    value={autoScrollSpeed}
                    onChange={(e) => setAutoScrollSpeed(Number(e.target.value))}
                    className="mt-2 h-2 w-full accent-emerald-500"
                  />
                </div>
              </div>

              {/* Hifz Mode */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setHifzMode((prev) => !prev);
                    setRevealedAyahs(new Set());
                  }}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold"
                  style={{
                    backgroundColor: hifzMode ? 'var(--accent)' : 'var(--elevated)',
                    borderColor: hifzMode ? 'transparent' : 'var(--border)',
                    color: hifzMode ? 'var(--bg)' : 'var(--text)',
                  }}
                >
                  {hifzMode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  <span>Hifz Mode</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleMemorizedSurah(activeSurahNum)}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold"
                  style={{
                    backgroundColor: isSurahMemorized ? 'var(--accent-soft)' : 'var(--elevated)',
                    borderColor: isSurahMemorized ? 'var(--accent)' : 'var(--border)',
                    color: isSurahMemorized ? 'var(--accent)' : 'var(--text)',
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{isSurahMemorized ? 'Memorized' : 'Mark Hifz'}</span>
                </button>
              </div>

              {/* Audio Follow-Along Auto-Mark Toggle */}
              <div
                className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs"
                style={{ backgroundColor: 'var(--elevated)' }}
              >
                <span className="font-medium">Auto-mark complete on audio finish</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(settings.quranAutoMarkOnAudio)}
                  onClick={() =>
                    void updateSettings({
                      quranAutoMarkOnAudio: !settings.quranAutoMarkOnAudio,
                    })
                  }
                  className="relative h-6 w-11 shrink-0 rounded-full p-0.5 transition-colors"
                  style={{
                    backgroundColor: settings.quranAutoMarkOnAudio
                      ? 'var(--accent)'
                      : 'var(--border)',
                  }}
                >
                  <span
                    className="block h-5 w-5 rounded-full bg-white shadow transition-transform"
                    style={{
                      transform: settings.quranAutoMarkOnAudio
                        ? 'translateX(20px)'
                        : 'translateX(0px)',
                    }}
                  />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ---------------- INDEX VIEW ----------------
  const lastMeta = meta?.surahs[(quranState.lastSurah ?? 1) - 1];
  const todayAyahsRead =
    quranState.lastReadDate === getLocalDateKey() ? quranState.ayahsReadToday : 0;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-4 pb-8">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Offline Quran</h1>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            114 Surahs · Unified Khatam Engine
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setOfflineSheetOpen(true)}
            aria-label="Offline Downloads"
            className="tap-press flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
            style={{
              backgroundColor: 'var(--surface)',
              border: '1px solid var(--hairline, var(--border))',
              color: 'var(--accent)',
            }}
          >
            <CloudDownload className="h-4 w-4" />
          </button>
          <div
            className="inline-grid grid-cols-2 rounded-xl p-1"
            style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--hairline, var(--border))' }}
            role="tablist"
            aria-label="Default Quran mode"
          >
            {(['recite', 'read'] as const).map((m) => {
              const active = experienceMode === m;
              return (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => switchExperienceMode(m)}
                  className="rounded-lg px-2.5 py-1 text-[11px] font-bold capitalize transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'transparent',
                    color: active ? 'var(--bg)' : 'var(--muted)',
                  }}
                >
                  {m}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Continue Reading Hero Card */}
      <button
        type="button"
        onClick={() => void openSurah(quranState.lastSurah ?? 1, quranState.lastAyah ?? 1)}
        className="flex min-h-[76px] w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--accent)',
        }}
      >
        <div className="flex items-center gap-3">
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
          >
            <BookOpen className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--accent)' }}>
              Continue Reading
            </p>
            <p className="text-sm font-bold">
              {lastMeta ? `${lastMeta.number}. ${lastMeta.englishName}` : `Surah ${quranState.lastSurah}`} · Ayah {quranState.lastAyah}
            </p>
            <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
              {todayAyahsRead > 0 ? `${todayAyahsRead} marked today · ` : ''}
              Reader theme: {settings.quranTheme}
            </p>
          </div>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
      </button>

      {/* Sub-tabs */}
      <div
        className="grid grid-cols-3 gap-1 rounded-xl border p-1"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
        }}
      >
        {(
          [
            { id: 'surahs', label: 'Surahs' },
            { id: 'khatm', label: `Khatm (${khatamStats.completedJuzCount}/30)` },
            { id: 'bookmarks', label: `Bookmarks (${quranState.bookmarks.length})` },
          ] as const
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (tab.id === 'khatm') {
                  setKhatamSheetOpen(true);
                } else {
                  setSubTab(tab.id);
                }
              }}
              aria-pressed={active}
              className="min-h-[38px] rounded-lg px-1 text-[11px] font-semibold transition-colors"
              style={{
                backgroundColor: active ? 'var(--accent)' : 'transparent',
                color: active ? 'var(--bg)' : 'var(--muted)',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* SURAHS LIST */}
      {subTab === 'surahs' && (
        <div className="space-y-3">
          {/* Daily / 20-Day Ayah Goal Tracker (toggled in Settings) */}
          {settings.showDailyReadingGoal !== false && (
            <div
              className="flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold">
                    {(quranState.dailyAyahGoal ?? 20) === 312
                      ? '20-Day Reader Goal'
                      : 'Daily Reading Goal'}
                  </span>
                  <span className="tabular-nums font-bold" style={{ color: 'var(--accent)' }}>
                    {todayAyahsRead} / {quranState.dailyAyahGoal ?? 20} ayahs
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--elevated)' }}>
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.min(100, Math.round((todayAyahsRead / Math.max(1, quranState.dailyAyahGoal ?? 20)) * 100))}%`,
                      backgroundColor: 'var(--accent)',
                    }}
                  />
                </div>
              </div>
              <select
                value={quranState.dailyAyahGoal ?? 20}
                onChange={async (e) => {
                  const row = await ensureQuranStateRow();
                  await db.quranState.put({ ...row, dailyAyahGoal: Number(e.target.value) });
                }}
                aria-label="Daily ayah goal"
                className="rounded-lg border px-1.5 py-1 text-[10px] font-semibold outline-none"
                style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                {[10, 20, 30, 50, 100, 312].map((g) => (
                  <option key={g} value={g}>{g === 312 ? '20-Day' : `${g}/d`}</option>
                ))}
              </select>
            </div>
          )}

          {/* Unified Search + Quick Jump (e.g. 2:255) + Keyword Toggle */}
          <div className="flex gap-1.5">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
                style={{ color: 'var(--muted)' }}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && /^\d{1,3}\s*[:.]\s*\d{1,3}$/.test(searchQuery.trim())) {
                    void handleQuickJump(searchQuery);
                  }
                }}
                placeholder={keywordMode ? 'Search ayahs or jump (2:255)…' : 'Search Surah or jump (2:255)…'}
                className="min-h-[42px] w-full rounded-xl border pl-9 pr-3 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              />
            </div>
            {/^\d{1,3}\s*[:.]\s*\d{1,3}$/.test(searchQuery.trim()) ? (
              <button
                type="button"
                onClick={() => void handleQuickJump(searchQuery)}
                className="min-h-[42px] shrink-0 rounded-xl px-3 text-[11px] font-bold"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
              >
                Go
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleEnableKeywordSearch()}
                className="min-h-[42px] shrink-0 rounded-xl border px-2.5 text-[10px] font-bold"
                style={{
                  backgroundColor: keywordMode ? 'var(--accent)' : 'var(--surface)',
                  borderColor: keywordMode ? 'transparent' : 'var(--border)',
                  color: keywordMode ? 'var(--bg)' : 'var(--muted)',
                }}
              >
                {keywordMode ? 'Ayahs' : 'Surahs'}
              </button>
            )}
          </div>

          {/* Offline Keyword Search Results across 6,236 ayahs */}
          {keywordMode && searchQuery.trim().length >= 3 && fullData && (
            <div className="space-y-2">
              {(() => {
                const q = searchQuery.trim().toLowerCase();
                const hits: { sNum: number; sName: string; aNum: number; en: string; ar: string }[] = [];
                for (let sIdx = 0; sIdx < fullData.surahs.length && hits.length < 25; sIdx += 1) {
                  const sc = fullData.surahs[sIdx];
                  const sm = meta?.surahs[sIdx];
                  for (let aIdx = 0; aIdx < sc.en.length && hits.length < 25; aIdx += 1) {
                    if (sc.en[aIdx].toLowerCase().includes(q) || sc.ar[aIdx].includes(searchQuery.trim())) {
                      hits.push({
                        sNum: sIdx + 1,
                        sName: sm?.englishName ?? `Surah ${sIdx + 1}`,
                        aNum: aIdx + 1,
                        en: sc.en[aIdx],
                        ar: sc.ar[aIdx],
                      });
                    }
                  }
                }
                if (hits.length === 0) {
                  return (
                    <p className="py-4 text-center text-xs" style={{ color: 'var(--muted)' }}>
                      No matching ayahs found offline.
                    </p>
                  );
                }
                return hits.map((h) => (
                  <button
                    key={`${h.sNum}:${h.aNum}`}
                    type="button"
                    onClick={() => void openSurah(h.sNum, h.aNum)}
                    className="w-full rounded-xl border p-3 text-left"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                  >
                    <p className="text-[11px] font-bold" style={{ color: 'var(--accent)' }}>
                      {h.sName} · {h.sNum}:{h.aNum}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed" style={{ color: 'var(--text)' }}>
                      {h.en}
                    </p>
                  </button>
                ));
              })()}
            </div>
          )}

          {!meta ? (
            <p className="py-6 text-center text-xs" style={{ color: 'var(--muted)' }}>
              Loading Surahs…
            </p>
          ) : (
            <div className="space-y-2">
              {(() => {
                const selectedReciterId = settings.quranReciterId ?? DEFAULT_RECITER_ID;
                const downloadedAudioMap =
                  audioTick >= 0 && globalDownloads.revision >= 0
                    ? getDownloadedSurahsForReciter(selectedReciterId)
                    : new Map();
                const savedSubSet =
                  subTick >= 0 && globalDownloads.revision >= 0
                    ? getSavedSubtitlesSet()
                    : new Set<number>();

                return filteredSurahs.map((surah) => {
                  const isMem = memorizedSurahSet.has(surah.number);
                  const isAudioSaved = downloadedAudioMap.has(surah.number);
                  const isSubSaved = savedSubSet.has(surah.number);
                  const audioProg = rowAudioPct[surah.number];
                  const subProg = rowSubPct[surah.number];

                  return (
                    <div
                      key={surah.number}
                      role="button"
                      tabIndex={0}
                      onClick={() => void openSurah(surah.number, 1)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          void openSurah(surah.number, 1);
                        }
                      }}
                      className="tap-press flex min-h-[60px] w-full cursor-pointer items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left"
                      style={{
                        backgroundColor: 'var(--surface)',
                        borderColor: isMem ? 'var(--accent)' : 'var(--hairline, var(--border))',
                      }}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold tabular-nums"
                          style={{
                            backgroundColor: isMem ? 'var(--accent)' : 'var(--elevated)',
                            color: isMem ? 'var(--bg)' : 'var(--accent)',
                          }}
                        >
                          {surah.number}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">
                            {surah.englishName}
                            {isMem && (
                              <span
                                className="ml-1.5 text-[10px] font-semibold"
                                style={{ color: 'var(--accent)' }}
                              >
                                ✓ Hifz
                              </span>
                            )}
                          </p>
                          <p className="truncate text-[11px]" style={{ color: 'var(--muted)' }}>
                            {surah.englishNameTranslation} · {surah.numberOfAyahs} ayahs
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className="arabic-text text-lg font-semibold"
                          style={{ color: 'var(--accent)', lineHeight: 1.35 }}
                        >
                          {surah.name.replace(/^سُورَةُ\s+/u, '')}
                        </span>
                        <div className="flex flex-col items-center gap-1">
                          <button
                            type="button"
                            aria-label={isAudioSaved ? 'Audio saved offline' : 'Download audio offline'}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!isAudioSaved) void handleRowAudioDownload(surah);
                            }}
                            className="flex h-6 w-6 items-center justify-center rounded-full"
                            style={{ color: isAudioSaved ? 'var(--accent)' : 'var(--muted)' }}
                          >
                            {audioProg !== undefined ? (
                              <svg viewBox="0 0 24 24" className="h-4 w-4 -rotate-90">
                                <circle cx="12" cy="12" r="9" fill="none" stroke="var(--border)" strokeWidth="2.5" />
                                <circle
                                  cx="12"
                                  cy="12"
                                  r="9"
                                  fill="none"
                                  stroke="var(--accent)"
                                  strokeWidth="2.5"
                                  strokeDasharray={56.5}
                                  strokeDashoffset={56.5 - (56.5 * audioProg) / 100}
                                />
                              </svg>
                            ) : isAudioSaved ? (
                              <CheckCircle2 className="h-4 w-4" />
                            ) : (
                              <Headphones className="h-4 w-4 opacity-75" />
                            )}
                          </button>
                          <button
                            type="button"
                            aria-label={isSubSaved ? 'Subtitles saved offline' : 'Download subtitles offline'}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!isSubSaved) void handleRowSubtitleDownload(surah);
                            }}
                            className="flex h-6 w-6 items-center justify-center rounded-full"
                            style={{ color: isSubSaved ? 'var(--accent)' : 'var(--muted)' }}
                          >
                            {subProg !== undefined ? (
                              <svg viewBox="0 0 24 24" className="h-4 w-4 -rotate-90">
                                <circle cx="12" cy="12" r="9" fill="none" stroke="var(--border)" strokeWidth="2.5" />
                                <circle
                                  cx="12"
                                  cy="12"
                                  r="9"
                                  fill="none"
                                  stroke="var(--accent)"
                                  strokeWidth="2.5"
                                  strokeDasharray={56.5}
                                  strokeDashoffset={56.5 - (56.5 * subProg) / 100}
                                />
                              </svg>
                            ) : isSubSaved ? (
                              <CheckCircle2 className="h-4 w-4" />
                            ) : (
                              <Captions className="h-4 w-4 opacity-75" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          )}
        </div>
      )}

      {/* BOOKMARKS */}
      {subTab === 'bookmarks' && (
        <div className="space-y-2">
          {quranState.bookmarks.length === 0 ? (
            <div
              className="rounded-2xl border border-dashed px-4 py-8 text-center text-xs"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--muted)',
              }}
            >
              No ayah bookmarks yet. Tap the bookmark icon while reading any Surah.
            </div>
          ) : (
            quranState.bookmarks.map((bm) => (
              <div
                key={`${bm.surah}:${bm.ayah}`}
                className="flex items-center justify-between gap-2 rounded-2xl border p-3"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                }}
              >
                <button
                  type="button"
                  onClick={() => void openSurah(bm.surah, bm.ayah)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate text-sm font-semibold">
                    {bm.label ?? `Surah ${bm.surah}`} · Ayah {bm.ayah}
                  </p>
                  <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                    Saved {bm.createdAt}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleBookmark(bm.surah, bm.ayah, bm.label ?? '')}
                  aria-label="Remove bookmark"
                  className="tap-target flex items-center justify-center rounded-xl"
                  style={{ color: 'var(--danger)' }}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* Offline Downloads Manager Bottom Sheet */}
      <BottomSheet
        open={offlineSheetOpen}
        onClose={() => setOfflineSheetOpen(false)}
        title="Offline Downloads"
        subtitle="Permanent audio, subtitles & sync data"
      >
        <OfflineDownloadsPanel
          reciterId={settings.quranReciterId ?? DEFAULT_RECITER_ID}
          onReciterChange={(next) => void updateSettings({ quranReciterId: next })}
          onChanged={() => {
            setAudioTick((t) => t + 1);
            setSubTick((t) => t + 1);
          }}
        />
      </BottomSheet>

      {offlineToast && (
        <div
          role="status"
          className="safe-bottom fixed inset-x-0 bottom-20 z-[80] flex justify-center px-4 pointer-events-none"
        >
          <span
            className="rounded-full border px-4 py-2 text-xs font-semibold shadow-lg"
            style={{
              backgroundColor: 'var(--elevated)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            {offlineToast}
          </span>
        </div>
      )}

      {/* Unified Swipeable Khatam Sheet */}
      <KhatamSheet
        open={khatamSheetOpen}
        onClose={() => setKhatamSheetOpen(false)}
        khatam={khatamState}
        stats={khatamStats}
        dailyGoal={quranState.dailyAyahGoal ?? 20}
        onResumeKhatam={() =>
          void openSurah(quranState.lastSurah ?? 1, quranState.lastAyah ?? 1)
        }
        onCompleteAndStartNew={() => void handleCompleteKhatamUnified()}
        onResetKhatam={() => void handleResetKhatamUnified()}
        onJumpToJuz={handleJumpToJuz}
      />
    </div>
  );
}
