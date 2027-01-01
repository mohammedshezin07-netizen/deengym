import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CheckCircle2,
  Clock,
  Loader2,
  PlayCircle,
  Search,
  Star,
} from 'lucide-react';
import { db } from '../db/database';
import type { ProphetDocument, ProphetIndexEntry } from '../types/prophets';
import { loadProphetByFilename, loadProphetsIndex } from '../utils/prophetsLoader';
import { StoryIllustration } from './StoryIllustration';

type FilterMode = 'all' | 'ulu' | 'in_progress' | 'completed';

interface ProphetsArcHubProps {
  onOpenProphet: (prophet: ProphetDocument, episodeNumber: number) => void;
}

export function ProphetsArcHub({ onOpenProphet }: ProphetsArcHubProps) {
  const [prophets, setProphets] = useState<ProphetIndexEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [openingSlug, setOpeningSlug] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');

  const settings = useLiveQuery(() => db.settings.get('default'));
  const progressRows =
    useLiveQuery(
      () => db.storyProgress.where('kind').equals('prophet').toArray(),
      [],
    ) ?? [];

  const completedEpsBySlug = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of progressRows) {
      if (!row.completed || !row.id.startsWith('prophet-arc:')) continue;
      const parts = row.id.split(':');
      if (parts.length === 3) {
        map.set(parts[1], (map.get(parts[1]) ?? 0) + 1);
      }
    }
    return map;
  }, [progressRows]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    loadProphetsIndex()
      .then((idx) => {
        if (!active) return;
        setProphets(idx.prophets);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Could not load 25 Prophets index.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const totalEpisodesAll = useMemo(
    () => prophets.reduce((s, p) => s + p.episodeCount, 0),
    [prophets],
  );
  const totalCompletedEps = useMemo(() => {
    let total = 0;
    for (const v of completedEpsBySlug.values()) total += v;
    return total;
  }, [completedEpsBySlug]);
  const completedProphetsCount = useMemo(
    () =>
      prophets.filter(
        (p) => p.episodeCount > 0 && (completedEpsBySlug.get(p.slug) ?? 0) >= p.episodeCount,
      ).length,
    [prophets, completedEpsBySlug],
  );

  const continueEntry = useMemo(() => {
    if (!prophets.length) return null;
    const slug = settings?.lastProphetSlug;
    if (!slug) return null;
    const entry = prophets.find((p) => p.slug === slug);
    if (!entry) return null;
    const savedEp = settings?.lastProphetProgress?.[slug]?.episodeNumber ?? 1;
    return { entry, episodeNumber: Math.min(savedEp, entry.episodeCount) };
  }, [prophets, settings]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return prophets.filter((p) => {
      const done = completedEpsBySlug.get(p.slug) ?? 0;
      const isDone = p.episodeCount > 0 && done >= p.episodeCount;
      if (filter === 'ulu' && !p.isUluAlAzm) return false;
      if (filter === 'completed' && !isDone) return false;
      if (filter === 'in_progress' && (done === 0 || isDone)) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.era.toLowerCase().includes(q) ||
        p.arabicName.includes(q)
      );
    });
  }, [prophets, search, filter, completedEpsBySlug]);

  const handleOpen = async (entry: ProphetIndexEntry, epNum?: number) => {
    setOpeningSlug(entry.slug);
    setError(null);
    try {
      const doc = await loadProphetByFilename(entry.filename);
      const saved = settings?.lastProphetProgress?.[entry.slug]?.episodeNumber ?? 1;
      onOpenProphet(doc, epNum ?? saved);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not open Prophet story.');
    } finally {
      setOpeningSlug(null);
    }
  };

  if (loading) {
    return (
      <div
        className="flex items-center justify-center gap-2 rounded-2xl border p-6 text-xs"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
          color: 'var(--muted)',
        }}
      >
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Loading 25 Prophets library…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div
        className="rounded-2xl border p-4 text-xs"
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

  return (
    <div className="space-y-3">
      {/* Progress Overview */}
      <div
        className="rounded-2xl border p-3.5"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-bold">25 Prophets in the Quran</span>
          <span className="tabular-nums font-semibold" style={{ color: 'var(--accent)' }}>
            {completedProphetsCount}/{prophets.length} completed
          </span>
        </div>
        <div
          className="mt-2 h-1.5 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: 'var(--elevated)' }}
        >
          <div
            className="h-full rounded-full transition-all"
            style={{
              width: `${Math.round(
                (totalCompletedEps / Math.max(1, totalEpisodesAll)) * 100,
              )}%`,
              backgroundColor: 'var(--accent)',
            }}
          />
        </div>
        <p className="mt-1.5 text-[10px] tabular-nums" style={{ color: 'var(--muted)' }}>
          {totalCompletedEps} / {totalEpisodesAll} episodes read · Chronological order · 100%
          offline
        </p>
      </div>

      {/* Continue Reading Hero */}
      {continueEntry && (
        <button
          type="button"
          onClick={() => void handleOpen(continueEntry.entry, continueEntry.episodeNumber)}
          className="flex w-full items-center gap-3 rounded-2xl border p-3 text-left"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--accent)',
          }}
        >
          <div className="w-16 shrink-0">
            <StoryIllustration scene={continueEntry.entry.coverScene} compact />
          </div>
          <div className="min-w-0 flex-1">
            <p
              className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide"
              style={{ color: 'var(--accent)' }}
            >
              <PlayCircle className="h-3 w-3" />
              Continue Reading
            </p>
            <p className="truncate text-sm font-bold">{continueEntry.entry.name}</p>
            <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
              Episode {continueEntry.episodeNumber} of {continueEntry.entry.episodeCount}
            </p>
          </div>
        </button>
      )}

      {/* Search */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
          style={{ color: 'var(--muted)' }}
        />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search Prophet, title, or era…"
          className="min-h-[42px] w-full rounded-xl border pl-9 pr-3 text-xs outline-none"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            color: 'var(--text)',
          }}
        />
      </div>

      {/* Filter Pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-0.5">
        {(
          [
            { id: 'all', label: `All (${prophets.length})` },
            { id: 'ulu', label: 'Ulu al-Azm (5)' },
            { id: 'in_progress', label: 'In Progress' },
            { id: 'completed', label: 'Completed' },
          ] as const
        ).map((pill) => {
          const active = filter === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => setFilter(pill.id)}
              aria-pressed={active}
              className="min-h-[32px] shrink-0 rounded-xl border px-2.5 text-[11px] font-semibold"
              style={{
                backgroundColor: active ? 'var(--accent)' : 'var(--surface)',
                borderColor: active ? 'transparent' : 'var(--border)',
                color: active ? 'var(--bg)' : 'var(--muted)',
              }}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {/* Chronological Cards */}
      {filtered.length === 0 ? (
        <div
          className="rounded-2xl border p-5 text-center text-xs"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            color: 'var(--muted)',
          }}
        >
          No Prophets match your search or filter.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((entry) => {
            const done = completedEpsBySlug.get(entry.slug) ?? 0;
            const isComplete = entry.episodeCount > 0 && done >= entry.episodeCount;
            const pct = Math.min(
              100,
              Math.round((done / Math.max(1, entry.episodeCount)) * 100),
            );
            const opening = openingSlug === entry.slug;

            return (
              <button
                key={entry.slug}
                type="button"
                disabled={opening}
                onClick={() => void handleOpen(entry)}
                className="flex w-full items-start gap-3 rounded-2xl border p-2.5 text-left transition-colors"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor:
                    isComplete || entry.number === 25 ? 'var(--accent)' : 'var(--border)',
                }}
              >
                <div className="w-20 shrink-0">
                  <StoryIllustration scene={entry.coverScene} compact />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="rounded px-1.5 py-0.5 text-[9px] font-bold tabular-nums"
                          style={{
                            backgroundColor: 'var(--elevated)',
                            color: 'var(--muted)',
                          }}
                        >
                          #{entry.number}
                        </span>
                        <p className="text-sm font-bold leading-tight">{entry.name}</p>
                        {entry.isUluAlAzm && (
                          <Star
                            className="h-3 w-3 shrink-0"
                            style={{ color: 'var(--accent)' }}
                            fill="currentColor"
                          />
                        )}
                        {isComplete && (
                          <CheckCircle2
                            className="h-3.5 w-3.5 shrink-0"
                            style={{ color: 'var(--accent)' }}
                          />
                        )}
                      </div>
                      <p className="truncate text-[11px] font-medium" style={{ color: 'var(--accent)' }}>
                        {entry.title}
                      </p>
                    </div>
                    <p
                      className="arabic-text shrink-0 text-sm font-bold"
                      style={{ color: 'var(--muted)' }}
                    >
                      {entry.arabicName}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[10px]" style={{ color: 'var(--muted)' }}>
                    <span>{entry.era}</span>
                    <span>·</span>
                    <span>
                      {done}/{entry.episodeCount} eps
                    </span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-0.5">
                      <Clock className="h-2.5 w-2.5" />~{entry.totalMinutes} min
                    </span>
                    {opening && <Loader2 className="h-3 w-3 animate-spin" />}
                  </div>

                  {done > 0 && (
                    <div
                      className="h-1 w-full overflow-hidden rounded-full"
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
      )}
    </div>
  );
}
