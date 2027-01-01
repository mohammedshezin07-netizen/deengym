import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  HeartHandshake,
  List,
  Quote,
  Sparkles,
  X,
} from 'lucide-react';
import { db, type StoryProgressEntry } from '../db/database';
import type { ProphetDocument, ProphetVocabTerm } from '../types/prophets';
import { getLocalDateKey } from '../utils/dates';
import { ImmersionReaderShell, type ImmersionTheme } from './ImmersionReaderShell';
import { StoryIllustration } from './StoryIllustration';
import { StoryQuiz } from './StoryQuiz';

interface ProphetArcReaderProps {
  prophet: ProphetDocument;
  initialEpisode?: number;
  onClose: () => void;
}

export function ProphetArcReader({
  prophet,
  initialEpisode = 1,
  onClose,
}: ProphetArcReaderProps) {
  const safeInitIdx = Math.max(0, Math.min(prophet.episodes.length - 1, initialEpisode - 1));
  const [epIdx, setEpIdx] = useState(safeInitIdx);
  const [showEpisodes, setShowEpisodes] = useState(false);
  const [readerTheme, setReaderTheme] = useState<ImmersionTheme>('sepia');
  const [fontSize, setFontSize] = useState(15);
  const [lineHeight, setLineHeight] = useState(1.8);
  const [scrollPct, setScrollPct] = useState(0);
  const [activeTerm, setActiveTerm] = useState<ProphetVocabTerm | null>(null);
  const topRef = useRef<HTMLDivElement | null>(null);

  const progressRows =
    useLiveQuery(
      () => db.storyProgress.where('kind').equals('prophet').toArray(),
      [],
    ) ?? [];
  const progressMap = useMemo(() => {
    const map = new Map<string, StoryProgressEntry>();
    for (const row of progressRows) map.set(row.id, row);
    return map;
  }, [progressRows]);

  const episode = prophet.episodes[epIdx];
  const epKey = `prophet-arc:${prophet.slug}:ep${episode.episodeNumber}`;
  const epProgress = progressMap.get(epKey);
  const isEpDone = Boolean(epProgress?.completed);

  // Persist Continue Reading position in Dexie settings
  useEffect(() => {
    const savePos = async () => {
      const settings = await db.settings.get('default');
      if (!settings) return;
      const existing = settings.lastProphetProgress ?? {};
      await db.settings.update('default', {
        lastProphetSlug: prophet.slug,
        lastProphetProgress: {
          ...existing,
          [prophet.slug]: {
            episodeNumber: episode.episodeNumber,
            updatedAt: getLocalDateKey(),
          },
        },
      });
    };
    void savePos();
  }, [prophet.slug, episode.episodeNumber]);

  // Reset scroll & active vocab popover when switching episodes
  useEffect(() => {
    setActiveTerm(null);
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [epIdx]);

  // Scroll progress ribbon
  useEffect(() => {
    const handleScroll = () => {
      const doc = document.documentElement;
      const total = doc.scrollHeight - window.innerHeight;
      if (total <= 0) {
        setScrollPct(100);
        return;
      }
      setScrollPct(Math.max(0, Math.min(100, Math.round((window.scrollY / total) * 100))));
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [epIdx]);

  const toggleEpisodeDone = async (completed: boolean) => {
    const existing = await db.storyProgress.get(epKey);
    await db.storyProgress.put({
      id: epKey,
      kind: 'prophet',
      completed,
      completedAt: completed ? getLocalDateKey() : null,
      bestScore: existing?.bestScore ?? null,
      quizTotal: existing?.quizTotal ?? null,
    });
  };

  const saveQuizScore = async (score: number, total: number) => {
    const existing = await db.storyProgress.get(epKey);
    const bestScore = Math.max(existing?.bestScore ?? -1, score);
    await db.storyProgress.put({
      id: epKey,
      kind: 'prophet',
      completed: true,
      completedAt: existing?.completedAt ?? getLocalDateKey(),
      bestScore,
      quizTotal: total,
    });
  };

  const renderNarrativeWithVocab = (text: string) => {
    const vocab = episode.vocab ?? {};
    const parts = text.split(/(\{\{term:[^}]+\}\})/g);
    return parts.map((part, i) => {
      const match = /^\{\{term:([^}]+)\}\}$/.exec(part);
      if (!match) return <span key={i}>{part}</span>;
      const key = match[1].trim();
      const entry = vocab[key];
      if (!entry) return <span key={i}>{key}</span>;
      return (
        <button
          key={i}
          type="button"
          onClick={() => setActiveTerm(entry)}
          className="mx-0.5 inline-flex items-center rounded-md border px-1.5 py-0.5 text-[0.9em] font-semibold leading-none transition-colors"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--accent)',
            color: 'var(--accent)',
          }}
        >
          {entry.term}
        </button>
      );
    });
  };

  const completedCount = prophet.episodes.filter((e) =>
    Boolean(progressMap.get(`prophet-arc:${prophet.slug}:ep${e.episodeNumber}`)?.completed),
  ).length;

  const estMinLeft = `~${Math.max(1, Math.round(episode.estimatedReadMinutes * (1 - scrollPct / 100)))}m left`;

  return (
    <ImmersionReaderShell
      title={prophet.name}
      subtitle={`Ep ${episode.episodeNumber}/${prophet.episodes.length}`}
      progressPct={scrollPct}
      etaLabel={estMinLeft}
      theme={readerTheme}
      onThemeChange={setReaderTheme}
      fontSize={fontSize}
      onFontSizeChange={setFontSize}
      lineHeight={lineHeight}
      onLineHeightChange={setLineHeight}
      onClose={onClose}
      onPrev={epIdx > 0 ? () => setEpIdx((i) => Math.max(0, i - 1)) : undefined}
      onNext={epIdx < prophet.episodes.length - 1 ? () => setEpIdx((i) => Math.min(prophet.episodes.length - 1, i + 1)) : undefined}
      headerRight={
        <button
          type="button"
          onClick={() => setShowEpisodes((p) => !p)}
          aria-label="Toggle episode list"
          aria-expanded={showEpisodes}
          className="flex h-9 w-9 items-center justify-center rounded-xl border"
          style={{
            backgroundColor: showEpisodes ? 'var(--accent-soft)' : 'var(--elevated)',
            borderColor: showEpisodes ? 'var(--accent)' : 'var(--border)',
            color: showEpisodes ? 'var(--accent)' : 'var(--text)',
          }}
        >
          <List className="h-4 w-4" />
        </button>
      }
    >
      <div ref={topRef} />

      {/* Collapsible Episode Drawer */}
      {showEpisodes && (
        <div
          className="mx-auto max-w-md border-b px-4 py-3"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <p
            className="mb-2 text-[11px] font-bold uppercase tracking-wide"
            style={{ color: 'var(--muted)' }}
          >
            {prophet.name} · {completedCount}/{prophet.episodes.length} completed
          </p>
          <div className="max-h-72 space-y-1.5 overflow-y-auto pr-0.5">
            {prophet.episodes.map((ep, idx) => {
              const active = idx === epIdx;
              const entry = progressMap.get(
                `prophet-arc:${prophet.slug}:ep${ep.episodeNumber}`,
              );
              return (
                <button
                  key={ep.episodeNumber}
                  type="button"
                  onClick={() => {
                    setEpIdx(idx);
                    setShowEpisodes(false);
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--elevated)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">
                      Ep {ep.episodeNumber}: {ep.title}
                    </p>
                    <p className="truncate text-[10px]" style={{ color: 'var(--muted)' }}>
                      {ep.keyQuranRefs.join(', ')} · ~{ep.estimatedReadMinutes} min
                    </p>
                  </div>
                  {entry?.completed && (
                    <span
                      className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
                    >
                      <Check className="h-3 w-3" />
                      {entry.bestScore !== null && entry.bestScore !== undefined
                        ? `${entry.bestScore}/${entry.quizTotal ?? ep.quiz.length}`
                        : 'Read'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Episode Content */}
      <article className="mx-auto max-w-md space-y-4 px-4 pb-28 pt-4">
        <StoryIllustration scene={episode.illustrationId} />

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p
              className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider"
              style={{ color: 'var(--accent)' }}
            >
              <BookOpen className="h-3 w-3" />
              Episode {episode.episodeNumber} of {prophet.episodes.length}
            </p>
            <button
              type="button"
              onClick={() => void toggleEpisodeDone(!isEpDone)}
              aria-pressed={isEpDone}
              className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border px-2.5 text-[10px] font-semibold"
              style={{
                backgroundColor: isEpDone ? 'var(--accent)' : 'var(--elevated)',
                borderColor: isEpDone ? 'transparent' : 'var(--border)',
                color: isEpDone ? 'var(--bg)' : 'var(--muted)',
              }}
            >
              <Check className="h-3 w-3" />
              <span>{isEpDone ? 'Read' : 'Mark Read'}</span>
            </button>
          </div>
          <h1 className="mt-1 text-xl font-bold leading-snug">{episode.title}</h1>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {episode.keyQuranRefs.map((ref) => (
              <span
                key={ref}
                className="rounded-md border px-2 py-0.5 text-[10px] font-semibold tabular-nums"
                style={{
                  backgroundColor: 'var(--elevated)',
                  borderColor: 'var(--border)',
                  color: 'var(--accent)',
                }}
              >
                Quran {ref}
              </span>
            ))}
          </div>
        </div>

        {/* Story Blocks */}
        <div className="space-y-4">
          {episode.storyBlocks.map((block, idx) => {
            if (block.type === 'narrative') {
              return (
                <p
                  key={idx}
                  className="leading-relaxed"
                  style={{ fontSize: `${fontSize}px`, lineHeight, color: 'var(--text)' }}
                >
                  {renderNarrativeWithVocab(block.text)}
                </p>
              );
            }
            if (block.type === 'quoteBox') {
              return (
                <blockquote
                  key={idx}
                  className="rounded-2xl border p-4"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--accent)',
                  }}
                >
                  <div className="flex items-start gap-2.5">
                    <Quote
                      className="mt-0.5 h-4 w-4 shrink-0"
                      style={{ color: 'var(--accent)' }}
                    />
                    <div className="space-y-1.5">
                      <p className="text-sm italic leading-relaxed" style={{ color: 'var(--text)' }}>
                        “{block.text}”
                      </p>
                      <p className="text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>
                        — {block.source}
                      </p>
                      {block.note && (
                        <p className="text-[11px] leading-snug" style={{ color: 'var(--muted)' }}>
                          {block.note}
                        </p>
                      )}
                    </div>
                  </div>
                </blockquote>
              );
            }
            return (
              <section
                key={idx}
                className="rounded-2xl border p-4"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--accent)',
                }}
              >
                <p
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide"
                  style={{ color: 'var(--accent)' }}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {block.title || 'Reflection & Life Lesson'}
                </p>
                <p className="mt-2 text-sm font-semibold leading-snug" style={{ color: 'var(--text)' }}>
                  {block.prompt}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                  {block.lesson}
                </p>
              </section>
            );
          })}
        </div>

        {/* Dua of the Prophet */}
        {episode.duaOfTheProphet && (
          <section
            className="space-y-2.5 rounded-2xl border p-4"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--accent)',
            }}
          >
            <p
              className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide"
              style={{ color: 'var(--accent)' }}
            >
              <HeartHandshake className="h-3.5 w-3.5" />
              Dua of {prophet.name}
            </p>
            <p
              dir="rtl"
              className="arabic-text text-right text-xl font-semibold leading-loose"
              style={{ color: 'var(--accent)', lineHeight: 2.0 }}
            >
              {episode.duaOfTheProphet.arabic}
            </p>
            <p className="text-xs font-medium italic leading-relaxed" style={{ color: 'var(--text)' }}>
              {episode.duaOfTheProphet.transliteration}
            </p>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text)' }}>
              “{episode.duaOfTheProphet.meaning}”
            </p>
            <p className="text-[11px] leading-snug" style={{ color: 'var(--muted)' }}>
              {episode.duaOfTheProphet.context}
              {episode.duaOfTheProphet.source ? ` · ${episode.duaOfTheProphet.source}` : ''}
            </p>
          </section>
        )}

        {/* Reflection Quiz */}
        <section className="space-y-2 pt-1">
          <p
            className="text-[11px] font-bold uppercase tracking-wider"
            style={{ color: 'var(--muted)' }}
          >
            Episode {episode.episodeNumber} Reflection Quiz
          </p>
          <StoryQuiz
            questions={episode.quiz}
            bestScore={epProgress?.bestScore}
            onComplete={(score, total) => void saveQuizScore(score, total)}
          />
        </section>

        {/* Prev / Next Episode */}
        <div className="grid grid-cols-2 gap-2 pt-2">
          <button
            type="button"
            disabled={epIdx === 0}
            onClick={() => setEpIdx((i) => Math.max(0, i - 1))}
            className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border text-xs font-semibold disabled:opacity-40"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Prev Episode</span>
          </button>

          <button
            type="button"
            disabled={epIdx >= prophet.episodes.length - 1}
            onClick={() => setEpIdx((i) => Math.min(prophet.episodes.length - 1, i + 1))}
            className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border text-xs font-semibold disabled:opacity-40"
            style={{
              backgroundColor: 'var(--accent)',
              borderColor: 'transparent',
              color: 'var(--bg)',
            }}
          >
            <span>
              {epIdx >= prophet.episodes.length - 1 ? 'Arc Complete' : 'Next Episode'}
            </span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </article>

      {/* Tappable Arabic Vocabulary Popover */}
      {activeTerm && (
        <div
          className="fixed inset-x-0 bottom-20 z-30 mx-auto max-w-md px-4"
          role="dialog"
          aria-label={`Meaning of ${activeTerm.term}`}
        >
          <div
            className="flex items-start justify-between gap-3 rounded-2xl border p-3.5 shadow-lg"
            style={{
              backgroundColor: 'var(--elevated)',
              borderColor: 'var(--accent)',
            }}
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold" style={{ color: 'var(--accent)' }}>
                  {activeTerm.term}
                </p>
                {activeTerm.arabic && (
                  <p className="arabic-text text-base font-bold" style={{ color: 'var(--text)' }}>
                    {activeTerm.arabic}
                  </p>
                )}
              </div>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text)' }}>
                {activeTerm.meaning}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTerm(null)}
              aria-label="Close definition"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--muted)',
              }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </ImmersionReaderShell>
  );
}
