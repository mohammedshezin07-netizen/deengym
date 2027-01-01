import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  List,
  Quote,
  Sparkles,
} from 'lucide-react';
import { db, type StoryProgressEntry } from '../db/database';
import type { BookDocument } from '../types/books';
import { getLocalDateKey } from '../utils/dates';
import { ImmersionReaderShell, type ImmersionTheme } from './ImmersionReaderShell';
import { StoryIllustration } from './StoryIllustration';
import { StoryQuiz } from './StoryQuiz';

interface BookReaderViewProps {
  book: BookDocument;
  initialChapter?: number;
  initialPage?: number;
  onClose: () => void;
}

export function BookReaderView({
  book,
  initialChapter = 1,
  initialPage = 1,
  onClose,
}: BookReaderViewProps) {
  const safeInitChapterIdx = Math.max(
    0,
    Math.min(book.chapters.length - 1, initialChapter - 1),
  );
  const safeInitPageIdx = Math.max(
    0,
    Math.min(
      (book.chapters[safeInitChapterIdx]?.pages.length ?? 1) - 1,
      initialPage - 1,
    ),
  );

  const [chapterIdx, setChapterIdx] = useState(safeInitChapterIdx);
  const [pageIdx, setPageIdx] = useState(safeInitPageIdx);
  const [showChapters, setShowChapters] = useState(false);
  const [readerTheme, setReaderTheme] = useState<ImmersionTheme>('sepia');
  const [fontSize, setFontSize] = useState(15);
  const [lineHeight, setLineHeight] = useState(1.75);
  const topRef = useRef<HTMLDivElement | null>(null);

  const progressRows = useLiveQuery(() => db.storyProgress.where('kind').equals('book').toArray(), []) ?? [];
  const progressMap = useMemo(() => {
    const map = new Map<string, StoryProgressEntry>();
    for (const row of progressRows) map.set(row.id, row);
    return map;
  }, [progressRows]);

  const chapter = book.chapters[chapterIdx];
  const isQuizView = pageIdx >= chapter.pages.length;
  const page = isQuizView ? null : chapter.pages[pageIdx];
  const chapterKey = `book:${book.id}:ch${chapter.chapterNumber}`;
  const chapterProgress = progressMap.get(chapterKey);
  const isChapterDone = Boolean(chapterProgress?.completed);
  const totalStops = chapter.pages.length + 1; // pages + quiz

  // Persist Continue Reading position in Dexie settings
  useEffect(() => {
    const savePos = async () => {
      const settings = await db.settings.get('default');
      if (!settings) return;
      const existing = settings.lastBookProgress ?? {};
      await db.settings.update('default', {
        lastBookProgress: {
          ...existing,
          [book.id]: {
            chapterNumber: chapter.chapterNumber,
            pageNumber: Math.min(pageIdx + 1, chapter.pages.length),
            updatedAt: getLocalDateKey(),
          },
        },
      });
    };
    void savePos();
  }, [book.id, chapter.chapterNumber, chapter.pages.length, pageIdx]);

  // Smooth scroll back to top on page/chapter turn
  useEffect(() => {
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [chapterIdx, pageIdx]);

  const markChapterRead = async (completed: boolean) => {
    const existing = await db.storyProgress.get(chapterKey);
    await db.storyProgress.put({
      id: chapterKey,
      kind: 'book',
      completed,
      completedAt: completed ? getLocalDateKey() : null,
      bestScore: existing?.bestScore ?? null,
      quizTotal: existing?.quizTotal ?? null,
    });
  };

  const saveQuizScore = async (score: number, total: number) => {
    const existing = await db.storyProgress.get(chapterKey);
    const bestScore = Math.max(existing?.bestScore ?? -1, score);
    await db.storyProgress.put({
      id: chapterKey,
      kind: 'book',
      completed: true,
      completedAt: existing?.completedAt ?? getLocalDateKey(),
      bestScore,
      quizTotal: total,
    });
  };

  const goPrev = () => {
    if (pageIdx > 0) {
      setPageIdx((p) => p - 1);
    } else if (chapterIdx > 0) {
      const prevCh = book.chapters[chapterIdx - 1];
      setChapterIdx((c) => c - 1);
      setPageIdx(prevCh.pages.length - 1);
    }
  };

  const goNext = () => {
    if (pageIdx < chapter.pages.length) {
      setPageIdx((p) => p + 1);
    } else if (chapterIdx < book.chapters.length - 1) {
      setChapterIdx((c) => c + 1);
      setPageIdx(0);
    }
  };

  const isFirstOverall = chapterIdx === 0 && pageIdx === 0;
  const isLastOverall = chapterIdx === book.chapters.length - 1 && isQuizView;
  const completedCount = book.chapters.filter((ch) =>
    Boolean(progressMap.get(`book:${book.id}:ch${ch.chapterNumber}`)?.completed),
  ).length;
  const ribbonPct = Math.round(((pageIdx + 1) / totalStops) * 100);

  const pagesLeft = Math.max(0, chapter.pages.length - (pageIdx + 1));
  const estMinLeft = isQuizView ? 'Quiz' : pagesLeft > 0 ? `~${Math.max(1, pagesLeft * 2)}m left` : 'Last page';

  return (
    <ImmersionReaderShell
      title={book.title}
      subtitle={`Ch ${chapter.chapterNumber}/${book.chapters.length} · ${isQuizView ? 'Reflection Quiz' : `Page ${pageIdx + 1}/${chapter.pages.length}`}`}
      progressPct={ribbonPct}
      etaLabel={estMinLeft}
      theme={readerTheme}
      onThemeChange={setReaderTheme}
      fontSize={fontSize}
      onFontSizeChange={setFontSize}
      lineHeight={lineHeight}
      onLineHeightChange={setLineHeight}
      onClose={onClose}
      onPrev={isFirstOverall ? undefined : goPrev}
      onNext={isLastOverall ? undefined : goNext}
      headerRight={
        <button
          type="button"
          onClick={() => setShowChapters((prev) => !prev)}
          aria-label="Toggle chapter list"
          aria-expanded={showChapters}
          className="flex h-9 w-9 items-center justify-center rounded-xl border"
          style={{
            backgroundColor: showChapters ? 'var(--accent-soft)' : 'var(--elevated)',
            borderColor: showChapters ? 'var(--accent)' : 'var(--border)',
            color: showChapters ? 'var(--accent)' : 'var(--text)',
          }}
        >
          <List className="h-4 w-4" />
        </button>
      }
    >
      <div ref={topRef} />

      {/* Collapsible Chapters Drawer */}
      {showChapters && (
        <div
          className="mx-auto max-w-md border-b px-4 py-3"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
            Chapters ({completedCount}/{book.chapters.length} completed)
          </p>
          <div className="space-y-1.5">
            {book.chapters.map((ch, idx) => {
              const active = idx === chapterIdx;
              const entry = progressMap.get(`book:${book.id}:ch${ch.chapterNumber}`);
              return (
                <button
                  key={ch.chapterNumber}
                  type="button"
                  onClick={() => {
                    setChapterIdx(idx);
                    setPageIdx(0);
                    setShowChapters(false);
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
                      {ch.chapterNumber}. {ch.title}
                    </p>
                    <p className="truncate text-[10px]" style={{ color: 'var(--muted)' }}>
                      {ch.pages.length} pages · ~{ch.readMinutes} min
                    </p>
                  </div>
                  {entry?.completed && (
                    <span
                      className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
                    >
                      <Check className="h-3 w-3" />
                      {entry.bestScore !== null && entry.bestScore !== undefined
                        ? `${entry.bestScore}/${entry.quizTotal ?? 4}`
                        : 'Read'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Content */}
      <article className="mx-auto max-w-md space-y-4 px-4 pb-28 pt-4">
        {/* Chapter banner on Page 1 */}
        {pageIdx === 0 && (
          <div className="space-y-3">
            <StoryIllustration scene={chapter.illustrationId} />
            <div>
              <p
                className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--accent)' }}
              >
                <BookOpen className="h-3 w-3" />
                Chapter {chapter.chapterNumber} · ~{chapter.readMinutes} min read
              </p>
              <h1 className="mt-1 text-xl font-bold leading-snug">{chapter.title}</h1>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                {chapter.subtitle}
              </p>
            </div>
          </div>
        )}

        {/* Active Page Body */}
        {!isQuizView && page && (
          <div className="space-y-4">
            <div className="border-b pb-2" style={{ borderColor: 'var(--border)' }}>
              <p className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                Page {page.pageNumber} of {chapter.pages.length}
              </p>
              <h2 className="mt-0.5 text-base font-bold leading-snug">{page.title}</h2>
            </div>

            <div className="editorial-prose space-y-3.5" style={{ fontSize: `${fontSize}px`, lineHeight }}>
              {page.body
                .split(/\n{2,}/)
                .map((para) => para.trim())
                .filter(Boolean)
                .map((para, i) => (
                  <p
                    key={`${page.pageNumber}-${i}`}
                    className={pageIdx === 0 && i === 0 ? 'editorial-dropcap' : ''}
                    style={{ color: 'var(--text)' }}
                  >
                    {para}
                  </p>
                ))}
            </div>

            {page.quoteBox && (
              <blockquote
                className="rounded-2xl border p-4"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--accent)',
                }}
              >
                <div className="flex items-start gap-2.5">
                  <Quote className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
                  <div className="space-y-1.5">
                    <p
                      className="text-sm italic leading-relaxed"
                      style={{ color: 'var(--text)' }}
                    >
                      “{page.quoteBox.text}”
                    </p>
                    <p
                      className="text-[11px] font-semibold"
                      style={{ color: 'var(--accent)' }}
                    >
                      — {page.quoteBox.source}
                    </p>
                  </div>
                </div>
              </blockquote>
            )}
          </div>
        )}

        {/* End-of-Chapter Reflection Quiz */}
        {isQuizView && (
          <div className="space-y-4">
            <div
              className="rounded-2xl border p-4"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--accent)',
              }}
            >
              <p
                className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide"
                style={{ color: 'var(--accent)' }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Chapter {chapter.chapterNumber} Complete
              </p>
              <p className="mt-1 text-sm font-bold">{chapter.title}</p>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                Reflect on what touched your heart in this chapter with a quick 4-question check.
              </p>
              <button
                type="button"
                onClick={() => void markChapterRead(!isChapterDone)}
                className="mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold"
                style={{
                  backgroundColor: isChapterDone ? 'var(--accent)' : 'var(--elevated)',
                  borderColor: isChapterDone ? 'transparent' : 'var(--border)',
                  color: isChapterDone ? 'var(--bg)' : 'var(--text)',
                }}
              >
                <Check className="h-3.5 w-3.5" />
                <span>{isChapterDone ? 'Marked as Read' : 'Mark Chapter Read'}</span>
              </button>
            </div>

            <StoryQuiz
              questions={chapter.quiz}
              bestScore={chapterProgress?.bestScore}
              onComplete={(score, total) => void saveQuizScore(score, total)}
            />
          </div>
        )}

        {/* Page Indicator Dots */}
        <div className="flex items-center justify-center gap-1.5 pt-2">
          {Array.from({ length: totalStops }).map((_, idx) => {
            const active = idx === pageIdx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setPageIdx(idx)}
                aria-label={idx === chapter.pages.length ? 'Go to chapter quiz' : `Go to page ${idx + 1}`}
                className="h-2 rounded-full transition-all"
                style={{
                  width: active ? '20px' : '8px',
                  backgroundColor: active ? 'var(--accent)' : 'var(--border)',
                }}
              />
            );
          })}
        </div>

        {/* Bottom Prev / Next Navigation */}
        <div className="grid grid-cols-2 gap-2 pt-2">
          <button
            type="button"
            disabled={isFirstOverall}
            onClick={goPrev}
            className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border text-xs font-semibold disabled:opacity-40"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            <ChevronLeft className="h-4 w-4" />
            <span>{pageIdx === 0 && chapterIdx > 0 ? 'Prev Chapter' : 'Prev Page'}</span>
          </button>

          <button
            type="button"
            disabled={isLastOverall}
            onClick={goNext}
            className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border text-xs font-semibold disabled:opacity-40"
            style={{
              backgroundColor: 'var(--accent)',
              borderColor: 'transparent',
              color: 'var(--bg)',
            }}
          >
            <span>
              {pageIdx === chapter.pages.length - 1
                ? 'Chapter Quiz'
                : isQuizView
                  ? chapterIdx < book.chapters.length - 1
                    ? 'Next Chapter'
                    : 'Finished'
                  : 'Next Page'}
            </span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </article>
    </ImmersionReaderShell>
  );
}
