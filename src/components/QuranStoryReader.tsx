import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Heart,
  History,
  Minus,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { db, updateSettings, type QuranStoryLogEntry } from '../db/database';
import type {
  QuranStoryBlock,
  QuranStorySurah,
  StoryVocabTerm,
} from '../types/quranStories';
import { getLocalDateKey } from '../utils/dates';
import { registerBackHandler } from '../utils/backStack';
import { triggerLightHaptic, triggerSuccessHaptic } from '../utils/haptics';
import { useKeepScreenAwake } from '../utils/keepAwake';
import { getQuranStoryEpisodeId } from '../utils/quranStoriesLoader';
import { StoryIllustration } from './StoryIllustration';

type StoryReaderTheme = 'cream' | 'sepia' | 'forest' | 'midnight-gold' | 'amoled';

const READER_THEMES: { id: StoryReaderTheme; label: string; dot: string }[] = [
  { id: 'cream', label: 'Cream', dot: '#fbf8f1' },
  { id: 'sepia', label: 'Sepia', dot: '#f5ecd7' },
  { id: 'forest', label: 'Forest', dot: '#10221c' },
  { id: 'midnight-gold', label: 'Gold', dot: '#d4af37' },
  { id: 'amoled', label: 'AMOLED', dot: '#000000' },
];

const CONFETTI_PIECES = [
  { tx: '-55px', ty: '-68px', color: '#10b981' },
  { tx: '-26px', ty: '-82px', color: '#f59e0b' },
  { tx: '0px', ty: '-92px', color: '#38bdf8' },
  { tx: '28px', ty: '-80px', color: '#f472b6' },
  { tx: '58px', ty: '-65px', color: '#fbbf24' },
  { tx: '-44px', ty: '-36px', color: '#34d399' },
  { tx: '42px', ty: '-38px', color: '#a78bfa' },
  { tx: '-14px', ty: '-58px', color: '#fde047' },
];

interface QuranStoryReaderProps {
  surah: QuranStorySurah;
  initialEpisodeNumber: number;
  onBack: () => void;
}

export function QuranStoryReader({
  surah,
  initialEpisodeNumber,
  onBack,
}: QuranStoryReaderProps) {
  useKeepScreenAwake(true);
  const [episodeNum, setEpisodeNum] = useState(initialEpisodeNumber);
  const [readerTheme, setReaderTheme] = useState<StoryReaderTheme>('sepia');
  const [fontSize, setFontSize] = useState(15);
  const [scrollPct, setScrollPct] = useState(0);
  const [openHistorical, setOpenHistorical] = useState<Set<number>>(() => new Set());
  const [activeVocab, setActiveVocab] = useState<StoryVocabTerm | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [savedNoteToast, setSavedNoteToast] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [heartPop, setHeartPop] = useState(false);

  useEffect(() => registerBackHandler(2, onBack), [onBack]);

  const rootRef = useRef<HTMLDivElement | null>(null);

  const episode = useMemo(
    () =>
      surah.episodes.find((e) => e.episodeNumber === episodeNum) ??
      surah.episodes[0],
    [surah, episodeNum],
  );

  const episodeId = getQuranStoryEpisodeId(surah.surahNumber, episode.episodeNumber);
  const logEntry = useLiveQuery(
    () => db.quranStoryLogs.get(episodeId),
    [episodeId],
  );

  // Sync last read pointer for Continue Reading hero card
  useEffect(() => {
    void updateSettings({
      lastQuranStory: {
        surahNumber: surah.surahNumber,
        episodeNumber: episode.episodeNumber,
      },
    });
  }, [surah.surahNumber, episode.episodeNumber]);

  // Sync reflection draft when switching episodes
  useEffect(() => {
    setNoteDraft(logEntry?.reflectionNote ?? '');
  }, [episodeId, logEntry?.reflectionNote]);

  // Scroll back to top smoothly when switching episodes
  useEffect(() => {
    const scrollParent = rootRef.current?.closest('.scroll-area');
    if (scrollParent) scrollParent.scrollTo({ top: 0, behavior: 'smooth' });
    setScrollPct(0);
    setActiveVocab(null);
    setOpenHistorical(new Set());
  }, [episodeId]);

  // Track live reading progress ribbon from parent `.scroll-area`
  useEffect(() => {
    const scrollParent = rootRef.current?.closest('.scroll-area') as HTMLElement | null;
    if (!scrollParent) return;

    const onScroll = () => {
      const max = scrollParent.scrollHeight - scrollParent.clientHeight;
      if (max <= 0) {
        setScrollPct(100);
        return;
      }
      setScrollPct(Math.min(100, Math.max(0, Math.round((scrollParent.scrollTop / max) * 100))));
    };

    onScroll();
    scrollParent.addEventListener('scroll', onScroll, { passive: true });
    return () => scrollParent.removeEventListener('scroll', onScroll);
  }, [episodeId]);

  const upsertLog = async (patch: Partial<Omit<QuranStoryLogEntry, 'id'>>) => {
    const todayKey = getLocalDateKey();
    const existing = await db.quranStoryLogs.get(episodeId);
    await db.quranStoryLogs.put({
      id: episodeId,
      surahNumber: surah.surahNumber,
      episodeNumber: episode.episodeNumber,
      completed: existing?.completed ?? false,
      completedAt: existing?.completedAt ?? null,
      bookmarked: existing?.bookmarked ?? false,
      reflectionNote: existing?.reflectionNote ?? '',
      updatedAt: todayKey,
      ...patch,
    });
  };

  const handleToggleBookmark = async () => {
    const nextBookmarked = !(logEntry?.bookmarked ?? false);
    await upsertLog({ bookmarked: nextBookmarked });
    void triggerLightHaptic();
    if (nextBookmarked) {
      setHeartPop(true);
      window.setTimeout(() => setHeartPop(false), 320);
    }
  };

  const handleSaveNote = async () => {
    await upsertLog({ reflectionNote: noteDraft.trim() });
    void triggerLightHaptic();
    setSavedNoteToast(true);
    window.setTimeout(() => setSavedNoteToast(false), 2000);
  };

  const handleCompleteEpisode = async () => {
    const alreadyDone = Boolean(logEntry?.completed);
    await upsertLog({
      completed: true,
      completedAt: getLocalDateKey(),
    });
    void triggerSuccessHaptic();
    if (!alreadyDone) {
      setCelebrating(true);
      window.setTimeout(() => setCelebrating(false), 1800);
    }
  };

  const hasNextEpisode = episode.episodeNumber < surah.episodes.length;
  const isCompleted = Boolean(logEntry?.completed);
  const isBookmarked = Boolean(logEntry?.bookmarked);

  const renderNarrativeWithVocab = (text: string) => {
    const parts = text.split(/(\{\{term:[^}]+\}\})/g);
    return parts.map((part, idx) => {
      const match = /^\{\{term:([^}]+)\}\}$/.exec(part);
      if (!match) return <span key={idx}>{part}</span>;
      const key = match[1].trim();
      const vocab = episode.vocab[key];
      if (!vocab) return <span key={idx}>{key}</span>;
      return (
        <button
          key={idx}
          type="button"
          onClick={() => {
            setActiveVocab(vocab);
            void triggerLightHaptic();
          }}
          className="mx-0.5 inline-flex items-baseline rounded-md border px-1.5 py-0.5 font-semibold leading-tight transition-transform active:scale-95"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--accent)',
            color: 'var(--accent)',
            fontSize: '0.92em',
          }}
        >
          {vocab.term}
        </button>
      );
    });
  };

  const renderBlock = (block: QuranStoryBlock, idx: number) => {
    if (block.type === 'narrative') {
      return (
        <p
          key={idx}
          className="qs-reveal leading-[1.8]"
          style={{
            fontSize: `${fontSize}px`,
            color: 'var(--text)',
            animationDelay: `${Math.min(idx * 45, 220)}ms`,
          }}
        >
          {renderNarrativeWithVocab(block.text)}
        </p>
      );
    }

    if (block.type === 'quote') {
      return (
        <blockquote
          key={idx}
          className="qs-reveal rounded-2xl border-l-4 border px-4 py-3.5"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--accent)',
            animationDelay: `${Math.min(idx * 45, 220)}ms`,
          }}
        >
          <span
            className="mb-1.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums"
            style={{
              backgroundColor: 'var(--surface)',
              color: 'var(--accent)',
            }}
          >
            Quran {block.verseRef}
          </span>
          <p
            className="font-semibold leading-relaxed"
            style={{ fontSize: `${fontSize + 1}px`, color: 'var(--text)' }}
          >
            &ldquo;{block.text}&rdquo;
          </p>
          {block.note && (
            <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
              {block.note}
            </p>
          )}
        </blockquote>
      );
    }

    if (block.type === 'historical') {
      const open = openHistorical.has(idx);
      return (
        <section
          key={idx}
          className="qs-reveal overflow-hidden rounded-2xl border"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: open ? 'var(--accent)' : 'var(--border)',
            animationDelay: `${Math.min(idx * 45, 220)}ms`,
          }}
        >
          <button
            type="button"
            onClick={() => {
              setOpenHistorical((prev) => {
                const next = new Set(prev);
                if (next.has(idx)) next.delete(idx);
                else next.add(idx);
                return next;
              });
            }}
            aria-expanded={open}
            className="flex min-h-[48px] w-full items-center justify-between gap-2 px-4 py-3 text-left"
          >
            <span className="inline-flex items-center gap-2 text-xs font-semibold">
              <History className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <span>Historical Snapshot: {block.title}</span>
            </span>
            {open ? (
              <ChevronUp className="h-4 w-4 shrink-0" style={{ color: 'var(--muted)' }} />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" style={{ color: 'var(--muted)' }} />
            )}
          </button>
          {open && (
            <p
              className="border-t px-4 pb-4 pt-3 text-xs leading-relaxed"
              style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
            >
              {block.text}
            </p>
          )}
        </section>
      );
    }

    // Pause & Reflect card
    return (
      <section
        key={idx}
        className="qs-reveal rounded-2xl border p-4"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--accent)',
          animationDelay: `${Math.min(idx * 45, 220)}ms`,
        }}
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide"
            style={{ color: 'var(--accent)' }}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Pause &amp; Reflect</span>
          </span>
          <button
            type="button"
            onClick={() => void handleToggleBookmark()}
            aria-pressed={isBookmarked}
            aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark episode'}
            className={`flex h-8 w-8 items-center justify-center rounded-xl border ${heartPop ? 'qs-pop' : ''}`}
            style={{
              backgroundColor: isBookmarked ? 'var(--accent-soft)' : 'var(--elevated)',
              borderColor: isBookmarked ? 'var(--accent)' : 'var(--border)',
              color: isBookmarked ? 'var(--accent)' : 'var(--muted)',
            }}
          >
            <Heart className="h-4 w-4" fill={isBookmarked ? 'currentColor' : 'none'} />
          </button>
        </div>

        <p className="text-sm font-medium leading-relaxed" style={{ color: 'var(--text)' }}>
          {block.prompt}
        </p>
        <p className="mt-1.5 text-[11px] italic" style={{ color: 'var(--muted)' }}>
          {block.encouragement}
        </p>

        <div className="mt-3 space-y-2">
          <textarea
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            placeholder="Write a quick private reflection (saved offline)…"
            rows={2}
            className="w-full rounded-xl border p-2.5 text-xs leading-relaxed outline-none"
            style={{
              backgroundColor: 'var(--elevated)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px]" style={{ color: 'var(--accent)' }}>
              {savedNoteToast ? '✓ Reflection saved offline' : ''}
            </span>
            <button
              type="button"
              onClick={() => void handleSaveNote()}
              className="min-h-[34px] rounded-xl px-3 text-[11px] font-semibold"
              style={{
                backgroundColor: 'var(--elevated)',
                border: '1px solid var(--border)',
                color: 'var(--text)',
              }}
            >
              Save Reflection
            </button>
          </div>
        </div>
      </section>
    );
  };

  return (
    <div
      ref={rootRef}
      data-story-theme={readerTheme}
      className="relative min-h-full transition-colors duration-200"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      {/* Sticky Header with Animated Reading Progress Ribbon */}
      <div
        className="sticky top-0 z-20 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
        }}
      >
        {/* Top Live Progress Ribbon */}
        <div
          className="h-1 w-full overflow-hidden"
          style={{ backgroundColor: 'var(--elevated)' }}
        >
          <div
            className="h-full transition-all duration-150 ease-out"
            style={{
              width: `${scrollPct}%`,
              backgroundColor: 'var(--accent)',
            }}
          />
        </div>

        <div className="mx-auto flex max-w-md items-center justify-between gap-2 px-3 py-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Quran Stories Hub"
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
              {surah.surahNumber}. {surah.englishName}
            </p>
            <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
              Episode {episode.episodeNumber}/{surah.episodes.length} · {episode.verseRange}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void handleToggleBookmark()}
            aria-pressed={isBookmarked}
            aria-label="Bookmark episode"
            className={`tap-target flex items-center justify-center rounded-xl border ${heartPop ? 'qs-pop' : ''}`}
            style={{
              backgroundColor: isBookmarked ? 'var(--accent-soft)' : 'var(--elevated)',
              borderColor: isBookmarked ? 'var(--accent)' : 'var(--border)',
              color: isBookmarked ? 'var(--accent)' : 'var(--muted)',
            }}
          >
            <Heart className="h-4 w-4" fill={isBookmarked ? 'currentColor' : 'none'} />
          </button>
        </div>

        {/* Reader Theme & Font Controls */}
        <div className="mx-auto flex max-w-md items-center justify-between gap-2 px-3 pb-2">
          <div className="flex items-center gap-1">
            {READER_THEMES.map((t) => {
              const active = readerTheme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setReaderTheme(t.id)}
                  aria-pressed={active}
                  className="inline-flex min-h-[28px] items-center gap-1 rounded-lg border px-1.5 text-[10px] font-semibold"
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
              aria-label="Decrease font size"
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
              aria-label="Increase font size"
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

      {/* Main Story Flow */}
      <div className="mx-auto max-w-md space-y-4 px-4 py-5 pb-12">
        <StoryIllustration scene={episode.scene} />

        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>
            <span>Episode {episode.episodeNumber}</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {episode.readMinutes} min read
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight leading-snug">
            {episode.title}
          </h1>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
            Verses {episode.verseRange} · Tap highlighted words for meanings
          </p>
        </div>

        {/* Story Blocks */}
        <div className="space-y-4">
          {episode.blocks.map((block, idx) => renderBlock(block, idx))}
        </div>

        {/* Episode Complete Celebration & Navigation */}
        <div className="relative pt-2">
          {celebrating && (
            <div
              className="pointer-events-none absolute top-0 left-1/2 z-30 -translate-x-1/2"
              aria-hidden="true"
            >
              {CONFETTI_PIECES.map((piece, idx) => (
                <span
                  key={idx}
                  className="qs-confetti absolute h-2.5 w-2.5 rounded-sm"
                  style={
                    {
                      backgroundColor: piece.color,
                      '--tx': piece.tx,
                      '--ty': piece.ty,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          )}

          {celebrating && (
            <div
              role="status"
              className="mb-3 rounded-xl border px-3 py-2 text-center text-xs font-semibold"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent)',
                color: 'var(--accent)',
              }}
            >
              +1 Episode Completed — Alhamdulillah!
            </div>
          )}

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => void handleCompleteEpisode()}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold transition-transform active:scale-[0.98]"
              style={{
                backgroundColor: isCompleted ? 'var(--accent-soft)' : 'var(--accent)',
                border: isCompleted ? '1px solid var(--accent)' : 'none',
                color: isCompleted ? 'var(--accent)' : 'var(--bg)',
              }}
            >
              <Check className="h-4 w-4" strokeWidth={2.5} />
              <span>
                {isCompleted ? 'Episode Completed ✓' : 'Complete Episode'}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={episode.episodeNumber <= 1}
                onClick={() => setEpisodeNum((n) => Math.max(1, n - 1))}
                className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border text-xs font-semibold disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Previous</span>
              </button>

              {hasNextEpisode ? (
                <button
                  type="button"
                  onClick={() => setEpisodeNum((n) => n + 1)}
                  className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--accent)',
                    color: 'var(--accent)',
                  }}
                >
                  <span>Next Episode</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onBack}
                  className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  <span>All Stories</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Cute Smooth Vocabulary Popover */}
      {activeVocab && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveVocab(null)}
        >
          <div
            className="safe-bottom w-full max-w-[390px] rounded-3xl border p-4 shadow-2xl"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--accent)',
              color: 'var(--text)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                {activeVocab.arabic && (
                  <p className="arabic-text text-xl font-bold" style={{ color: 'var(--accent)', lineHeight: 1.5 }}>
                    {activeVocab.arabic}
                  </p>
                )}
                <h2 className="text-base font-bold">{activeVocab.term}</h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveVocab(null)}
                aria-label="Close definition"
                className="flex h-8 w-8 items-center justify-center rounded-xl border"
                style={{
                  backgroundColor: 'var(--elevated)',
                  borderColor: 'var(--border)',
                  color: 'var(--muted)',
                }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--text)' }}>
              {activeVocab.meaning}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
