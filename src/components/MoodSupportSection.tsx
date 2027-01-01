import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ChevronRight,
  Compass,
  Heart,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { ISLAMIC_QUOTES, type IslamicQuote } from '../data/islamicQuotes';
import { MOOD_SUPPORT_LIST } from '../data/moodSupport';
import { DEFAULT_SETTINGS, db, updateSettings } from '../db/database';
import type { DuaItem, QuranFullFile, QuranMetaFile } from '../utils/offlineData';

interface MoodSupportSectionProps {
  quranData: QuranFullFile | null;
  quranMeta: QuranMetaFile | null;
  duasById: Map<string, DuaItem>;
}

function pickRandomQuoteIndex(excludeIdx: number): number {
  if (ISLAMIC_QUOTES.length <= 1) return 0;
  let next = Math.floor(Math.random() * ISLAMIC_QUOTES.length);
  if (next === excludeIdx) {
    next = (next + 1 + Math.floor(Math.random() * (ISLAMIC_QUOTES.length - 1))) % ISLAMIC_QUOTES.length;
  }
  return next;
}

export function MoodSupportSection({
  quranData,
  quranMeta,
  duasById,
}: MoodSupportSectionProps) {
  const settings =
    useLiveQuery(async () => (await db.settings.get('default')) ?? DEFAULT_SETTINGS, []) ??
    DEFAULT_SETTINGS;

  const [selectedMoodId, setSelectedMoodId] = useState<string>(MOOD_SUPPORT_LIST[0].id);
  const [ayahIdx, setAyahIdx] = useState(0);
  const [duaIdx, setDuaIdx] = useState(0);

  // Random quote initialized once on mount
  const [quoteIdx, setQuoteIdx] = useState<number>(() => pickRandomQuoteIndex(-1));
  const [showSavedQuotes, setShowSavedQuotes] = useState(false);

  const favoriteIds = useMemo(
    () => new Set(settings.favoriteQuoteIds ?? []),
    [settings.favoriteQuoteIds],
  );

  const activeMood = useMemo(
    () => MOOD_SUPPORT_LIST.find((m) => m.id === selectedMoodId) ?? MOOD_SUPPORT_LIST[0],
    [selectedMoodId],
  );

  const handleSelectMood = (moodId: string) => {
    setSelectedMoodId(moodId);
    setAyahIdx(0);
    setDuaIdx(0);
  };

  // Resolve active Ayah verbatim from bundled Quran JSON
  const safeAyahIdx = ayahIdx % activeMood.ayahs.length;
  const ayahRef = activeMood.ayahs[safeAyahIdx];
  const surahContent = quranData?.surahs[ayahRef.surah - 1];
  const surahMeta = quranMeta?.surahs[ayahRef.surah - 1];
  const arabicAyah = surahContent?.ar[ayahRef.ayah - 1] ?? '';
  const englishAyah = surahContent?.en[ayahRef.ayah - 1] ?? '';

  // Resolve all authentic grounding Duas for this mood
  const resolvedDuas = useMemo(() => {
    const list: DuaItem[] = [];
    for (const source of activeMood.duas) {
      if (source.kind === 'verified') {
        list.push(source.dua);
      } else {
        const found = duasById.get(source.duaId);
        if (found) list.push(found);
      }
    }
    return list;
  }, [activeMood, duasById]);

  const safeDuaIdx = resolvedDuas.length > 0 ? duaIdx % resolvedDuas.length : 0;
  const currentDua = resolvedDuas[safeDuaIdx] ?? null;

  // Quotes state
  const currentQuote: IslamicQuote = ISLAMIC_QUOTES[quoteIdx] ?? ISLAMIC_QUOTES[0];
  const isCurrentFavorite = favoriteIds.has(currentQuote.id);
  const savedQuotes = useMemo(
    () => ISLAMIC_QUOTES.filter((q) => favoriteIds.has(q.id)),
    [favoriteIds],
  );

  const handleShuffleQuote = () => {
    setQuoteIdx((prev) => pickRandomQuoteIndex(prev));
  };

  const handleToggleFavorite = async (quoteId: string) => {
    const next = new Set(settings.favoriteQuoteIds ?? []);
    if (next.has(quoteId)) next.delete(quoteId);
    else next.add(quoteId);
    await updateSettings({ favoriteQuoteIds: Array.from(next) });
  };

  return (
    <div className="space-y-4">
      {/* 1. Expanded Calm Mood Selector */}
      <div>
        <p className="mb-2 text-xs font-medium" style={{ color: 'var(--muted)' }}>
          How is your heart feeling right now?
        </p>
        <div className="flex flex-wrap gap-1.5">
          {MOOD_SUPPORT_LIST.map((mood) => {
            const active = mood.id === selectedMoodId;
            return (
              <button
                key={mood.id}
                type="button"
                onClick={() => handleSelectMood(mood.id)}
                aria-pressed={active}
                className="min-h-[36px] rounded-xl border px-3 text-xs font-semibold transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--surface)',
                  borderColor: active ? 'transparent' : 'var(--border)',
                  color: active ? 'var(--bg)' : 'var(--text)',
                }}
              >
                {mood.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Verified Quran Ayah Card with Next Ayah */}
      <section
        className="rounded-2xl border p-4"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--accent)',
        }}
      >
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div
            className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide"
            style={{ color: 'var(--accent)' }}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {surahMeta ? `Surah ${surahMeta.englishName} ` : 'Quran '}
              {ayahRef.surah}:{ayahRef.ayah}
            </span>
          </div>

          {activeMood.ayahs.length > 1 && (
            <button
              type="button"
              onClick={() => setAyahIdx((prev) => (prev + 1) % activeMood.ayahs.length)}
              className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-lg border px-2.5 text-[10px] font-semibold"
              style={{
                backgroundColor: 'var(--elevated)',
                borderColor: 'var(--border)',
                color: 'var(--accent)',
              }}
            >
              <span>
                Next Ayah ({safeAyahIdx + 1}/{activeMood.ayahs.length})
              </span>
              <ChevronRight className="h-3 w-3" />
            </button>
          )}
        </div>

        {!quranData ? (
          <p className="py-6 text-center text-xs" style={{ color: 'var(--muted)' }}>
            Loading verified Quran verse…
          </p>
        ) : (
          <>
            <p className="arabic-text text-right text-2xl" style={{ color: 'var(--text)' }}>
              {arabicAyah}
            </p>
            <p
              className="mt-3 border-t pt-3 text-sm leading-relaxed"
              style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              {englishAyah}
            </p>
          </>
        )}
      </section>

      {/* 3. Authentic Grounding Duas (with Next Dua + dots) */}
      {currentDua && (
        <section
          className="rounded-2xl border p-4"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="mb-2 flex items-start justify-between gap-2">
            <div>
              <p
                className="text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--muted)' }}
              >
                Grounding Dua
              </p>
              <p className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                {currentDua.title}
              </p>
            </div>
            {currentDua.reference && (
              <span
                className="shrink-0 text-right text-[10px]"
                style={{ color: 'var(--muted)' }}
              >
                {currentDua.reference}
              </span>
            )}
          </div>

          <p className="arabic-text text-right text-xl" style={{ color: 'var(--text)' }}>
            {currentDua.arabic}
          </p>
          {currentDua.transliteration && (
            <p
              className="mt-2.5 text-xs italic leading-relaxed"
              style={{ color: 'var(--accent)' }}
            >
              {currentDua.transliteration}
            </p>
          )}
          <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
            {currentDua.translation}
          </p>

          {resolvedDuas.length > 1 && (
            <div
              className="mt-3 flex items-center justify-between border-t pt-2.5"
              style={{ borderColor: 'var(--border)' }}
            >
              <div className="flex items-center gap-1.5" aria-label="Dua indicator">
                {resolvedDuas.map((d, idx) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDuaIdx(idx)}
                    aria-label={`Show dua ${idx + 1}`}
                    className="h-2 rounded-full transition-all"
                    style={{
                      width: idx === safeDuaIdx ? '18px' : '8px',
                      backgroundColor:
                        idx === safeDuaIdx ? 'var(--accent)' : 'var(--border)',
                    }}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={() => setDuaIdx((prev) => (prev + 1) % resolvedDuas.length)}
                className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border px-2.5 text-[10px] font-semibold"
                style={{
                  backgroundColor: 'var(--elevated)',
                  borderColor: 'var(--border)',
                  color: 'var(--accent)',
                }}
              >
                <span>Next Dua</span>
                <ChevronRight className="h-3 w-3" />
              </button>
            </div>
          )}
        </section>
      )}

      {/* 4. Actionable 1-Line Grounding Step */}
      <section
        className="flex items-start gap-2.5 rounded-2xl border px-3.5 py-3"
        style={{
          backgroundColor: 'var(--accent-soft)',
          borderColor: 'var(--accent)',
        }}
      >
        <Compass
          className="mt-0.5 h-4 w-4 shrink-0"
          style={{ color: 'var(--accent)' }}
        />
        <div>
          <p
            className="text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--accent)' }}
          >
            Gentle Next Step
          </p>
          <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--text)' }}>
            {activeMood.groundingStep}
          </p>
        </div>
      </section>

      {/* 5. "Reflect & Reset" Random Quote Card (30 offline quotes + Dexie favorites) */}
      <section
        className="rounded-2xl border p-4"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-bold tracking-tight">Reflect &amp; Reset</p>
            <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
              30 offline reminders for the heart
            </p>
          </div>
          <span
            className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
          >
            {currentQuote.category}
          </span>
        </div>

        <blockquote className="text-sm leading-relaxed" style={{ color: 'var(--text)' }}>
          &ldquo;{currentQuote.text}&rdquo;
        </blockquote>
        <p className="mt-2 text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
          — {currentQuote.source}
        </p>

        <div
          className="mt-3.5 flex items-center justify-between gap-2 border-t pt-3"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleShuffleQuote}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-transform active:scale-95"
              style={{
                backgroundColor: 'var(--elevated)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              <span>New Quote</span>
            </button>

            <button
              type="button"
              onClick={() => void handleToggleFavorite(currentQuote.id)}
              aria-pressed={isCurrentFavorite}
              aria-label={isCurrentFavorite ? 'Remove saved quote' : 'Save quote'}
              className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border transition-colors"
              style={{
                backgroundColor: isCurrentFavorite ? 'var(--accent-soft)' : 'var(--elevated)',
                borderColor: isCurrentFavorite ? 'var(--accent)' : 'var(--border)',
                color: isCurrentFavorite ? 'var(--accent)' : 'var(--muted)',
              }}
            >
              <Heart
                className="h-4 w-4"
                fill={isCurrentFavorite ? 'currentColor' : 'none'}
              />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowSavedQuotes((prev) => !prev)}
            className="text-xs font-semibold"
            style={{ color: 'var(--accent)' }}
          >
            {showSavedQuotes ? 'Hide Saved' : `Saved (${savedQuotes.length})`}
          </button>
        </div>

        {showSavedQuotes && (
          <div
            className="mt-3 space-y-2 border-t pt-3"
            style={{ borderColor: 'var(--border)' }}
          >
            {savedQuotes.length === 0 ? (
              <p className="py-2 text-center text-xs" style={{ color: 'var(--muted)' }}>
                No saved quotes yet. Tap the heart icon to bookmark reminders.
              </p>
            ) : (
              savedQuotes.map((q) => (
                <div
                  key={q.id}
                  className="rounded-xl border p-3"
                  style={{
                    backgroundColor: 'var(--elevated)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className="rounded-md px-1.5 py-0.5 text-[9px] font-semibold uppercase"
                      style={{
                        backgroundColor: 'var(--surface)',
                        color: 'var(--accent)',
                      }}
                    >
                      {q.category}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleToggleFavorite(q.id)}
                      aria-label="Remove from saved"
                      style={{ color: 'var(--accent)' }}
                    >
                      <Heart className="h-3.5 w-3.5" fill="currentColor" />
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--text)' }}>
                    &ldquo;{q.text}&rdquo;
                  </p>
                  <p className="mt-1 text-[10px]" style={{ color: 'var(--muted)' }}>
                    — {q.source}
                  </p>
                </div>
              ))
            )}
          </div>
        )}
      </section>
    </div>
  );
}
