import { useEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { registerBackHandler } from '../utils/backStack';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  accentColor?: string;
  children: ReactNode;
  maxHeightClass?: string;
  /** Keep children mounted even when closed (e.g. persistent Quran audio player). */
  keepMounted?: boolean;
}

/**
 * Unified, solid, opaque bottom sheet with:
 * - Dimmed backdrop overlay sitting cleanly above bottom nav (`z-50`)
 * - Touch swipe-down gesture dismissal with spring-like physics
 * - Android hardware/gesture back-button priority registration (`priority 4`)
 */
export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  accentColor,
  children,
  maxHeightClass = 'max-h-[82dvh]',
  keepMounted = false,
}: BottomSheetProps) {
  const startYRef = useRef<number | null>(null);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!open) {
      setDragY(0);
      setDragging(false);
      return;
    }
    return registerBackHandler(4, onClose);
  }, [open, onClose]);

  if (!open && !keepMounted) return null;

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!open) return;
    startYRef.current = e.touches[0].clientY;
    setDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startYRef.current === null) return;
    const delta = e.touches[0].clientY - startYRef.current;
    if (delta > 0) {
      setDragY(delta);
    }
  };

  const handleTouchEnd = () => {
    if (startYRef.current === null) return;
    const shouldClose = dragY > 88;
    startYRef.current = null;
    setDragging(false);
    setDragY(0);
    if (shouldClose) onClose();
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center transition-opacity duration-200 ${
        open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
      }`}
      role={open ? 'dialog' : undefined}
      aria-modal={open ? true : undefined}
      aria-hidden={!open}
      style={{ backgroundColor: open ? 'rgba(0, 0, 0, 0.68)' : 'transparent' }}
      onClick={() => {
        if (open) onClose();
      }}
    >
      <div
        className={`immersion-bottom flex w-full max-w-md flex-col overflow-hidden rounded-t-3xl shadow-2xl ${maxHeightClass}`}
        style={{
          backgroundColor: 'var(--surface)',
          borderTop: `1px solid ${accentColor ?? 'var(--hairline)'}`,
          color: 'var(--text)',
          transform: open ? `translateY(${dragY}px)` : 'translateY(105%)',
          transition: dragging
            ? 'none'
            : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Swipe-down handle & optional header */}
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="shrink-0 touch-none px-4 pt-2.5 pb-2"
        >
          <div className="mx-auto mb-2.5 h-1.5 w-10 rounded-full bg-white/20" />
          {title && (
            <div className="flex items-center justify-between gap-2 pb-1">
              <div className="min-w-0">
                <p
                  className="truncate text-xs font-bold uppercase tracking-wider"
                  style={{ color: accentColor ?? 'var(--accent)' }}
                >
                  {title}
                </p>
                {subtitle && (
                  <p className="truncate text-[11px]" style={{ color: 'var(--muted)' }}>
                    {subtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close sheet"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform active:scale-95"
                style={{ backgroundColor: 'var(--elevated)', color: 'var(--muted)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-4 pb-5">{children}</div>
      </div>
    </div>
  );
}
