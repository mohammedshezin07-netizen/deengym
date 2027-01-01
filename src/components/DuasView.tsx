import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Heart,
  Info,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sun,
  Sunset,
  Trash2,
  X,
} from 'lucide-react';
import { db, updateSettings, type PersonalDua, type SpiritualLog } from '../db/database';
import { getLocalDateKey } from '../utils/dates';
import { registerBackHandler } from '../utils/backStack';
import { triggerLightHaptic, triggerSuccessHaptic } from '../utils/haptics';
import { scoreFuzzyMatch } from '../utils/fuzzySearch';
import {
  loadHisnDuas,
  loadQuranFull,
  loadQuranMeta,
  type DuaItem,
  type HisnDuasFile,
  type QuranFullFile,
  type QuranMetaFile,
} from '../utils/offlineData';
import { MoodSupportSection } from './MoodSupportSection';

type DuasSubTab = 'adhkar' | 'library' | 'mood' | 'personal' | 'tasbih';
type AdhkarPeriod = 'morning' | 'evening';
type TasbihPresetId = 'fatimah' | 'istighfar' | 'salawat' | 'custom';

const PERSONAL_CATEGORIES = ['General', 'Deen', 'Family', 'Rizq', 'Health', 'Forgiveness'];

const FATIMAH_PHASES = [
  { label: 'SubhanAllah', arabic: 'سُبْحَانَ اللَّهِ', target: 33 },
  { label: 'Alhamdulillah', arabic: 'الْحَمْدُ لِلَّهِ', target: 33 },
  { label: 'Allahu Akbar', arabic: 'اللَّهُ أَكْبَرُ', target: 34 },
] as const;

async function ensureSpiritualLog(dateKey: string): Promise<SpiritualLog> {
  const existing = await db.spiritualLogs.get(dateKey);
  if (existing) return existing;
  const fresh: SpiritualLog = {
    date: dateKey,
    morningAdhkar: false,
    eveningAdhkar: false,
    tasbihTotal: 0,
    salawatTotal: 0,
    muhasabahNote: '',
    shukrLine: '',
    morningCounts: {},
    eveningCounts: {},
    tasbihByPreset: {},
  };
  await db.spiritualLogs.put(fresh);
  return fresh;
}

interface DuasViewProps {
  initialCategoryId?: string | null;
  onCategoryConsumed?: () => void;
}

export function DuasView({ initialCategoryId = null, onCategoryConsumed }: DuasViewProps = {}) {
  const todayKey = getLocalDateKey();
  const [subTab, setSubTab] = useState<DuasSubTab>('adhkar');

  // Offline datasets
  const [duasData, setDuasData] = useState<HisnDuasFile | null>(null);
  const [quranData, setQuranData] = useState<QuranFullFile | null>(null);
  const [quranMeta, setQuranMeta] = useState<QuranMetaFile | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Adhkar state
  const [adhkarPeriod, setAdhkarPeriod] = useState<AdhkarPeriod>(() => {
    const hour = new Date().getHours();
    return hour >= 15 || hour < 3 ? 'evening' : 'morning';
  });

  // Library state
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [duaSearch, setDuaSearch] = useState('');

  useEffect(() => {
    if (!initialCategoryId) return;
    setSubTab('library');
    setSelectedCategoryId(initialCategoryId);
    onCategoryConsumed?.();
  }, [initialCategoryId, onCategoryConsumed]);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [infoDua, setInfoDua] = useState<DuaItem | null>(null);
  useEffect(() => {
    if (!infoDua) return;
    return registerBackHandler(4, () => setInfoDua(null));
  }, [infoDua]);
  const settingsRow = useLiveQuery(() => db.settings.get('default'));
  const favDuaSet = useMemo(
    () => new Set(settingsRow?.favoriteDuaIds ?? []),
    [settingsRow?.favoriteDuaIds],
  );

  const toggleFavoriteDua = async (id: string) => {
    const next = new Set(settingsRow?.favoriteDuaIds ?? []);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    await updateSettings({ favoriteDuaIds: Array.from(next) });
    void triggerLightHaptic();
  };

  // Personal duas state
  const [pTitle, setPTitle] = useState('');
  const [pBody, setPBody] = useState('');
  const [pCategory, setPCategory] = useState('General');
  const [editingDuaId, setEditingDuaId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editBody, setEditBody] = useState('');
  const [editCategory, setEditCategory] = useState('General');

  // Tasbih state
  const [preset, setPreset] = useState<TasbihPresetId>('fatimah');
  const [customTarget, setCustomTarget] = useState(33);
  const [sessionCount, setSessionCount] = useState(0);
  const [fatimahPhaseIdx, setFatimahPhaseIdx] = useState(0);

  // Dexie live queries
  const todayLog = useLiveQuery(() => db.spiritualLogs.get(todayKey), [todayKey]);
  const personalDuas = useLiveQuery(() => db.personalDuas.toArray(), []) ?? [];

  // Load verified Hisn al-Muslim dataset once
  useEffect(() => {
    let active = true;
    loadHisnDuas()
      .then((data) => {
        if (active) setDuasData(data);
      })
      .catch((err: unknown) => {
        if (active) setLoadError(err instanceof Error ? err.message : 'Failed to load Duas data.');
      });
    return () => {
      active = false;
    };
  }, []);

  // Load verified Quran dataset lazily when Mood tab is opened
  useEffect(() => {
    if (subTab !== 'mood') return;
    let active = true;
    if (!quranData) {
      loadQuranFull()
        .then((d) => {
          if (active) setQuranData(d);
        })
        .catch(() => {});
    }
    if (!quranMeta) {
      loadQuranMeta()
        .then((m) => {
          if (active) setQuranMeta(m);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [subTab, quranData, quranMeta]);

  const duasById = useMemo(() => {
    const map = new Map<string, DuaItem>();
    if (!duasData) return map;
    for (const cat of duasData.categories) {
      for (const dua of cat.duas) {
        map.set(dua.id, dua);
      }
    }
    return map;
  }, [duasData]);

  // Adhkar tap handler (auto-resets daily because stored under todayKey in Dexie)
  const activeAdhkarList =
    adhkarPeriod === 'morning'
      ? (duasData?.morningAdhkar ?? [])
      : (duasData?.eveningAdhkar ?? []);

  const currentCounts =
    adhkarPeriod === 'morning'
      ? (todayLog?.morningCounts ?? {})
      : (todayLog?.eveningCounts ?? {});

  const adhkarCompletedCount = activeAdhkarList.filter(
    (item) => (currentCounts[item.id] ?? 0) >= item.targetCount,
  ).length;

  const adhkarProgressPct =
    activeAdhkarList.length > 0
      ? Math.round((adhkarCompletedCount / activeAdhkarList.length) * 100)
      : 0;

  const handleTapAdhkar = async (item: DuaItem) => {
    const current = currentCounts[item.id] ?? 0;
    if (current >= item.targetCount) return;

    const next = current + 1;
    const row = await ensureSpiritualLog(todayKey);
    const field = adhkarPeriod === 'morning' ? 'morningCounts' : 'eveningCounts';
    const nextMap = { ...(row[field] ?? {}), [item.id]: next };
    const allDone =
      activeAdhkarList.length > 0 &&
      activeAdhkarList.every((d) => (nextMap[d.id] ?? 0) >= d.targetCount);

    await db.spiritualLogs.put({
      ...row,
      [field]: nextMap,
      morningAdhkar: adhkarPeriod === 'morning' ? allDone : row.morningAdhkar,
      eveningAdhkar: adhkarPeriod === 'evening' ? allDone : row.eveningAdhkar,
    });

    if (next >= item.targetCount) {
      void triggerSuccessHaptic();
    } else {
      void triggerLightHaptic();
    }
  };

  const handleResetAdhkarItem = async (itemId: string) => {
    const row = await ensureSpiritualLog(todayKey);
    const field = adhkarPeriod === 'morning' ? 'morningCounts' : 'eveningCounts';
    const nextMap = { ...(row[field] ?? {}) };
    delete nextMap[itemId];
    await db.spiritualLogs.put({
      ...row,
      [field]: nextMap,
      morningAdhkar: adhkarPeriod === 'morning' ? false : row.morningAdhkar,
      eveningAdhkar: adhkarPeriod === 'evening' ? false : row.eveningAdhkar,
    });
  };

  // Library filtering (typo-tolerant fuzzy + Islamic alias search)
  const filteredCategories = useMemo(() => {
    if (!duasData) return [];
    const q = duaSearch.trim();
    if (!q) return duasData.categories;
    return duasData.categories
      .map((cat) => {
        const catScore = scoreFuzzyMatch(q, cat.name, cat.segment).score;
        let bestDuaScore = 0;
        for (const d of cat.duas) {
          const s = scoreFuzzyMatch(
            q,
            d.title,
            `${d.translation} ${d.transliteration} ${d.benefits ?? ''} ${d.reference ?? ''}`,
          ).score;
          if (s > bestDuaScore) bestDuaScore = s;
        }
        return { cat, score: Math.max(catScore, bestDuaScore) };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.cat);
  }, [duasData, duaSearch]);

  const activeCategory = useMemo(
    () => duasData?.categories.find((c) => c.id === selectedCategoryId) ?? null,
    [duasData, selectedCategoryId],
  );

  // Personal Duas CRUD
  const handleAddPersonalDua = async (event: FormEvent) => {
    event.preventDefault();
    const title = pTitle.trim();
    const body = pBody.trim();
    if (!title && !body) return;
    await db.personalDuas.add({
      title: title || 'Personal Dua',
      body,
      category: pCategory,
      answered: false,
      answeredAt: null,
      createdAt: todayKey,
    });
    setPTitle('');
    setPBody('');
    setPCategory('General');
  };

  const handleToggleAnswered = async (dua: PersonalDua) => {
    if (dua.id === undefined) return;
    const nextAnswered = !dua.answered;
    await db.personalDuas.update(dua.id, {
      answered: nextAnswered,
      answeredAt: nextAnswered ? todayKey : null,
    });
  };

  const handleSavePersonalEdit = async (id: number) => {
    if (!editTitle.trim() && !editBody.trim()) return;
    await db.personalDuas.update(id, {
      title: editTitle.trim() || 'Personal Dua',
      body: editBody.trim(),
      category: editCategory,
    });
    setEditingDuaId(null);
  };

  const handleDeletePersonal = async (id: number) => {
    await db.personalDuas.delete(id);
  };

  // Tasbih handlers
  const activeTasbihInfo = useMemo(() => {
    if (preset === 'fatimah') {
      const phase = FATIMAH_PHASES[fatimahPhaseIdx];
      return {
        label: phase.label,
        arabic: phase.arabic,
        target: phase.target,
      };
    }
    if (preset === 'istighfar') {
      return {
        label: 'Istighfar',
        arabic: 'أَسْتَغْفِرُ اللَّهَ',
        target: 100,
      };
    }
    if (preset === 'salawat') {
      return {
        label: 'Salawat',
        arabic: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ',
        target: 100,
      };
    }
    return {
      label: 'Custom Dhikr',
      arabic: 'ذِكْرُ اللَّهِ',
      target: Math.max(1, customTarget),
    };
  }, [preset, fatimahPhaseIdx, customTarget]);

  const handleSwitchPreset = (nextPreset: TasbihPresetId) => {
    setPreset(nextPreset);
    setSessionCount(0);
    setFatimahPhaseIdx(0);
  };

  const handleTasbihTap = async () => {
    const nextCount = sessionCount + 1;
    const hitTarget = nextCount >= activeTasbihInfo.target;

    if (hitTarget) {
      void triggerSuccessHaptic();
      if (preset === 'fatimah') {
        if (fatimahPhaseIdx < FATIMAH_PHASES.length - 1) {
          setFatimahPhaseIdx((prev) => prev + 1);
          setSessionCount(0);
        } else {
          setFatimahPhaseIdx(0);
          setSessionCount(0);
        }
      } else {
        setSessionCount(nextCount);
      }
    } else {
      void triggerLightHaptic();
      setSessionCount(nextCount);
    }

    const row = await ensureSpiritualLog(todayKey);
    const byPreset = { ...(row.tasbihByPreset ?? {}) };
    byPreset[preset] = (byPreset[preset] ?? 0) + 1;
    await db.spiritualLogs.put({
      ...row,
      tasbihTotal: (row.tasbihTotal ?? 0) + 1,
      salawatTotal:
        preset === 'salawat' ? (row.salawatTotal ?? 0) + 1 : (row.salawatTotal ?? 0),
      tasbihByPreset: byPreset,
    });
  };

  if (loadError) {
    return (
      <div className="mx-auto max-w-md px-4 py-8 text-center text-xs" style={{ color: 'var(--danger)' }}>
        <p className="font-semibold">Offline Duas Data Error</p>
        <p className="mt-1" style={{ color: 'var(--muted)' }}>
          {loadError}
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-4 pb-8">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Duas &amp; Adhkar</h1>
        <p className="text-xs" style={{ color: 'var(--muted)' }}>
          Verified Hisn al-Muslim · Daily remembrance · Offline Tasbih
        </p>
      </div>

      {/* 5 Sub-Tabs */}
      <div
        className="grid grid-cols-5 gap-1 rounded-xl border p-1"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
        }}
      >
        {(
          [
            { id: 'adhkar', label: 'Adhkar' },
            { id: 'library', label: 'Duas' },
            { id: 'mood', label: 'Mood' },
            { id: 'personal', label: 'Mine' },
            { id: 'tasbih', label: 'Tasbih' },
          ] as const
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              aria-pressed={active}
              className="min-h-[36px] rounded-lg px-0.5 text-[11px] font-semibold transition-colors"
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

      {/* 1. MORNING & EVENING ADHKAR */}
      {subTab === 'adhkar' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setAdhkarPeriod('morning')}
              aria-pressed={adhkarPeriod === 'morning'}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold"
              style={{
                backgroundColor:
                  adhkarPeriod === 'morning' ? 'var(--accent)' : 'var(--surface)',
                borderColor: adhkarPeriod === 'morning' ? 'transparent' : 'var(--border)',
                color: adhkarPeriod === 'morning' ? 'var(--bg)' : 'var(--muted)',
              }}
            >
              <Sun className="h-4 w-4" />
              <span>Morning</span>
            </button>
            <button
              type="button"
              onClick={() => setAdhkarPeriod('evening')}
              aria-pressed={adhkarPeriod === 'evening'}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold"
              style={{
                backgroundColor:
                  adhkarPeriod === 'evening' ? 'var(--accent)' : 'var(--surface)',
                borderColor: adhkarPeriod === 'evening' ? 'transparent' : 'var(--border)',
                color: adhkarPeriod === 'evening' ? 'var(--bg)' : 'var(--muted)',
              }}
            >
              <Sunset className="h-4 w-4" />
              <span>Evening</span>
            </button>
          </div>

          {/* Daily Progress Card */}
          <div
            className="rounded-2xl border p-3.5"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
            }}
          >
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-semibold capitalize">
                {adhkarPeriod} Progress ({todayKey})
              </span>
              <span className="font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
                {adhkarCompletedCount}/{activeAdhkarList.length} ({adhkarProgressPct}%)
              </span>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full"
              style={{ backgroundColor: 'var(--elevated)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${adhkarProgressPct}%`,
                  backgroundColor: 'var(--accent)',
                }}
              />
            </div>
            <p className="mt-1.5 text-[10px]" style={{ color: 'var(--muted)' }}>
              Auto-resets every local midnight. Tap each card to count repetitions.
            </p>
          </div>

          {activeAdhkarList.map((item) => {
            const count = currentCounts[item.id] ?? 0;
            const done = count >= item.targetCount;
            return (
              <div
                key={item.id}
                className="rounded-2xl border p-4 transition-colors"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: done ? 'var(--accent)' : 'var(--border)',
                }}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span
                    className="rounded-md px-2 py-0.5 text-[10px] font-semibold"
                    style={{
                      backgroundColor: done ? 'var(--accent)' : 'var(--elevated)',
                      color: done ? 'var(--bg)' : 'var(--accent)',
                    }}
                  >
                    {done ? '✓ Completed' : `${count} / ${item.targetCount}×`}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {count > 0 && (
                      <button
                        type="button"
                        onClick={() => void handleResetAdhkarItem(item.id)}
                        aria-label="Reset count"
                        className="flex h-7 w-7 items-center justify-center rounded-lg"
                        style={{ color: 'var(--muted)' }}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void toggleFavoriteDua(item.id);
                      }}
                      aria-label="Favorite dua"
                      className="flex h-7 w-7 items-center justify-center rounded-lg"
                      style={{ color: favDuaSet.has(item.id) ? '#EF4444' : 'var(--muted)' }}
                    >
                      <Heart
                        className="h-3.5 w-3.5"
                        fill={favDuaSet.has(item.id) ? 'currentColor' : 'none'}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setInfoDua(item);
                      }}
                      aria-label="View meaning, source & virtue"
                      className="flex h-7 w-7 items-center justify-center rounded-lg border"
                      style={{
                        backgroundColor: 'var(--elevated)',
                        borderColor: 'var(--border)',
                        color: 'var(--accent)',
                      }}
                    >
                      <Info className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleTapAdhkar(item)}
                  className="w-full text-left"
                >
                  <p className="arabic-text text-right text-xl" style={{ color: 'var(--text)' }}>
                    {item.arabic}
                  </p>
                  {item.transliteration && (
                    <p
                      className="mt-2.5 text-xs italic leading-relaxed"
                      style={{ color: 'var(--accent)' }}
                    >
                      {item.transliteration}
                    </p>
                  )}
                  <p
                    className="mt-2 text-xs leading-relaxed"
                    style={{ color: 'var(--muted)' }}
                  >
                    {item.translation}
                  </p>
                  {item.benefits && (
                    <p
                      className="mt-2 border-t pt-2 text-[11px]"
                      style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                    >
                      {item.benefits}
                    </p>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* 2. CATEGORIZED OFFLINE DUAS LIBRARY */}
      {subTab === 'library' && (
        <div className="space-y-3">
          {activeCategory ? (
            <>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCategoryId(null)}
                  className="tap-target flex items-center justify-center rounded-xl border"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div>
                  <h2 className="text-base font-bold leading-tight">{activeCategory.name}</h2>
                  <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                    {activeCategory.segment} · {activeCategory.duas.length} duas
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {activeCategory.id === '26' && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryId('8')}
                    className="flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-[11px] font-semibold"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--accent)',
                      color: 'var(--accent)',
                    }}
                  >
                    <span>Also in Salah: All Prayer &amp; Qunoot Duas</span>
                    <span>View →</span>
                  </button>
                )}
                {activeCategory.duas.map((dua) => (
                  <DuaCard
                    key={dua.id}
                    dua={dua}
                    isFav={favDuaSet.has(dua.id)}
                    onToggleFav={() => void toggleFavoriteDua(dua.id)}
                    onOpenInfo={() => setInfoDua(dua)}
                  />
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="flex gap-1.5">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
                    style={{ color: 'var(--muted)' }}
                  />
                  <input
                    type="search"
                    value={duaSearch}
                    onChange={(e) => setDuaSearch(e.target.value)}
                    placeholder="Search categories or duas…"
                    className="min-h-[44px] w-full rounded-xl border pl-9 pr-3 text-sm outline-none"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowFavoritesOnly((p) => !p)}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl border px-3 text-xs font-semibold"
                  style={{
                    backgroundColor: showFavoritesOnly ? 'var(--accent-soft)' : 'var(--surface)',
                    borderColor: showFavoritesOnly ? 'var(--accent)' : 'var(--border)',
                    color: showFavoritesOnly ? 'var(--accent)' : 'var(--muted)',
                  }}
                >
                  <Heart className="h-3.5 w-3.5" fill={showFavoritesOnly ? 'currentColor' : 'none'} />
                  <span>{favDuaSet.size}</span>
                </button>
              </div>

              {showFavoritesOnly ? (
                <div className="space-y-3">
                  {Array.from(favDuaSet).length === 0 ? (
                    <p className="py-6 text-center text-xs" style={{ color: 'var(--muted)' }}>
                      Tap the heart on any Adhkar or Dua to save it here.
                    </p>
                  ) : (
                    Array.from(favDuaSet)
                      .map((id) => duasById.get(id))
                      .filter((d): d is DuaItem => Boolean(d))
                      .map((dua) => (
                        <DuaCard
                          key={dua.id}
                          dua={dua}
                          isFav
                          onToggleFav={() => void toggleFavoriteDua(dua.id)}
                          onOpenInfo={() => setInfoDua(dua)}
                        />
                      ))
                  )}
                </div>
              ) : !duasData ? (
                <p className="py-6 text-center text-xs" style={{ color: 'var(--muted)' }}>
                  Loading Hisn al-Muslim library…
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2">
                  {filteredCategories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategoryId(cat.id)}
                      className="flex min-h-[54px] items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 text-left"
                      style={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--border)',
                      }}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{cat.name}</p>
                        <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                          {cat.segment}
                        </p>
                      </div>
                      <span
                        className="shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold tabular-nums"
                        style={{
                          backgroundColor: 'var(--elevated)',
                          color: 'var(--accent)',
                        }}
                      >
                        {cat.duas.length}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* 3. MOOD-TO-AYAH ENGINE & REFLECT QUOTE CARD */}
      {subTab === 'mood' && (
        <MoodSupportSection
          quranData={quranData}
          quranMeta={quranMeta}
          duasById={duasById}
        />
      )}

      {/* 4. PERSONAL DUAS LOG */}
      {subTab === 'personal' && (
        <div className="space-y-3">
          <form
            onSubmit={(e) => void handleAddPersonalDua(e)}
            className="space-y-2.5 rounded-2xl border p-4"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
            }}
          >
            <h2 className="text-sm font-semibold">Add Personal Dua</h2>
            <input
              type="text"
              value={pTitle}
              onChange={(e) => setPTitle(e.target.value)}
              placeholder="Title (e.g., Guidance for career)"
              className="min-h-[42px] w-full rounded-xl border px-3 text-sm outline-none"
              style={{
                backgroundColor: 'var(--elevated)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            />
            <textarea
              value={pBody}
              onChange={(e) => setPBody(e.target.value)}
              placeholder="Write your supplication in your own words…"
              rows={2}
              className="w-full rounded-xl border p-3 text-sm outline-none"
              style={{
                backgroundColor: 'var(--elevated)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            />
            <div className="flex gap-2">
              <select
                value={pCategory}
                onChange={(e) => setPCategory(e.target.value)}
                className="min-h-[42px] flex-1 rounded-xl border px-3 text-xs font-medium outline-none"
                style={{
                  backgroundColor: 'var(--elevated)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              >
                {PERSONAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="inline-flex min-h-[42px] items-center gap-1 rounded-xl px-4 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--bg)',
                }}
              >
                <Plus className="h-4 w-4" />
                <span>Add</span>
              </button>
            </div>
          </form>

          {personalDuas.length === 0 ? (
            <div
              className="rounded-2xl border border-dashed px-4 py-8 text-center text-xs"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--muted)',
              }}
            >
              No personal duas yet. Add one above and revisit when answered.
            </div>
          ) : (
            <div className="space-y-2.5">
              {[...personalDuas].reverse().map((dua) => {
                const isEditing = dua.id !== undefined && editingDuaId === dua.id;
                return (
                  <div
                    key={dua.id}
                    className="rounded-2xl border p-3.5"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: dua.answered ? 'var(--accent)' : 'var(--border)',
                    }}
                  >
                    {isEditing && dua.id !== undefined ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="min-h-[40px] w-full rounded-xl border px-3 text-sm outline-none"
                          style={{
                            backgroundColor: 'var(--elevated)',
                            borderColor: 'var(--border)',
                            color: 'var(--text)',
                          }}
                        />
                        <textarea
                          value={editBody}
                          onChange={(e) => setEditBody(e.target.value)}
                          rows={2}
                          className="w-full rounded-xl border p-2.5 text-sm outline-none"
                          style={{
                            backgroundColor: 'var(--elevated)',
                            borderColor: 'var(--border)',
                            color: 'var(--text)',
                          }}
                        />
                        <div className="flex items-center justify-between gap-2">
                          <select
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value)}
                            className="min-h-[38px] rounded-xl border px-2 text-xs outline-none"
                            style={{
                              backgroundColor: 'var(--elevated)',
                              borderColor: 'var(--border)',
                              color: 'var(--text)',
                            }}
                          >
                            {PERSONAL_CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingDuaId(null)}
                              className="flex h-9 w-9 items-center justify-center rounded-lg border"
                              style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                            >
                              <X className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleSavePersonalEdit(dua.id!)}
                              className="flex h-9 w-9 items-center justify-center rounded-lg"
                              style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
                            >
                              <Check className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold">{dua.title}</p>
                            <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
                              {dua.category} · Added {dua.createdAt}
                              {dua.answered && dua.answeredAt
                                ? ` · Answered ${dua.answeredAt}`
                                : ''}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                if (dua.id === undefined) return;
                                setEditingDuaId(dua.id);
                                setEditTitle(dua.title);
                                setEditBody(dua.body);
                                setEditCategory(dua.category);
                              }}
                              aria-label="Edit personal dua"
                              className="flex h-8 w-8 items-center justify-center rounded-lg"
                              style={{ color: 'var(--muted)' }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => dua.id !== undefined && void handleDeletePersonal(dua.id)}
                              aria-label="Delete personal dua"
                              className="flex h-8 w-8 items-center justify-center rounded-lg"
                              style={{ color: 'var(--danger)' }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {dua.body && (
                          <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--text)' }}>
                            {dua.body}
                          </p>
                        )}

                        <button
                          type="button"
                          onClick={() => void handleToggleAnswered(dua)}
                          className="mt-2.5 inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold"
                          style={{
                            backgroundColor: dua.answered ? 'var(--accent-soft)' : 'var(--elevated)',
                            borderColor: dua.answered ? 'var(--accent)' : 'var(--border)',
                            color: dua.answered ? 'var(--accent)' : 'var(--muted)',
                          }}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{dua.answered ? 'Answered Alhamdulillah' : 'Mark as Answered'}</span>
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 5. OFFLINE TASBIH & SALAWAT COUNTER */}
      {subTab === 'tasbih' && (
        <div className="space-y-4">
          {/* Presets */}
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: 'fatimah', label: 'Tasbih Fatimah (33/33/34)' },
                { id: 'istighfar', label: '100× Istighfar' },
                { id: 'salawat', label: '100× Salawat' },
                { id: 'custom', label: 'Custom Target' },
              ] as const
            ).map((opt) => {
              const active = preset === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSwitchPreset(opt.id)}
                  aria-pressed={active}
                  className="min-h-[42px] rounded-xl border px-2.5 text-xs font-semibold transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'var(--surface)',
                    borderColor: active ? 'transparent' : 'var(--border)',
                    color: active ? 'var(--bg)' : 'var(--text)',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {preset === 'custom' && (
            <div
              className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
              }}
            >
              <label htmlFor="custom-tasbih-target" className="text-xs font-medium">
                Target Count
              </label>
              <input
                id="custom-tasbih-target"
                type="number"
                min={1}
                max={10000}
                value={customTarget}
                onChange={(e) => setCustomTarget(Math.max(1, Number(e.target.value) || 1))}
                className="min-h-[38px] w-24 rounded-lg border px-2.5 text-center text-sm font-semibold tabular-nums outline-none"
                style={{
                  backgroundColor: 'var(--elevated)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              />
            </div>
          )}

          {/* Large Tap Target */}
          <div className="flex flex-col items-center gap-4 py-2">
            <div className="text-center">
              <p className="arabic-text text-3xl font-bold" style={{ color: 'var(--accent)' }}>
                {activeTasbihInfo.arabic}
              </p>
              <p className="mt-0.5 text-sm font-semibold">{activeTasbihInfo.label}</p>
            </div>

            <button
              type="button"
              onClick={() => void handleTasbihTap()}
              aria-label={`Count ${activeTasbihInfo.label}`}
              className="flex h-56 w-56 flex-col items-center justify-center rounded-full border-4 transition-transform active:scale-95"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--accent)',
                boxShadow: '0 0 0 8px var(--accent-soft)',
              }}
            >
              <span className="text-6xl font-bold tabular-nums leading-none">
                {sessionCount}
              </span>
              <span className="mt-2 text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                / {activeTasbihInfo.target}
              </span>
              <span className="mt-3 text-[11px] font-medium" style={{ color: 'var(--accent)' }}>
                Tap to count
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSessionCount(0);
                setFatimahPhaseIdx(0);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-4 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--muted)',
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Counter</span>
            </button>
          </div>

          {/* Daily Saved Totals */}
          <div className="grid grid-cols-2 gap-2.5">
            <div
              className="rounded-2xl border p-3.5 text-center"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
              }}
            >
              <p className="text-2xl font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
                {todayLog?.tasbihTotal ?? 0}
              </p>
              <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                Total Tasbih Today
              </p>
            </div>
            <div
              className="rounded-2xl border p-3.5 text-center"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
              }}
            >
              <p className="text-2xl font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
                {todayLog?.salawatTotal ?? 0}
              </p>
              <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                Salawat Today
              </p>
            </div>
          </div>
        </div>
      )}
      {/* Adhkar / Dua Info Bottom Sheet */}
      {infoDua && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-3 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setInfoDua(null)}
        >
          <div
            className="w-full max-w-md space-y-3 rounded-3xl border p-5 shadow-2xl"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--accent)',
              color: 'var(--text)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
                  Dhikr Details
                </p>
                <h2 className="text-base font-bold leading-snug">{infoDua.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setInfoDua(null)}
                aria-label="Close details"
                className="flex h-8 w-8 items-center justify-center rounded-lg border"
                style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--muted)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs leading-relaxed">
              <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
                <p className="text-[10px] font-bold uppercase" style={{ color: 'var(--accent)' }}>
                  Meaning
                </p>
                <p className="mt-1">{infoDua.translation}</p>
              </div>
              <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
                <p className="text-[10px] font-bold uppercase" style={{ color: 'var(--accent)' }}>
                  Authentic Source
                </p>
                <p className="mt-1">{infoDua.reference || 'Verified Hisn al-Muslim / Sahih Sunnah'}</p>
              </div>
              <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
                <p className="text-[10px] font-bold uppercase" style={{ color: 'var(--accent)' }}>
                  Purpose &amp; Virtue
                </p>
                <p className="mt-1">
                  {infoDua.benefits ||
                    `Recite ${infoDua.targetCount > 1 ? `${infoDua.targetCount} times` : 'mindfully'} for remembrance, gratitude, and Allah’s protection.`}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DuaCard({
  dua,
  isFav,
  onToggleFav,
  onOpenInfo,
}: {
  dua: DuaItem;
  isFav: boolean;
  onToggleFav: () => void;
  onOpenInfo: () => void;
}) {
  const [tapCount, setTapCount] = useState(0);
  const target = dua.targetCount || 1;
  const done = tapCount >= target && target > 1;

  return (
    <article
      className="rounded-2xl border p-4"
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: done ? 'var(--accent)' : 'var(--border)',
      }}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <p className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
          {dua.title}
        </p>
        <div className="flex shrink-0 items-center gap-1">
          {target > 1 && (
            <button
              type="button"
              onClick={() => {
                setTapCount((c) => (c >= target ? 0 : c + 1));
                void triggerLightHaptic();
              }}
              className="rounded-md px-2 py-0.5 text-[10px] font-bold tabular-nums"
              style={{
                backgroundColor: done ? 'var(--accent)' : 'var(--elevated)',
                color: done ? 'var(--bg)' : 'var(--accent)',
              }}
            >
              {done ? '✓' : `${tapCount}/${target}`}
            </button>
          )}
          <button
            type="button"
            onClick={onToggleFav}
            aria-label="Favorite dua"
            className="flex h-7 w-7 items-center justify-center rounded-lg"
            style={{ color: isFav ? '#EF4444' : 'var(--muted)' }}
          >
            <Heart className="h-3.5 w-3.5" fill={isFav ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            onClick={onOpenInfo}
            aria-label="Dua info"
            className="flex h-7 w-7 items-center justify-center rounded-lg border"
            style={{
              backgroundColor: 'var(--elevated)',
              borderColor: 'var(--border)',
              color: 'var(--accent)',
            }}
          >
            <Info className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      <p className="arabic-text text-right text-xl" style={{ color: 'var(--text)' }}>
        {dua.arabic}
      </p>
      {dua.transliteration && (
        <p
          className="mt-2.5 text-xs italic leading-relaxed"
          style={{ color: 'var(--accent)' }}
        >
          {dua.transliteration}
        </p>
      )}
      <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
        {dua.translation}
      </p>
      {dua.reference && (
        <p
          className="mt-2 border-t pt-1.5 text-[10px]"
          style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
        >
          Source: {dua.reference}
        </p>
      )}
    </article>
  );
}
