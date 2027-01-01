import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Library,
  Minus,
  Plus,
  ScrollText,
  Search,
  Sparkles,
  Star,
} from 'lucide-react';
import { DEEN_ESSENTIALS_SECTIONS, NAMES_OF_ALLAH } from '../data/deenEssentials';
import { MUHAMMAD_STORIES, type MuhammadStoryItem } from '../data/muhammadStories';
import { PROPHET_STORIES, type ProphetStory, type StoryQuizQuestion } from '../data/prophetStories';
import { QURAN_STORY_CHAPTERS } from '../data/quranStory';
import { SAHABAH_PROFILES, type SahabiProfile } from '../data/sahabahProfiles';
import { SEERAH_TIMELINE } from '../data/seerahTimeline';
import { db, type StoryProgressEntry, type StoryProgressKind } from '../db/database';
import { getLocalDateKey } from '../utils/dates';
import { registerBackHandler } from '../utils/backStack';
import { scoreFuzzyMatch } from '../utils/fuzzySearch';
import { StoryIllustration, type StoryScene } from './StoryIllustration';
import { NamesOfAllahDeck } from './NamesOfAllahDeck';
import { StoryQuiz } from './StoryQuiz';
import { QuranStoriesHub } from './QuranStoriesHub';
import { BookReaderView } from './BookReaderView';
import { BooksCatalogSection } from './BooksCatalogSection';
import type { BookDocument } from '../types/books';
import { ProphetArcReader } from './ProphetArcReader';
import { ProphetsArcHub } from './ProphetsArcHub';
import type { ProphetDocument } from '../types/prophets';

type StoriesSubTab = 'quran_stories' | 'prophets' | 'seerah' | 'quran_story' | 'essentials';
type StoryReaderTheme = 'cream' | 'sepia' | 'forest' | 'midnight-gold' | 'amoled';
type SahabahFilter = 'all' | SahabiProfile['category'];

interface ActiveReaderState {
  id: string;
  kind: StoryProgressKind;
  heading: string;
  subtitle: string;
  title: string;
  scene: StoryScene;
  chapters: { heading?: string; body: string }[];
  lessons: string[];
  quiz: StoryQuizQuestion[];
  backLabel: string;
}

const READER_THEMES: { id: StoryReaderTheme; label: string; dot: string }[] = [
  { id: 'cream', label: 'Cream', dot: '#fbf8f1' },
  { id: 'sepia', label: 'Sepia', dot: '#f5ecd7' },
  { id: 'forest', label: 'Forest', dot: '#10221c' },
  { id: 'midnight-gold', label: 'Gold', dot: '#d4af37' },
  { id: 'amoled', label: 'AMOLED', dot: '#000000' },
];

async function saveStoryCompletion(
  id: string,
  kind: StoryProgressKind,
  completed: boolean,
): Promise<void> {
  const existing = await db.storyProgress.get(id);
  await db.storyProgress.put({
    id,
    kind,
    completed,
    completedAt: completed ? getLocalDateKey() : null,
    bestScore: existing?.bestScore ?? null,
    quizTotal: existing?.quizTotal ?? null,
  });
}

async function saveQuizResult(
  id: string,
  kind: StoryProgressKind,
  score: number,
  total: number,
): Promise<void> {
  const existing = await db.storyProgress.get(id);
  const bestScore = Math.max(existing?.bestScore ?? -1, score);
  await db.storyProgress.put({
    id,
    kind,
    completed: true,
    completedAt: existing?.completedAt ?? getLocalDateKey(),
    bestScore,
    quizTotal: total,
  });
}

export function StoriesView() {
  const progressRows = useLiveQuery(() => db.storyProgress.toArray(), []) ?? [];
  const progressMap = useMemo(() => {
    const map = new Map<string, StoryProgressEntry>();
    for (const row of progressRows) map.set(row.id, row);
    return map;
  }, [progressRows]);

  const [subTab, setSubTab] = useState<StoriesSubTab>('quran_stories');
  const [showMuhammadCollection, setShowMuhammadCollection] = useState(false);
  const [activeReader, setActiveReader] = useState<ActiveReaderState | null>(null);
  const [activeBook, setActiveBook] = useState<{
    book: BookDocument;
    chapterNumber: number;
    pageNumber: number;
  } | null>(null);
  const [activeProphetArc, setActiveProphetArc] = useState<{
    prophet: ProphetDocument;
    episodeNumber: number;
  } | null>(null);
  const [prophetsMode, setProphetsMode] = useState<'arcs' | 'quick'>('arcs');
  const [readerTheme, setReaderTheme] = useState<StoryReaderTheme>('sepia');
  const [fontSize, setFontSize] = useState(15);

  // Seerah + Sahabah state
  const [seerahView, setSeerahView] = useState<'timeline' | 'sahabah'>('timeline');
  const [expandedSeerahId, setExpandedSeerahId] = useState<string | null>(null);
  const [expandedSeerahQuizId, setExpandedSeerahQuizId] = useState<string | null>(null);
  const [sahabahFilter, setSahabahFilter] = useState<SahabahFilter>('all');
  const [expandedSahabiId, setExpandedSahabiId] = useState<string | null>(null);

  // Essentials state
  const [essentialSearch, setEssentialSearch] = useState('');
  const [expandedEssentialId, setExpandedEssentialId] = useState<string | null>('five-pillars');
  const [namesOpen, setNamesOpen] = useState(false);

  // Android hardware back-button support for story reader & Muhammad collection
  useEffect(() => {
    if (!activeReader) return;
    return registerBackHandler(2, () => setActiveReader(null));
  }, [activeReader]);

  useEffect(() => {
    if (!showMuhammadCollection || activeReader) return;
    return registerBackHandler(2, () => setShowMuhammadCollection(false));
  }, [showMuhammadCollection, activeReader]);

  const openProphetStory = (story: ProphetStory) => {
    setActiveReader({
      id: `prophet:${story.id}`,
      kind: 'prophet',
      heading: story.name,
      subtitle: `${story.era} · ${story.quranRef}`,
      title: story.title,
      scene: story.scene,
      chapters: story.chapters,
      lessons: story.lessons,
      quiz: story.quiz,
      backLabel: 'Prophets',
    });
  };

  const openMuhammadStory = (item: MuhammadStoryItem) => {
    setActiveReader({
      id: `prophet:seerah-${item.id}`,
      kind: 'prophet',
      heading: 'Prophet Muhammad (ﷺ)',
      subtitle: item.stage,
      title: item.title,
      scene: item.scene,
      chapters: item.body.map((p) => ({ body: p })),
      lessons: [item.lesson],
      quiz: item.quiz,
      backLabel: 'Collection',
    });
  };

  const completedTotal = useMemo(() => {
    let count = 0;
    for (const row of progressRows) if (row.completed) count += 1;
    return count;
  }, [progressRows]);

  const filteredSahabah = useMemo(
    () =>
      sahabahFilter === 'all'
        ? SAHABAH_PROFILES
        : SAHABAH_PROFILES.filter((p) => p.category === sahabahFilter),
    [sahabahFilter],
  );

  const filteredEssentials = useMemo(() => {
    const q = essentialSearch.trim();
    if (!q) return DEEN_ESSENTIALS_SECTIONS;
    return DEEN_ESSENTIALS_SECTIONS.map((s) => {
      const top = scoreFuzzyMatch(q, s.title).score;
      let bestItem = 0;
      for (const i of s.items) {
        const sc = scoreFuzzyMatch(q, i.heading, i.detail).score;
        if (sc > bestItem) bestItem = sc;
      }
      return { s, score: Math.max(top, bestItem) };
    })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.s);
  }, [essentialSearch]);

  const filteredNames = useMemo(() => {
    const q = essentialSearch.trim();
    if (!q) return NAMES_OF_ALLAH;
    return NAMES_OF_ALLAH.filter(
      (n) =>
        n.arabic.includes(q) ||
        scoreFuzzyMatch(q, n.transliteration, n.meaning).score > 0,
    );
  }, [essentialSearch]);

  // ---------------- 25 PROPHETS ARC READER VIEW ----------------
  if (activeProphetArc) {
    return (
      <ProphetArcReader
        prophet={activeProphetArc.prophet}
        initialEpisode={activeProphetArc.episodeNumber}
        onClose={() => setActiveProphetArc(null)}
      />
    );
  }

  // ---------------- FULL-LENGTH BOOK READER VIEW ----------------
  if (activeBook) {
    return (
      <BookReaderView
        book={activeBook.book}
        initialChapter={activeBook.chapterNumber}
        initialPage={activeBook.pageNumber}
        onClose={() => setActiveBook(null)}
      />
    );
  }

  // ---------------- STORYBOOK READER VIEW ----------------
  if (activeReader) {
    const entry = progressMap.get(activeReader.id);
    const isCompleted = Boolean(entry?.completed);

    return (
      <div
        data-story-theme={readerTheme}
        className="min-h-full transition-colors duration-200"
        style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
      >
        <div
          className="sticky top-0 z-20 border-b px-3 py-2.5 backdrop-blur-md"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="mx-auto flex max-w-md items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setActiveReader(null)}
              aria-label={`Back to ${activeReader.backLabel}`}
              className="tap-target flex items-center justify-center rounded-xl border"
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
                {activeReader.heading}
              </p>
              <p className="truncate text-[10px]" style={{ color: 'var(--muted)' }}>
                {activeReader.subtitle}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                void saveStoryCompletion(activeReader.id, activeReader.kind, !isCompleted)
              }
              aria-pressed={isCompleted}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-semibold"
              style={{
                backgroundColor: isCompleted ? 'var(--accent)' : 'var(--elevated)',
                borderColor: isCompleted ? 'transparent' : 'var(--border)',
                color: isCompleted ? 'var(--bg)' : 'var(--muted)',
              }}
            >
              <Check className="h-3.5 w-3.5" />
              <span>{isCompleted ? 'Read' : 'Mark'}</span>
            </button>
          </div>

          {/* Reader Theme + Font Size Toolbar */}
          <div className="mx-auto mt-2 flex max-w-md items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {READER_THEMES.map((t) => {
                const active = readerTheme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setReaderTheme(t.id)}
                    aria-pressed={active}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border px-2 text-[10px] font-semibold"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--elevated)',
                      borderColor: active ? 'var(--accent)' : 'var(--border)',
                      color: active ? 'var(--accent)' : 'var(--muted)',
                    }}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border"
                      style={{
                        backgroundColor: t.dot,
                        borderColor: 'rgba(128,128,128,0.45)',
                      }}
                    />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setFontSize((s) => Math.max(13, s - 1))}
                aria-label="Decrease story text size"
                className="flex h-7 w-7 items-center justify-center rounded-lg border"
                style={{
                  backgroundColor: 'var(--elevated)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              >
                <Minus className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => setFontSize((s) => Math.min(20, s + 1))}
                aria-label="Increase story text size"
                className="flex h-7 w-7 items-center justify-center rounded-lg border"
                style={{
                  backgroundColor: 'var(--elevated)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-md space-y-4 px-4 py-4 pb-10">
          <StoryIllustration scene={activeReader.scene} />

          <div>
            <h1 className="text-xl font-bold tracking-tight">{activeReader.title}</h1>
            {entry?.completedAt && (
              <p className="mt-0.5 text-[11px]" style={{ color: 'var(--muted)' }}>
                Completed {entry.completedAt}
                {entry.bestScore !== null && entry.bestScore !== undefined
                  ? ` · Best quiz: ${entry.bestScore}/${activeReader.quiz.length}`
                  : ''}
              </p>
            )}
          </div>

          <div className="space-y-3">
            {activeReader.chapters.map((chapter, idx) => (
              <article
                key={idx}
                className="rounded-2xl border p-4"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                }}
              >
                {chapter.heading && (
                  <>
                    <p
                      className="mb-0.5 text-[10px] font-semibold uppercase tracking-wider"
                      style={{ color: 'var(--accent)' }}
                    >
                      Chapter {idx + 1}
                    </p>
                    <h2 className="mb-2 text-sm font-bold">{chapter.heading}</h2>
                  </>
                )}
                <p
                  className="leading-relaxed"
                  style={{ fontSize: `${fontSize}px`, color: 'var(--text)' }}
                >
                  {chapter.body}
                </p>
              </article>
            ))}
          </div>

          {activeReader.lessons.length > 0 && (
            <section
              className="rounded-2xl border p-4"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent)',
              }}
            >
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--accent)' }}>
                <Sparkles className="h-3.5 w-3.5" />
                <span>Key Lessons</span>
              </div>
              <ul className="space-y-1.5 text-xs leading-relaxed">
                {activeReader.lessons.map((lesson) => (
                  <li key={lesson} className="flex items-start gap-2">
                    <span
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: 'var(--accent)' }}
                    />
                    <span>{lesson}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <StoryQuiz
            questions={activeReader.quiz}
            bestScore={entry?.bestScore}
            onComplete={(score, total) =>
              void saveQuizResult(activeReader.id, activeReader.kind, score, total)
            }
          />
        </div>
      </div>
    );
  }

  // ---------------- MUHAMMAD (ﷺ) 12-STORY COLLECTION ----------------
  if (showMuhammadCollection) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-4 pb-8">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowMuhammadCollection(false)}
            aria-label="Back to Prophets"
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
            <h1 className="text-lg font-bold leading-tight">Prophet Muhammad (ﷺ)</h1>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              12 heartwarming stories in simple English
            </p>
          </div>
        </div>

        <StoryIllustration scene="makkah_hills" />

        <div className="space-y-2.5">
          {MUHAMMAD_STORIES.map((item, idx) => {
            const entry = progressMap.get(`prophet:seerah-${item.id}`);
            const done = Boolean(entry?.completed);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openMuhammadStory(item)}
                className="flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-colors"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: done ? 'var(--accent)' : 'var(--border)',
                }}
              >
                <div className="w-24 shrink-0">
                  <StoryIllustration scene={item.scene} compact />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="text-[10px] font-bold uppercase"
                      style={{ color: 'var(--accent)' }}
                    >
                      Story {idx + 1}
                    </span>
                    {done && (
                      <CheckCircle2 className="h-3 w-3" style={{ color: 'var(--accent)' }} />
                    )}
                  </div>
                  <p className="mt-0.5 text-sm font-bold leading-snug">{item.title}</p>
                  <p className="mt-0.5 text-[11px]" style={{ color: 'var(--muted)' }}>
                    {item.stage}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // ---------------- STORIES MAIN INDEX ----------------
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-4 pb-8">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Storybook &amp; Learn</h1>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Simple offline stories · Zero clutter
          </p>
        </div>
        <span
          className="rounded-lg px-2.5 py-1 text-[10px] font-semibold tabular-nums"
          style={{
            backgroundColor: 'var(--accent-soft)',
            color: 'var(--accent)',
          }}
        >
          {completedTotal} Read
        </span>
      </div>

      {/* Clean Scrollable 5 Sub-Tabs (Zero overflow on 360px screens) */}
      <div
        className="flex gap-1 overflow-x-auto rounded-xl border p-1"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
        }}
      >
        {(
          [
            { id: 'quran_stories', label: 'Quran Stories' },
            { id: 'prophets', label: 'Prophets' },
            { id: 'seerah', label: 'Seerah' },
            { id: 'quran_story', label: 'The Quran' },
            { id: 'essentials', label: 'Essentials' },
          ] as const
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              aria-pressed={active}
              className="min-h-[36px] shrink-0 rounded-lg px-2.5 text-[11px] font-semibold transition-colors"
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

      {/* 0. QURAN STORIES HUB (All 114 Surahs Phased Storybook) */}
      {subTab === 'quran_stories' && <QuranStoriesHub />}

      {/* 1. PROPHETS LIBRARY (Full 25-Prophet Arcs + Quick Stories toggle) */}
      {subTab === 'prophets' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setProphetsMode('arcs')}
              aria-pressed={prophetsMode === 'arcs'}
              className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold"
              style={{
                backgroundColor: prophetsMode === 'arcs' ? 'var(--accent)' : 'var(--surface)',
                borderColor: prophetsMode === 'arcs' ? 'transparent' : 'var(--border)',
                color: prophetsMode === 'arcs' ? 'var(--bg)' : 'var(--muted)',
              }}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Full Arcs (25)</span>
            </button>
            <button
              type="button"
              onClick={() => setProphetsMode('quick')}
              aria-pressed={prophetsMode === 'quick'}
              className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold"
              style={{
                backgroundColor: prophetsMode === 'quick' ? 'var(--accent)' : 'var(--surface)',
                borderColor: prophetsMode === 'quick' ? 'transparent' : 'var(--border)',
                color: prophetsMode === 'quick' ? 'var(--bg)' : 'var(--muted)',
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Quick Stories</span>
            </button>
          </div>

          {prophetsMode === 'arcs' ? (
            <ProphetsArcHub
              onOpenProphet={(prophet, episodeNumber) =>
                setActiveProphetArc({ prophet, episodeNumber })
              }
            />
          ) : (
            <>
          {/* Featured Muhammad (ﷺ) Collection Banner */}
          <button
            type="button"
            onClick={() => setShowMuhammadCollection(true)}
            className="w-full overflow-hidden rounded-2xl border p-3.5 text-left"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--accent)',
            }}
          >
            <StoryIllustration scene="makkah_hills" compact />
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <div>
                <p className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--accent)' }}>
                  <Star className="h-3 w-3" fill="currentColor" />
                  Featured Collection
                </p>
                <p className="text-sm font-bold">Prophet Muhammad (ﷺ) · 12 Stories</p>
                <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                  Childhood, Al-Amin, mercy, Ta’if, Hijrah, Conquest &amp; more
                </p>
              </div>
              <Library className="h-5 w-5 shrink-0" style={{ color: 'var(--accent)' }} />
            </div>
          </button>

          {/* 17 Prophets List */}
          <div className="space-y-2">
            {PROPHET_STORIES.map((story) => {
              const entry = progressMap.get(`prophet:${story.id}`);
              const done = Boolean(entry?.completed);
              return (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => openProphetStory(story)}
                  className="flex w-full items-center gap-3 rounded-2xl border p-2.5 text-left transition-colors"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: done ? 'var(--accent)' : 'var(--border)',
                  }}
                >
                  <div className="w-20 shrink-0">
                    <StoryIllustration scene={story.scene} compact />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-sm font-bold">{story.name}</p>
                      {done && (
                        <CheckCircle2 className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                      )}
                      {entry?.bestScore !== null && entry?.bestScore !== undefined && (
                        <span
                          className="rounded px-1.5 py-0.5 text-[9px] font-semibold tabular-nums"
                          style={{
                            backgroundColor: 'var(--elevated)',
                            color: 'var(--muted)',
                          }}
                        >
                          {entry.bestScore}/{story.quiz.length}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs font-medium" style={{ color: 'var(--accent)' }}>
                      {story.title}
                    </p>
                    <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
                      {story.chapters.length} chapters · {story.quiz.length}-Q quiz
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
            </>
          )}
        </div>
      )}

      {/* 2. SEERAH TIMELINE, FULL-LENGTH BOOKS & SAHABAH */}
      {subTab === 'seerah' && (
        <div className="space-y-3">
          <BooksCatalogSection
            category="seerah"
            heading="Full-Length Seerah Books"
            onOpenBook={(book, chapterNumber, pageNumber) =>
              setActiveBook({ book, chapterNumber, pageNumber })
            }
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSeerahView('timeline')}
              aria-pressed={seerahView === 'timeline'}
              className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold"
              style={{
                backgroundColor: seerahView === 'timeline' ? 'var(--accent)' : 'var(--surface)',
                borderColor: seerahView === 'timeline' ? 'transparent' : 'var(--border)',
                color: seerahView === 'timeline' ? 'var(--bg)' : 'var(--muted)',
              }}
            >
              <ScrollText className="h-3.5 w-3.5" />
              <span>Timeline (11)</span>
            </button>
            <button
              type="button"
              onClick={() => setSeerahView('sahabah')}
              aria-pressed={seerahView === 'sahabah'}
              className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold"
              style={{
                backgroundColor: seerahView === 'sahabah' ? 'var(--accent)' : 'var(--surface)',
                borderColor: seerahView === 'sahabah' ? 'transparent' : 'var(--border)',
                color: seerahView === 'sahabah' ? 'var(--bg)' : 'var(--muted)',
              }}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Sahabah (10)</span>
            </button>
          </div>

          {seerahView === 'timeline' ? (
            <div className="relative pl-5">
              <span
                aria-hidden="true"
                className="absolute top-3 bottom-3 left-[7px] w-px"
                style={{ backgroundColor: 'var(--border)' }}
              />
              <div className="space-y-3">
                {SEERAH_TIMELINE.map((milestone) => {
                  const key = `seerah:${milestone.id}`;
                  const entry = progressMap.get(key);
                  const done = Boolean(entry?.completed);
                  const expanded = expandedSeerahId === milestone.id;
                  const quizOpen = expandedSeerahQuizId === milestone.id;
                  return (
                    <div key={milestone.id} className="relative">
                      <span
                        aria-hidden="true"
                        className="absolute top-4 -left-[19px] h-3.5 w-3.5 rounded-full border-2"
                        style={{
                          backgroundColor: done ? 'var(--accent)' : 'var(--bg)',
                          borderColor: done ? 'var(--accent)' : 'var(--muted)',
                        }}
                      />
                      <div
                        className="overflow-hidden rounded-2xl border"
                        style={{
                          backgroundColor: 'var(--surface)',
                          borderColor: expanded || done ? 'var(--accent)' : 'var(--border)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSeerahId((prev) =>
                              prev === milestone.id ? null : milestone.id,
                            )
                          }
                          aria-expanded={expanded}
                          className="flex w-full items-start justify-between gap-2 p-3.5 text-left"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className="rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase"
                                style={{
                                  backgroundColor: 'var(--accent-soft)',
                                  color: 'var(--accent)',
                                }}
                              >
                                {milestone.hijriDate}
                              </span>
                              <span className="text-[10px]" style={{ color: 'var(--muted)' }}>
                                {milestone.gregorianDate} · {milestone.period}
                              </span>
                            </div>
                            <p className="mt-1 text-sm font-bold leading-snug">
                              {milestone.title}
                            </p>
                            <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                              {milestone.summary}
                            </p>
                          </div>
                          {expanded ? (
                            <ChevronUp className="mt-1 h-4 w-4 shrink-0" style={{ color: 'var(--muted)' }} />
                          ) : (
                            <ChevronDown className="mt-1 h-4 w-4 shrink-0" style={{ color: 'var(--muted)' }} />
                          )}
                        </button>

                        {expanded && (
                          <div
                            className="space-y-3 border-t px-3.5 pb-3.5 pt-3"
                            style={{ borderColor: 'var(--border)' }}
                          >
                            <ul className="space-y-1.5 text-xs leading-relaxed">
                              {milestone.details.map((line) => (
                                <li key={line} className="flex items-start gap-2">
                                  <span
                                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                                    style={{ backgroundColor: 'var(--accent)' }}
                                  />
                                  <span>{line}</span>
                                </li>
                              ))}
                            </ul>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  void saveStoryCompletion(key, 'seerah', !done)
                                }
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border px-3 text-[11px] font-semibold"
                                style={{
                                  backgroundColor: done ? 'var(--accent)' : 'var(--elevated)',
                                  borderColor: done ? 'transparent' : 'var(--border)',
                                  color: done ? 'var(--bg)' : 'var(--text)',
                                }}
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>{done ? 'Completed' : 'Mark Read'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedSeerahQuizId((prev) =>
                                    prev === milestone.id ? null : milestone.id,
                                  )
                                }
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border px-3 text-[11px] font-semibold"
                                style={{
                                  backgroundColor: quizOpen ? 'var(--accent-soft)' : 'var(--elevated)',
                                  borderColor: quizOpen ? 'var(--accent)' : 'var(--border)',
                                  color: quizOpen ? 'var(--accent)' : 'var(--text)',
                                }}
                              >
                                <Sparkles className="h-3.5 w-3.5" />
                                <span>
                                  {quizOpen
                                    ? 'Hide Quiz'
                                    : entry?.bestScore !== null && entry?.bestScore !== undefined
                                      ? `Quiz (${entry.bestScore}/${milestone.quiz.length})`
                                      : 'Take Quiz'}
                                </span>
                              </button>
                            </div>

                            {quizOpen && (
                              <StoryQuiz
                                questions={milestone.quiz}
                                bestScore={entry?.bestScore}
                                onComplete={(score, total) =>
                                  void saveQuizResult(key, 'seerah', score, total)
                                }
                              />
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'all', label: 'All (10)' },
                    { id: 'khulafa', label: 'Khulafa' },
                    { id: 'family', label: 'Family' },
                    { id: 'companions', label: 'Companions' },
                  ] as const
                ).map((f) => {
                  const active = sahabahFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSahabahFilter(f.id)}
                      className="min-h-[32px] rounded-xl border px-2.5 text-[11px] font-semibold"
                      style={{
                        backgroundColor: active ? 'var(--accent)' : 'var(--surface)',
                        borderColor: active ? 'transparent' : 'var(--border)',
                        color: active ? 'var(--bg)' : 'var(--muted)',
                      }}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
              <div className="space-y-2.5">
                {filteredSahabah.map((profile) => {
                  const key = `sahabah:${profile.id}`;
                  const read = Boolean(progressMap.get(key)?.completed);
                  const open = expandedSahabiId === profile.id;
                  return (
                    <div
                      key={profile.id}
                      className="overflow-hidden rounded-2xl border"
                      style={{
                        backgroundColor: 'var(--surface)',
                        borderColor: open || read ? 'var(--accent)' : 'var(--border)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedSahabiId((prev) =>
                            prev === profile.id ? null : profile.id,
                          )
                        }
                        className="flex w-full items-start justify-between gap-2 p-4 text-left"
                      >
                        <div>
                          <p className="text-sm font-bold">{profile.name}</p>
                          <p className="text-[11px] font-medium" style={{ color: 'var(--accent)' }}>
                            {profile.title}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                            {profile.summary}
                          </p>
                        </div>
                        {open ? (
                          <ChevronUp className="mt-1 h-4 w-4 shrink-0" style={{ color: 'var(--muted)' }} />
                        ) : (
                          <ChevronDown className="mt-1 h-4 w-4 shrink-0" style={{ color: 'var(--muted)' }} />
                        )}
                      </button>
                      {open && (
                        <div
                          className="space-y-2.5 border-t px-4 pb-4 pt-3"
                          style={{ borderColor: 'var(--border)' }}
                        >
                          <div className="flex flex-wrap gap-1.5">
                            {profile.virtues.map((v) => (
                              <span
                                key={v}
                                className="rounded-lg border px-2 py-0.5 text-[10px] font-semibold"
                                style={{
                                  backgroundColor: 'var(--elevated)',
                                  borderColor: 'var(--border)',
                                  color: 'var(--accent)',
                                }}
                              >
                                {v}
                              </span>
                            ))}
                          </div>
                          <ul className="space-y-1.5 text-xs leading-relaxed">
                            {profile.notableMoments.map((m) => (
                              <li key={m} className="flex items-start gap-2">
                                <span
                                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                                  style={{ backgroundColor: 'var(--accent)' }}
                                />
                                <span>{m}</span>
                              </li>
                            ))}
                          </ul>
                          <button
                            type="button"
                            onClick={() => void saveStoryCompletion(key, 'sahabah', !read)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-3 text-[11px] font-semibold"
                            style={{
                              backgroundColor: read ? 'var(--accent)' : 'var(--elevated)',
                              borderColor: read ? 'transparent' : 'var(--border)',
                              color: read ? 'var(--bg)' : 'var(--text)',
                            }}
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>{read ? 'Read' : 'Mark as Read'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. STORY OF THE QURAN */}
      {subTab === 'quran_story' && (
        <div className="space-y-3">
          <BooksCatalogSection
            category="quran"
            heading="Full-Length Illustrated Book"
            onOpenBook={(book, chapterNumber, pageNumber) =>
              setActiveBook({ book, chapterNumber, pageNumber })
            }
          />
          <p
            className="pt-1 text-[11px] font-bold uppercase tracking-wider"
            style={{ color: 'var(--muted)' }}
          >
            Quick Summary Cards
          </p>
          {QURAN_STORY_CHAPTERS.map((chapter, idx) => {
            const key = `quran_story:${chapter.id}`;
            const done = Boolean(progressMap.get(key)?.completed);
            return (
              <article
                key={chapter.id}
                className="overflow-hidden rounded-2xl border p-4"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: done ? 'var(--accent)' : 'var(--border)',
                }}
              >
                <StoryIllustration scene={chapter.scene} />
                <div className="mt-3 flex items-start justify-between gap-2">
                  <div>
                    <p
                      className="text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: 'var(--accent)' }}
                    >
                      Part {idx + 1} · {chapter.subtitle}
                    </p>
                    <h2 className="mt-0.5 text-base font-bold">{chapter.title}</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => void saveStoryCompletion(key, 'prophet', !done)}
                    aria-pressed={done}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
                    style={{
                      backgroundColor: done ? 'var(--accent)' : 'var(--elevated)',
                      borderColor: done ? 'transparent' : 'var(--border)',
                      color: done ? 'var(--bg)' : 'var(--muted)',
                    }}
                  >
                    <Check className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-2.5 space-y-2 text-xs leading-relaxed">
                  {chapter.paragraphs.map((p) => (
                    <p key={p} style={{ color: 'var(--text)' }}>
                      {p}
                    </p>
                  ))}
                </div>

                {chapter.ayahReference && (
                  <p
                    className="mt-3 rounded-xl border px-3 py-2 text-[11px] italic"
                    style={{
                      backgroundColor: 'var(--elevated)',
                      borderColor: 'var(--border)',
                      color: 'var(--muted)',
                    }}
                  >
                    <strong style={{ color: 'var(--accent)' }}>
                      {chapter.ayahReference.ref}:
                    </strong>{' '}
                    {chapter.ayahReference.meaning}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* 4. DEEN ESSENTIALS (Searchable Reference Hub + 99 Names) */}
      {subTab === 'essentials' && (
        <div className="space-y-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--muted)' }}
            />
            <input
              type="search"
              value={essentialSearch}
              onChange={(e) => setEssentialSearch(e.target.value)}
              placeholder="Search Pillars, Wudu, Sunnahs, 99 Names…"
              className="min-h-[44px] w-full rounded-xl border pl-9 pr-3 text-sm outline-none"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            />
          </div>

          {filteredEssentials.map((sec) => {
            const open = expandedEssentialId === sec.id || essentialSearch.trim().length > 0;
            return (
              <section
                key={sec.id}
                className="overflow-hidden rounded-2xl border"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: open ? 'var(--accent)' : 'var(--border)',
                }}
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpandedEssentialId((prev) => (prev === sec.id ? null : sec.id))
                  }
                  className="flex min-h-[54px] w-full items-center justify-between gap-2 px-4 py-3 text-left"
                >
                  <div>
                    <p className="text-sm font-bold">{sec.title}</p>
                    <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                      {sec.subtitle}
                    </p>
                  </div>
                  {open ? (
                    <ChevronUp className="h-4 w-4 shrink-0" style={{ color: 'var(--muted)' }} />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0" style={{ color: 'var(--muted)' }} />
                  )}
                </button>
                {open && (
                  <div
                    className="space-y-2.5 border-t px-4 pb-4 pt-3"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    {sec.items.map((item) => (
                      <div
                        key={item.heading}
                        className="rounded-xl border p-3"
                        style={{
                          backgroundColor: 'var(--elevated)',
                          borderColor: 'var(--border)',
                        }}
                      >
                        <p className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                          {item.heading}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text)' }}>
                          {item.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}

          {/* 99 Names of Allah (Asma ul-Husna) */}
          <section
            className="overflow-hidden rounded-2xl border"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: namesOpen ? 'var(--accent)' : 'var(--border)',
            }}
          >
            <button
              type="button"
              onClick={() => setNamesOpen((prev) => !prev)}
              className="flex min-h-[54px] w-full items-center justify-between gap-2 px-4 py-3 text-left"
            >
              <div>
                <p className="text-sm font-bold">99 Names of Allah (Asma ul-Husna)</p>
                <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                  {filteredNames.length} names with simple meanings
                </p>
              </div>
              {namesOpen || essentialSearch.trim().length > 0 ? (
                <ChevronUp className="h-4 w-4 shrink-0" style={{ color: 'var(--muted)' }} />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0" style={{ color: 'var(--muted)' }} />
              )}
            </button>

            {(namesOpen || essentialSearch.trim().length > 0) && (
              <div
                className="space-y-3 border-t px-3 pb-4 pt-3"
                style={{ borderColor: 'var(--border)' }}
              >
                {/* Minimal Swipeable 99 Names Card Deck */}
                {essentialSearch.trim().length === 0 && <NamesOfAllahDeck />}

                <div className="grid grid-cols-2 gap-2">
                  {filteredNames.map((n) => (
                    <div
                      key={n.num}
                      className="rounded-xl p-2.5 text-center"
                      style={{
                        backgroundColor: 'var(--elevated)',
                        border: '1px solid var(--hairline, var(--border))',
                      }}
                    >
                      <p className="text-[9px] font-bold tabular-nums" style={{ color: 'var(--muted)' }}>
                        #{n.num}
                      </p>
                      <p className="arabic-text mt-0.5 text-lg font-bold" style={{ color: 'var(--accent)', lineHeight: 1.5 }}>
                        {n.arabic}
                      </p>
                      <p className="text-[11px] font-semibold leading-tight">{n.transliteration}</p>
                      <p className="mt-0.5 text-[10px] leading-snug" style={{ color: 'var(--muted)' }}>
                        {n.meaning}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
