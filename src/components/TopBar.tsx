import { Settings } from 'lucide-react';
import { useOfflineDownloads } from '../utils/offlineDownloadManager';
import type { AppSpace } from '../types/navigation';

interface TopBarProps {
  space: AppSpace;
  onSpaceChange: (space: AppSpace) => void;
  settingsOpen: boolean;
  onToggleSettings: () => void;
  onOpenDownloads?: () => void;
}

export function TopBar({
  space,
  onSpaceChange,
  settingsOpen,
  onToggleSettings,
  onOpenDownloads,
}: TopBarProps) {
  const dl = useOfflineDownloads();
  const isDownloading = dl.audioRunning || dl.subRunning;
  const dlLabel = dl.audioRunning
    ? `↓ ${dl.audioCompleted}/${dl.audioTotal}`
    : `↓ ${dl.subCompleted}/${dl.subTotal}`;
  return (
    <header
      className="safe-top shrink-0 border-b backdrop-blur-md"
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--border)',
      }}
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        {/* App Logo Mark (or live compact background download pill when running) */}
        <div className="flex min-w-[44px] shrink-0 items-center justify-start gap-1">
          {isDownloading ? (
            <button
              type="button"
              onClick={onOpenDownloads}
              aria-label="Open active offline download"
              className="tap-press inline-flex h-7 items-center rounded-full px-2 text-[10px] font-bold tabular-nums"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
                border: '1px solid var(--accent)',
              }}
            >
              {dlLabel}
            </button>
          ) : (
            <div
              className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl border"
              style={{
                backgroundColor: '#0B1215',
                borderColor: 'var(--border)',
              }}
            >
              <img
                src="/icons/logo-mark.png"
                alt="Deen & Discipline"
                className="h-7 w-7 object-contain"
                draggable={false}
              />
            </div>
          )}
        </div>

        {/* Dual-Space Segmented Switcher */}
        <div
          role="tablist"
          aria-label="Workspace switcher"
          className="relative grid flex-1 max-w-[240px] grid-cols-2 rounded-2xl border p-1"
          style={{
            backgroundColor: 'var(--elevated)',
            borderColor: 'var(--border)',
          }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-xl transition-transform duration-200 ease-out"
            style={{
              backgroundColor:
                space === 'deen' ? 'var(--accent-deen)' : 'var(--accent-dunya)',
              transform: space === 'deen' ? 'translateX(4px)' : 'translateX(calc(100% + 4px))',
            }}
          />

          <button
            type="button"
            role="tab"
            aria-selected={space === 'deen'}
            onClick={() => onSpaceChange('deen')}
            className="relative z-10 flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold tracking-tight transition-colors"
            style={{
              color:
                space === 'deen'
                  ? 'var(--bg)'
                  : 'var(--muted)',
            }}
          >
            <span>Deen</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={space === 'dunya'}
            onClick={() => onSpaceChange('dunya')}
            className="relative z-10 flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold tracking-tight transition-colors"
            style={{
              color:
                space === 'dunya'
                  ? 'var(--bg)'
                  : 'var(--muted)',
            }}
          >
            <span>Dunya</span>
          </button>
        </div>

        {/* Top-Right Settings Action (accessible from both spaces) */}
        <button
          type="button"
          onClick={onToggleSettings}
          aria-label={settingsOpen ? 'Close settings' : 'Open settings'}
          aria-pressed={settingsOpen}
          className="tap-target flex shrink-0 items-center justify-center rounded-xl border transition-colors"
          style={{
            backgroundColor: settingsOpen ? 'var(--accent-soft)' : 'transparent',
            borderColor: settingsOpen ? 'var(--accent)' : 'var(--border)',
            color: settingsOpen ? 'var(--accent)' : 'var(--text)',
          }}
        >
          <Settings className="h-5 w-5" strokeWidth={1.9} />
        </button>
      </div>
    </header>
  );
}
