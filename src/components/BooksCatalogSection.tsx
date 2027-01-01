import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BookOpen, CheckCircle2, Clock, Loader2, PlayCircle } from 'lucide-react';
import { db } from '../db/database';
import type { BookCatalogEntry, BookDocument } from '../types/books';
import { loadBookByFilename, loadBooksCatalog } from '../utils/booksLoader';
import { StoryIllustration } from './StoryIllustration';

interface BooksCatalogSectionProps {
  category: 'seerah' | 'quran';
  heading?: string;
  onOpenBook: (book: BookDocument, chapterNumber: number, pageNumber: number) => void;
}

export function BooksCatalogSection({
  category,
  heading,
  onOpenBook,
}: BooksCatalogSectionProps) {
  const [books, setBooks] = useState<BookCatalogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const settings = useLiveQuery(() => db.settings.get('default'));
  const bookProgressRows =
    useLiveQuery(() => db.storyProgress.where('kind').equals('book').toArray(), []) ?? [];

  const completedByBook = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of bookProgressRows) {
      if (!row.completed) continue;
      // format: "book:<bookId>:ch<N>"
      const parts = row.id.split(':');
      if (parts.length === 3 && parts[0] === 'book') {
        const bookId = parts[1];
        map.set(bookId, (map.get(bookId) ?? 0) + 1);
      }
    }
    return map;
  }, [bookProgressRows]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    loadBooksCatalog()
      .then((catalog) => {
        if (!active) return;
        setBooks(catalog.books.filter((b) => b.category === category));
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Could not load books catalog.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [category]);

  const handleOpen = async (entry: BookCatalogEntry) => {
    setOpeningId(entry.id);
    setError(null);
    try {
      const doc = await loadBookByFilename(entry.filename);
      const saved = settings?.lastBookProgress?.[entry.id];
      onOpenBook(doc, saved?.chapterNumber ?? 1, saved?.pageNumber ?? 1);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not open book.');
    } finally {
      setOpeningId(null);
    }
  };

  if (loading) {
    return (
      <div
        className="flex items-center justify-center gap-2 rounded-2xl border p-4 text-xs"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
          color: 'var(--muted)',
        }}
      >
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Loading offline books…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div
        className="rounded-2xl border p-3.5 text-xs"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
          color: 'var(--muted)',
        }}
      >
        {error}
      </div>
    );
  }

  if (books.length === 0) return null;

  return (
    <section className="space-y-2.5">
      {heading && (
        <div className="flex items-center justify-between">
          <p
            className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider"
            style={{ color: 'var(--accent)' }}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>{heading}</span>
          </p>
          <span className="text-[10px]" style={{ color: 'var(--muted)' }}>
            {books.length} {books.length === 1 ? 'book' : 'books'} · Offline
          </span>
        </div>
      )}

      <div className="space-y-2.5">
        {books.map((entry) => {
          const saved = settings?.lastBookProgress?.[entry.id];
          const doneChapters = completedByBook.get(entry.id) ?? 0;
          const pct = Math.min(
            100,
            Math.round((doneChapters / Math.max(1, entry.chapterCount)) * 100),
          );
          const isOpening = openingId === entry.id;

          return (
            <button
              key={entry.id}
              type="button"
              onClick={() => void handleOpen(entry)}
              disabled={isOpening}
              className="w-full overflow-hidden rounded-2xl border p-3 text-left transition-colors"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: doneChapters === entry.chapterCount || saved ? 'var(--accent)' : 'var(--border)',
              }}
            >
              <StoryIllustration scene={entry.coverScene} compact />
              <div className="mt-2.5 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold leading-snug">{entry.title}</p>
                    <p className="text-[11px]" style={{ color: 'var(--accent)' }}>
                      {entry.subtitle}
                    </p>
                  </div>
                  {doneChapters === entry.chapterCount && entry.chapterCount > 0 && (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
                  )}
                </div>

                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--muted)' }}>
                  {entry.description}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2 text-[10px]" style={{ color: 'var(--muted)' }}>
                    <span>{entry.chapterCount} chapters</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-0.5">
                      <Clock className="h-3 w-3" />~{entry.totalMinutes} min
                    </span>
                    <span>·</span>
                    <span>{entry.totalWords.toLocaleString()} words</span>
                  </div>

                  <span
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent)',
                    }}
                  >
                    {isOpening ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <PlayCircle className="h-3 w-3" />
                    )}
                    <span>
                      {saved
                        ? `Continue Ch ${saved.chapterNumber}, p.${saved.pageNumber}`
                        : 'Start Book'}
                    </span>
                  </span>
                </div>

                {doneChapters > 0 && (
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: 'var(--elevated)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: 'var(--accent)' }}
                    />
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
