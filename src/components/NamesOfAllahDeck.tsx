import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Shuffle } from 'lucide-react';
import { ASMA_UL_HUSNA_DECK } from '../data/asmaUlHusna';
import { triggerLightHaptic } from '../utils/haptics';

/**
 * Minimal, swipeable offline 99 Names of Allah (Asma-ul-Husna) card deck.
 * Shows Arabic calligraphy, transliteration, meaning, "How to live by this Name",
 * and a short dua calling upon Allah with that Name.
 */
export function NamesOfAllahDeck() {
  const [idx, setIdx] = useState(0);
  const startXRef = useRef<number | null>(null);
  const current = ASMA_UL_HUSNA_DECK[idx] ?? ASMA_UL_HUSNA_DECK[0];

  const goPrev = () => {
    triggerLightHaptic();
    setIdx((i) => (i - 1 + ASMA_UL_HUSNA_DECK.length) % ASMA_UL_HUSNA_DECK.length);
  };
  const goNext = () => {
    triggerLightHaptic();
    setIdx((i) => (i + 1) % ASMA_UL_HUSNA_DECK.length);
  };
  const goRandom = () => {
    triggerLightHaptic();
    setIdx((prev) => {
      let n = Math.floor(Math.random() * ASMA_UL_HUSNA_DECK.length);
      if (n === prev) n = (n + 1) % ASMA_UL_HUSNA_DECK.length;
      return n;
    });
  };

  return (
    <div
      className="soft-card overflow-hidden p-5"
      onTouchStart={(e) => {
        startXRef.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (startXRef.current === null) return;
        const dx = e.changedTouches[0].clientX - startXRef.current;
        startXRef.current = null;
        if (dx < -45) goNext();
        else if (dx > 45) goPrev();
      }}
    >
      <div className="flex items-center justify-between text-[11px]">
        <span
          className="rounded-full px-2.5 py-0.5 font-bold tabular-nums"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
        >
          Name #{current.num} / 99
        </span>
        <button
          type="button"
          onClick={goRandom}
          className="tap-press inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold"
          style={{ backgroundColor: 'var(--elevated)', color: 'var(--muted)' }}
        >
          <Shuffle className="h-3 w-3" />
          <span>Random</span>
        </button>
      </div>

      <div className="my-5 text-center">
        <p className="arabic-text text-5xl font-bold leading-snug" style={{ color: 'var(--accent)' }}>
          {current.arabic}
        </p>
        <p className="mt-2 text-lg font-bold tracking-tight">{current.transliteration}</p>
        <p className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
          {current.meaning}
        </p>
      </div>

      <div className="space-y-2">
        <div className="rounded-2xl p-3" style={{ backgroundColor: 'var(--elevated)' }}>
          <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
            How to live by this Name
          </p>
          <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text)' }}>
            {current.reflection}
          </p>
        </div>

        <div className="rounded-2xl p-3" style={{ backgroundColor: 'var(--accent-soft)' }}>
          <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
            Short Dua
          </p>
          <p className="mt-1 text-xs italic leading-relaxed" style={{ color: 'var(--text)' }}>
            &ldquo;{current.dua}&rdquo;
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous Name"
          className="tap-press flex h-11 flex-1 items-center justify-center gap-1 rounded-2xl text-xs font-semibold"
          style={{ backgroundColor: 'var(--elevated)', color: 'var(--text)' }}
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Prev</span>
        </button>
        <button
          type="button"
          onClick={goNext}
          aria-label="Next Name"
          className="tap-press flex h-11 flex-1 items-center justify-center gap-1 rounded-2xl text-xs font-semibold"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
        >
          <span>Next</span>
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <p className="mt-2 text-center text-[10px]" style={{ color: 'var(--muted)' }}>
        Swipe left or right to explore all 99 Names offline
      </p>
    </div>
  );
}
