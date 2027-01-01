import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Heart, ScrollText, Search, Sparkles, X } from 'lucide-react';
import { registerBackHandler } from '../utils/backStack';
import { loadBooksCatalog } from '../utils/booksLoader';
import {
  getDidYouMeanSuggestions,
  scoreFuzzyMatch,
  splitHighlightParts,
} from '../utils/fuzzySearch';
import { loadHisnDuas, loadQuranFull, loadQuranMeta } from '../utils/offlineData';
import { loadProphetsIndex } from '../utils/prophetsLoader';
import type { DeenTab } from '../types/navigation';

interface SearchIndexItem {
  id: string;
  group: 'Quran' | 'Ayah' | 'Prophets' | 'Books' | 'Duas';
  title: string;
  subtitle: string;
  extra: string;
  targetTab: DeenTab;
}

interface RankedSearchResult extends SearchIndexItem {
  score: number;
  matchedTokens: string[];
  fuzzy: boolean;
}

interface GlobalSearchModalProps {
  onClose: () => void;
  onNavigate: (tab: DeenTab) => void;
  onOpenAyah?: (surah: number, ayah: number) => void;
  onOpenDuaCategory?: (categoryId: string) => void;
}

const SUGGESTION_TERMS = [
  'Qunoot',
  'Iftar',
  'Suhoor',
  'Laylatul Qadr',
  'Al-Fatihah',
  'Ya-Sin',
  'Al-Kahf',
  'Al-Mulk',
  'Kursi',
  'Ramadan',
  'Witr',
  'Tawbah',
  'Istighfar',
  'Muhammad',
  'Musa',
  'Ibrahim',
  'Yusuf',
];

function HighlightText({ text, tokens }: { text: string; tokens: string[] }) {
  const parts = splitHighlightParts(text, tokens);
  return (
    <>
      {parts.map((p, idx) =>
        p.hit ? (
          <mark
            key={idx}
            className="rounded px-0.5 font-bold"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
          >
            {p.text}
          </mark>
        ) : (
          <span key={idx}>{p.text}</span>
        ),
      )}
    </>
  );
}

let cachedAyahIndex: SearchIndexItem[] | null = null;

export function GlobalSearchModal({
  onClose,
  onNavigate,
  onOpenAyah,
  onOpenDuaCategory,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');
  const [baseIndex, setBaseIndex] = useState<SearchIndexItem[]>([]);
  const [ayahIndex, setAyahIndex] = useState<SearchIndexItem[]>(() => cachedAyahIndex ?? []);
  const [loading, setLoading] = useState(true);

  useEffect(() => registerBackHandler(4, onClose), [onClose]);

  useEffect(() => {
    let active = true;
    Promise.all([
      loadQuranMeta().catch(() => null),
      loadProphetsIndex().catch(() => null),
      loadBooksCatalog().catch(() => null),
      loadHisnDuas().catch(() => null),
    ])
      .then(([qMeta, pIdx, bIdx, dData]) => {
        if (!active) return;
        const items: SearchIndexItem[] = [];
        qMeta?.surahs.forEach((s) =>
          items.push({
            id: `s-${s.number}`,
            group: 'Quran',
            title: `${s.number}. ${s.englishName}`,
            subtitle: `${s.englishNameTranslation} · ${s.numberOfAyahs} ayahs`,
            extra: `${s.name} ${s.revelationType} surah ${s.number}`,
            targetTab: 'quran',
          }),
        );
        pIdx?.prophets.forEach((p) =>
          items.push({
            id: `p-${p.slug}`,
            group: 'Prophets',
            title: p.name,
            subtitle: `${p.title} · ${p.episodeCount} episodes`,
            extra: `prophet ${p.slug} ${p.title}`,
            targetTab: 'stories',
          }),
        );
        bIdx?.books.forEach((b) =>
          items.push({
            id: `b-${b.id}`,
            group: 'Books',
            title: b.title,
            subtitle: `${b.chapterCount} chapters · ${b.totalWords.toLocaleString()} words`,
            extra: `${b.subtitle} seerah book`,
            targetTab: 'stories',
          }),
        );
        dData?.categories.forEach((c) =>
          c.duas.forEach((d) =>
            items.push({
              id: `d-${c.id}-${d.id}`,
              group: 'Duas',
              title: d.title,
              subtitle: `${c.name} · ${d.translation.slice(0, 62)}`,
              extra: `${c.name} ${d.transliteration ?? ''} ${d.translation} ${d.reference ?? ''} ${d.benefits ?? ''}`,
              targetTab: 'duas',
            }),
          ),
        );
        setBaseIndex(items);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    // Lazily load ayah translations in background when user starts searching
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (query.trim().length < 3 || ayahIndex.length > 0) return;
    let active = true;
    loadQuranFull()
      .then((qFull) => {
        if (!active) return;
        const rows: SearchIndexItem[] = [];
        for (const sObj of qFull.surahs) {
          const sNum = sObj.n;
          for (let i = 0; i < sObj.en.length; i += 1) {
            const text = sObj.en[i] ?? '';
            if (text.length < 4) continue;
            rows.push({
              id: `a-${sNum}:${i + 1}`,
              group: 'Ayah',
              title: `Quran ${sNum}:${i + 1}`,
              subtitle: text.slice(0, 88),
              extra: `${text} ${sObj.simple?.[i] ?? ''}`,
              targetTab: 'quran',
            });
          }
        }
        cachedAyahIndex = rows;
        setAyahIndex(rows);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [query, ayahIndex.length]);

  const { results, suggestions } = useMemo(() => {
    const q = query.trim();
    if (!q) {
      return {
        results: baseIndex.slice(0, 12).map((item) => ({
          ...item,
          score: 1,
          matchedTokens: [],
          fuzzy: false,
        })),
        suggestions: [] as string[],
      };
    }

    const ranked: RankedSearchResult[] = [];
    for (const item of baseIndex) {
      const m = scoreFuzzyMatch(q, item.title, item.extra);
      if (m.score > 0) {
        ranked.push({
          ...item,
          score: m.score + (item.group === 'Duas' || item.group === 'Quran' ? 15 : 0),
          matchedTokens: m.matchedTokens,
          fuzzy: m.matchedViaFuzzy,
        });
      }
    }

    // Include up to 8 top Ayah text matches for deeper queries
    if (q.length >= 3 && ayahIndex.length > 0) {
      const qLow = q.toLowerCase();
      let ayahHits = 0;
      for (const a of ayahIndex) {
        if (
          a.title.toLowerCase().includes(qLow) ||
          a.subtitle.toLowerCase().includes(qLow) ||
          a.extra.toLowerCase().includes(qLow)
        ) {
          ranked.push({
            ...a,
            score: a.title.toLowerCase().includes(qLow) ? 900 : 320,
            matchedTokens: qLow.split(/\s+/).filter((t) => t.length >= 2),
            fuzzy: false,
          });
          ayahHits += 1;
          if (ayahHits >= 8) break;
        }
      }
    }

    ranked.sort((a, b) => b.score - a.score);
    const topResults = ranked.slice(0, 32);

    const candidateLabels = [
      ...SUGGESTION_TERMS,
      ...baseIndex.slice(0, 200).map((i) => i.title.replace(/^\d+\.\s*/, '')),
    ];
    const shouldSuggest =
      topResults.length === 0 || (topResults.length > 0 && topResults[0].fuzzy);
    const didYouMean = shouldSuggest
      ? getDidYouMeanSuggestions(q, candidateLabels, 4)
      : [];

    return { results: topResults, suggestions: didYouMean };
  }, [baseIndex, ayahIndex, query]);

  const iconFor = (group: SearchIndexItem['group']) => {
    if (group === 'Quran' || group === 'Ayah') return <BookOpen className="h-3.5 w-3.5" />;
    if (group === 'Prophets') return <Sparkles className="h-3.5 w-3.5" />;
    if (group === 'Books') return <ScrollText className="h-3.5 w-3.5" />;
    return <Heart className="h-3.5 w-3.5" />;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 p-3 pt-10 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Global offline search"
      onClick={onClose}
    >
      <div
        className="flex max-h-[82dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--accent)',
          color: 'var(--text)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-2 border-b px-3 py-2.5"
          style={{ borderColor: 'var(--border)' }}
        >
          <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Surahs, Ayahs, Prophets, Duas…"
            className="min-h-[38px] flex-1 bg-transparent text-sm outline-none"
            style={{ color: 'var(--text)' }}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="rounded-lg px-2 py-1 text-[10px] font-semibold"
              style={{ color: 'var(--muted)', backgroundColor: 'var(--elevated)' }}
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="flex h-8 w-8 items-center justify-center rounded-lg"
            style={{ color: 'var(--muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Quick Alias / Suggestion Chips */}
        {!query && (
          <div
            className="flex flex-wrap gap-1.5 border-b px-3 py-2"
            style={{ borderColor: 'var(--border)' }}
          >
            {['Qunoot', 'Iftar', 'Suhoor', 'Laylatul Qadr', 'Yaseen', 'Kursi'].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setQuery(chip)}
                className="rounded-full border px-2.5 py-1 text-[10px] font-semibold"
                style={{
                  backgroundColor: 'var(--elevated)',
                  borderColor: 'var(--border)',
                  color: 'var(--muted)',
                }}
              >
                {chip}
              </button>
            ))}
          </div>
        )}

        {/* Smart "Did you mean...?" Suggestions */}
        {suggestions.length > 0 && (
          <div
            className="flex flex-wrap items-center gap-1.5 border-b px-3 py-2 text-[10px]"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--elevated)' }}
          >
            <span className="font-semibold" style={{ color: 'var(--muted)' }}>
              Did you mean:
            </span>
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setQuery(s)}
                className="rounded-full border px-2 py-0.5 font-semibold"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--accent)',
                  color: 'var(--accent)',
                }}
              >
                {s}
              </button>
            ))}
          </div>
        )}

        <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
          {loading ? (
            <p className="py-6 text-center text-xs" style={{ color: 'var(--muted)' }}>
              Indexing offline library…
            </p>
          ) : results.length === 0 ? (
            <p className="py-6 text-center text-xs" style={{ color: 'var(--muted)' }}>
              No offline matches for &ldquo;{query}&rdquo;. Try one of the suggestions above.
            </p>
          ) : (
            results.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  if (onOpenAyah && r.group === 'Quran') {
                    const sNum = Number(r.id.replace('s-', ''));
                    if (Number.isInteger(sNum) && sNum >= 1) {
                      onOpenAyah(sNum, 1);
                      onClose();
                      return;
                    }
                  }
                  if (onOpenAyah && r.group === 'Ayah') {
                    const match = /^a-(\d+):(\d+)$/.exec(r.id);
                    if (match) {
                      onOpenAyah(Number(match[1]), Number(match[2]));
                      onClose();
                      return;
                    }
                  }
                  if (onOpenDuaCategory && r.group === 'Duas') {
                    const m = /^d-([^-]+)-/.exec(r.id);
                    if (m) {
                      onOpenDuaCategory(m[1]);
                      onClose();
                      return;
                    }
                  }
                  onNavigate(r.targetTab);
                  onClose();
                }}
                className="flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left"
                style={{
                  backgroundColor: 'var(--elevated)',
                  borderColor: 'var(--border)',
                }}
              >
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                  }}
                >
                  {iconFor(r.group)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold">
                    <HighlightText text={r.title} tokens={r.matchedTokens} />
                  </p>
                  <p className="truncate text-[10px]" style={{ color: 'var(--muted)' }}>
                    {r.group} · <HighlightText text={r.subtitle} tokens={r.matchedTokens} />
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
