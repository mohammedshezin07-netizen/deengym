import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock,
  Flame,
  Search,
} from 'lucide-react';
import { DEFAULT_SETTINGS, db } from '../db/database';
import type {
  QuranStoryIndexFile,
  QuranStorySurah,
  StoryTag,
} from '../types/quranStories';
import { addDaysToKey, getLocalDateKey } from '../utils/dates';
import { scoreFuzzyMatch } from '../utils/fuzzySearch';
import {
  loadQuranStoriesIndex,
  loadQuranStorySurah,
} from '../utils/quranStoriesLoader';
import { QuranStoryReader } from './QuranStoryReader';
import { StoryIllustration } from './StoryIllustration';

type HubFilter = 'all' | 'short' | 'prophets' | 'comfort' | 'makkah' | 'madinah';

function computeReadingStreak(completedDates: Set<string>): number {
  const todayKey = getLocalDateKey();
  let cursor = completedDates.has(todayKey) ? todayKey : addDaysToKey(todayKey, -1);
  let streak = 0;
  for (let i = 0; i < 400; i += 1) {
    if (completedDates.has(cursor)) {
      streak += 1;
      cursor = addDaysToKey(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}

export function QuranStoriesHub() {
  const settings =
    useLiveQuery(async () => (await db.settings.get('default')) ?? DEFAULT_SETTINGS, []) ??
    DEFAULT_SETTINGS;
  const storyLogs = useLiveQuery(() => db.quranStoryLogs.toArray(), []) ?? [];

  const [indexData, setIndexData] = useState<QuranStoryIndexFile | null>(null);
  const [activeSurah, setActiveSurah] = useState<QuranStorySurah | null>(null);
  const [initialEp, setInitialEp] = useState(1);
  const [loadingSurah, setLoadingSurah] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [filter, setFilter] = useState<HubFilter>('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    loadQuranStoriesIndex()
      .then((data) => {
        if (active) setIndexData(data);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Could not load stories index.');
      });
    return () => {
      active = false;
    };
  }, []);

  const completedBySurah = useMemo(() => {
    const map = new Map<number, number>();
    for (const log of storyLogs) {
      if (!log.completed) continue;
      map.set(log.surahNumber, (map.get(log.surahNumber) ?? 0) + 1);
    }
    return map;
  }, [storyLogs]);

  const completedSurahsCount = useMemo(() => {
    if (!indexData) return 0;
    return indexData.surahs.filter(
      (s) => (completedBySurah.get(s.surahNumber) ?? 0) >= s.episodeCount,
    ).length;
  }, [indexData, completedBySurah]);

  const readingStreak = useMemo(() => {
    const dates = new Set<string>();
    for (const log of storyLogs) {
      if (log.completed && log.completedAt) dates.add(log.completedAt);
    }
    return computeReadingStreak(dates);
  }, [storyLogs]);

  const openSurahStory = async (surahNumber: number, episodeNumber = 1) => {
    setError(null);
    setLoadingSurah(true);
    try {
      const data = await loadQuranStorySurah(surahNumber);
      setInitialEp(episodeNumber);
      setActiveSurah(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load Surah story.');
    } finally {
      setLoadingSurah(false);
    }
  };

  const filteredSurahs = useMemo(() => {
    if (!indexData) return [];
    const q = search.trim();
    const base = indexData.surahs.filter((s) => {
      if (filter === 'makkah' && s.revelation !== 'Meccan') return false;
      if (filter === 'madinah' && s.revelation !== 'Medinan') return false;
      if (
        (filter === 'short' || filter === 'prophets' || filter === 'comfort') &&
        !s.tags.includes(filter as StoryTag)
      ) {
        return false;
      }
      return true;
    });
    if (!q) return base;
    return base
      .map((s) => {
        if (String(s.surahNumber) === q) return { s, score: 1200 };
        const m = scoreFuzzyMatch(q, s.englishName, `${s.meaning} ${s.headline} ${s.revelation}`);
        return { s, score: m.score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.s);
  }, [indexData, filter, search]);

  if (activeSurah) {
    return (
      <QuranStoryReader
        surah={activeSurah}
        initialEpisodeNumber={initialEp}
        onBack={() => setActiveSurah(null)}
      />
    );
  }

  const lastPointer = settings.lastQuranStory ?? { surahNumber: 1, episodeNumber: 1 };
  const continueEntry =
    indexData?.surahs.find((s) => s.surahNumber === lastPointer.surahNumber) ??
    indexData?.surahs[0] ??
    null;
  const continueDone = continueEntry
    ? completedBySurah.get(continueEntry.surahNumber) ?? 0
    : 0;
  const continuePct = continueEntry
    ? Math.round((continueDone / Math.max(1, continueEntry.episodeCount)) * 100)
    : 0;

  const totalEpisodesCompleted = storyLogs.filter((l) => l.completed).length;
  const badges = [
    { label: 'First Step', unlocked: totalEpisodesCompleted >= 1 },
    { label: 'Story Seeker', unlocked: completedSurahsCount >= 5 },
    { label: 'Juz Amma Explorer', unlocked: completedSurahsCount >= 37 },
    { label: 'Heart of Quran', unlocked: (completedBySurah.get(36) ?? 0) >= 1 },
  ];

  return (
    <div className="space-y-4">
      {/* Continue Reading Hero Card */}
      {continueEntry && (
        <button
          type="button"
          onClick={() =>
            void openSurahStory(
              continueEntry.surahNumber,
              Math.min(lastPointer.episodeNumber, continueEntry.episodeCount),
            )
          }
          className="w-full overflow-hidden rounded-2xl border p-3.5 text-left transition-transform active:scale-[0.99]"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--accent)',
          }}
        >
          <StoryIllustration scene={continueEntry.scene} compact />
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p
                className="text-[10px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--accent)' }}
              >
                Continue Reading
              </p>
              <p className="truncate text-sm font-bold">
                Surah {continueEntry.surahNumber}. {continueEntry.englishName} · Ep{' '}
                {Math.min(lastPointer.episodeNumber, continueEntry.episodeCount)}
              </p>
              <p className="truncate text-[11px]" style={{ color: 'var(--muted)' }}>
                {continueEntry.headline}
              </p>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0" style={{ color: 'var(--accent)' }} />
          </div>
          <div
            className="mt-2.5 h-2 w-full overflow-hidden rounded-full"
            style={{ backgroundColor: 'var(--elevated)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${continuePct}%`, backgroundColor: 'var(--accent)' }}
            />
          </div>
          <p className="mt-1 text-[10px] tabular-nums" style={{ color: 'var(--muted)' }}>
            {continueDone}/{continueEntry.episodeCount} episodes completed ({continuePct}%)
          </p>
        </button>
      )}

      {/* Motivation & Streak Strip */}
      <div className="grid grid-cols-2 gap-2.5">
        <div
          className="rounded-2xl border p-3"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--muted)' }}>
            <BookOpen className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            <span>Surahs Complete</span>
          </div>
          <p className="mt-1 text-xl font-bold tabular-nums">
            {completedSurahsCount}{' '}
            <span className="text-xs font-normal" style={{ color: 'var(--muted)' }}>
              / 114
            </span>
          </p>
        </div>

        <div
          className="rounded-2xl border p-3"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--muted)' }}>
            <Flame className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            <span>Reading Streak</span>
          </div>
          <p className="mt-1 text-xl font-bold tabular-nums">
            {readingStreak}{' '}
            <span className="text-xs font-normal" style={{ color: 'var(--muted)' }}>
              {readingStreak === 1 ? 'day' : 'days'}
            </span>
          </p>
        </div>
      </div>

      {/* Gentle Milestone Badges */}
      <div className="flex gap-1.5 overflow-x-auto pb-0.5">
        {badges.map((b) => (
          <span
            key={b.label}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold"
            style={{
              backgroundColor: b.unlocked ? 'var(--accent-soft)' : 'var(--surface)',
              borderColor: b.unlocked ? 'var(--accent)' : 'var(--border)',
              color: b.unlocked ? 'var(--accent)' : 'var(--muted)',
              opacity: b.unlocked ? 1 : 0.65,
            }}
          >
            <Award className="h-3 w-3" />
            <span>{b.label}</span>
          </span>
        ))}
      </div>

      {/* Search & Smart Filters */}
      <div className="space-y-2">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
            style={{ color: 'var(--muted)' }}
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Quran stories by Surah or theme…"
            className="min-h-[42px] w-full rounded-xl border pl-9 pr-3 text-sm outline-none"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'short', label: 'Short (<5m)' },
              { id: 'prophets', label: 'Prophets' },
              { id: 'comfort', label: 'Comfort & Hope' },
              { id: 'makkah', label: 'Makkah' },
              { id: 'madinah', label: 'Madinah' },
            ] as const
          ).map((chip) => {
            const active = filter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilter(chip.id)}
                className="min-h-[32px] shrink-0 rounded-xl border px-2.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--surface)',
                  borderColor: active ? 'transparent' : 'var(--border)',
                  color: active ? 'var(--bg)' : 'var(--muted)',
                }}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <p className="text-center text-xs" style={{ color: 'var(--danger)' }}>
          {error}
        </p>
      )}

      {loadingSurah && (
        <p className="text-center text-xs" style={{ color: 'var(--muted)' }}>
          Opening storybook…
        </p>
      )}

      {/* Authored Surah Cards */}
      <div className="space-y-2.5">
        {filteredSurahs.map((s) => {
          const doneEps = completedBySurah.get(s.surahNumber) ?? 0;
          const allDone = doneEps >= s.episodeCount;
          return (
            <button
              key={s.surahNumber}
              type="button"
              onClick={() => void openSurahStory(s.surahNumber, 1)}
              className="flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-colors"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: allDone ? 'var(--accent)' : 'var(--border)',
              }}
            >
              <div className="w-20 shrink-0">
                <StoryIllustration scene={s.scene} compact />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-bold">
                    {s.surahNumber}. {s.englishName}
                  </span>
                  {allDone && (
                    <CheckCircle2 className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                  )}
                </div>
                <p className="truncate text-xs font-medium" style={{ color: 'var(--accent)' }}>
                  {s.headline}
                </p>
                <div className="mt-1 flex items-center gap-2 text-[10px]" style={{ color: 'var(--muted)' }}>
                  <span>{s.revelation}</span>
                  <span>·</span>
                  <span>
                    {doneEps}/{s.episodeCount} episodes
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-0.5">
                    <Clock className="h-2.5 w-2.5" />
                    {s.totalMinutes}m
                  </span>
                </div>
              </div>
            </button>
          );
        })}

        {indexData && filteredSurahs.length === 0 && (
          <p className="py-4 text-center text-xs" style={{ color: 'var(--muted)' }}>
            No authored Surah stories match that filter yet.
          </p>
        )}
      </div>

      {/* Gentle Progress Footer */}
      {indexData && (
        <div
          className="rounded-xl border border-dashed px-3.5 py-2.5 text-center text-[11px]"
          style={{
            borderColor: 'var(--border)',
            color: 'var(--muted)',
          }}
        >
          <strong>{indexData.completedCount} / 114</strong> Surah stories ready offline · More
          Surahs are added in full zero-truncation batches.
        </div>
      )}
    </div>
  );
}
