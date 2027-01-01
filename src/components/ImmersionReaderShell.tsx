import { useEffect, useState, type ReactNode } from 'react';
import { ArrowLeft, Maximize2, Minimize2, Minus, Plus } from 'lucide-react';
import { useSwipeNav } from '../hooks/useSwipeNav';
import { registerBackHandler } from '../utils/backStack';
import { useKeepScreenAwake } from '../utils/keepAwake';
import { syncNativeStatusBar } from '../utils/statusBar';

export type ImmersionTheme = 'cream' | 'sepia' | 'slate' | 'amoled' | 'midnight-gold';

export const IMMERSION_THEMES: { id: ImmersionTheme; label: string; dot: string }[] = [
  { id: 'cream', label: 'Paper', dot: '#fbf8f1' },
  { id: 'sepia', label: 'Sepia', dot: '#f5ecd7' },
  { id: 'slate', label: 'Slate', dot: '#1e293b' },
  { id: 'midnight-gold', label: 'Gold', dot: '#d4af37' },
  { id: 'amoled', label: 'AMOLED', dot: '#000000' },
];

interface ImmersionReaderShellProps {
  title: string;
  subtitle: string;
  progressPct: number;
  etaLabel?: string;
  theme: ImmersionTheme;
  onThemeChange: (t: ImmersionTheme) => void;
  fontSize: number;
  onFontSizeChange: (n: number) => void;
  lineHeight: number;
  onLineHeightChange: (n: number) => void;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  headerRight?: ReactNode;
  children: ReactNode;
}

/**
 * Reusable Full-Screen / Immersion reader shell:
 * - Toggle Full-Screen to cover the entire viewport cleanly
 * - Tap center of screen to softly fade minimal controls in/out
 * - Swipe left/right for effortless page or episode turning
 */
export function ImmersionReaderShell({
  title,
  subtitle,
  progressPct,
  etaLabel,
  theme,
  onThemeChange,
  fontSize,
  onFontSizeChange,
  lineHeight,
  onLineHeightChange,
  onClose,
  onPrev,
  onNext,
  headerRight,
  children,
}: ImmersionReaderShellProps) {
  const [immersive, setImmersive] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const swipe = useSwipeNav(onNext, onPrev);
  useKeepScreenAwake(true);

  // Sync native status bar with active reading theme
  useEffect(() => {
    void syncNativeStatusBar(theme);
  }, [theme]);

  // Register back button handlers (priority 2 = close reader, priority 3 = exit full screen)
  useEffect(() => {
    return registerBackHandler(2, onClose);
  }, [onClose]);

  useEffect(() => {
    if (!immersive) return;
    return registerBackHandler(3, () => {
      setImmersive(false);
      setControlsVisible(true);
    });
  }, [immersive]);

  const toggleImmersive = () => {
    setImmersive((prev) => {
      const next = !prev;
      setControlsVisible(!next);
      return next;
    });
  };

  const handleCenterTap = () => {
    if (!immersive) return;
    setControlsVisible((v) => !v);
  };

  const showChrome = !immersive || controlsVisible;

  return (
    <div
      data-story-theme={theme}
      className={`${
        immersive ? 'fixed inset-0 z-50 overflow-y-auto' : 'min-h-full'
      } transition-colors duration-200`}
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
      onTouchStart={swipe.onTouchStart}
      onTouchEnd={swipe.onTouchEnd}
    >
      {/* Solid Status-Bar Safe-Area Shield so text never passes behind clock/battery */}
      {immersive && (
        <div
          aria-hidden="true"
          className="immersion-top fixed inset-x-0 top-0 z-40 pointer-events-none"
          style={{ backgroundColor: 'var(--bg)' }}
        />
      )}

      {/* Top Floating / Sticky Header */}
      <div
        className={`${
          immersive ? 'immersion-top fixed inset-x-0 top-0' : 'sticky top-0'
        } z-30 border-b px-3 py-2 backdrop-blur-md transition-opacity duration-200 ${
          showChrome ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="mx-auto flex max-w-md items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              if (immersive) {
                setImmersive(false);
                setControlsVisible(true);
              } else {
                onClose();
              }
            }}
            aria-label={immersive ? 'Exit full screen' : 'Back'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
            style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <div className="min-w-0 flex-1 text-center">
            <p className="truncate text-sm font-bold leading-tight">{title}</p>
            <p className="truncate text-[10px]" style={{ color: 'var(--muted)' }}>
              {subtitle}
              {etaLabel ? ` · ${etaLabel}` : ''}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {headerRight}
            <button
              type="button"
              onClick={toggleImmersive}
              aria-label={immersive ? 'Exit full screen' : 'Enter full screen'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border"
              style={{
                backgroundColor: immersive ? 'var(--accent-soft)' : 'var(--elevated)',
                borderColor: immersive ? 'var(--accent)' : 'var(--border)',
                color: immersive ? 'var(--accent)' : 'var(--text)',
              }}
            >
              {immersive ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Razor-thin Editorial Hairline Progress Bar pinned cleanly below header */}
        <div className="mx-auto mt-2 h-[2px] max-w-md overflow-hidden rounded-full" style={{ backgroundColor: 'var(--hairline, var(--elevated))' }}>
          <div
            className="h-full rounded-full transition-all duration-200"
            style={{ width: `${Math.max(0, Math.min(100, progressPct))}%`, backgroundColor: 'var(--accent)' }}
          />
        </div>

        {/* Theme + Font Size + Line Spacing Toolbar */}
        <div className="mx-auto mt-2 flex max-w-md flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1">
            {IMMERSION_THEMES.map((t) => {
              const active = theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onThemeChange(t.id)}
                  aria-pressed={active}
                  className="inline-flex min-h-[26px] items-center gap-1 rounded-lg border px-1.5 text-[10px] font-semibold"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--elevated)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    color: active ? 'var(--accent)' : 'var(--muted)',
                  }}
                >
                  <span
                    className="h-2 w-2 rounded-full border"
                    style={{ backgroundColor: t.dot, borderColor: 'rgba(128,128,128,0.5)' }}
                  />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onFontSizeChange(Math.max(13, fontSize - 1))}
              aria-label="Decrease font size"
              className="flex h-6 w-6 items-center justify-center rounded-md border"
              style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              <Minus className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => onFontSizeChange(Math.min(22, fontSize + 1))}
              aria-label="Increase font size"
              className="flex h-6 w-6 items-center justify-center rounded-md border"
              style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              <Plus className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() =>
                onLineHeightChange(lineHeight >= 2.0 ? 1.55 : Number((lineHeight + 0.2).toFixed(2)))
              }
              aria-label="Cycle line spacing"
              className="min-h-[24px] rounded-md border px-1.5 text-[9px] font-bold"
              style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--muted)' }}
            >
              LH {lineHeight.toFixed(1)}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content — tap center in immersive mode to toggle chrome */}
      <div
        onClick={handleCenterTap}
        className={immersive ? 'px-1 pt-24 pb-16' : ''}
      >
        {children}
      </div>

      {/* Subtle hint only when chrome is hidden in full screen */}
      {immersive && !controlsVisible && (
        <div className="immersion-bottom pointer-events-none fixed inset-x-0 bottom-3 z-20 text-center">
          <span
            className="rounded-full px-3 py-1 text-[10px] font-medium opacity-45"
            style={{ backgroundColor: 'var(--elevated)', color: 'var(--text)' }}
          >
            Tap screen for controls · Swipe left/right
          </span>
        </div>
      )}
    </div>
  );
}
