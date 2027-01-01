import {
  Captions,
  CheckCircle2,
  Download,
  Headphones,
  Pause,
  Play,
  Trash2,
} from 'lucide-react';
import {
  clearAllAudioAndRefresh,
  clearReciterAudioAndRefresh,
  clearSubtitlesAndRefresh,
  pauseAudioBatchDownload,
  startAudioBatchDownload,
  startSubtitlesBatchDownload,
  useOfflineDownloads,
} from '../utils/offlineDownloadManager';
import {
  RECITERS,
  formatBytes,
  getAudioCacheUsage,
  getReciterById,
} from '../utils/quranAudio';
import { getSubtitleCacheUsage } from '../utils/quranSubtitles';

interface OfflineDownloadsPanelProps {
  reciterId: string;
  onReciterChange: (nextReciterId: string) => void;
  onChanged?: () => void;
}

/**
 * Pure presentation panel subscribed to the global singleton `offlineDownloadManager`.
 * Closing this sheet or switching tabs NEVER pauses, aborts, or resets active downloads.
 */
export function OfflineDownloadsPanel({
  reciterId,
  onReciterChange,
  onChanged,
}: OfflineDownloadsPanelProps) {
  const dl = useOfflineDownloads();
  // Re-read usage whenever dl.revision bumps
  void dl.revision;
  const audioUsage = getAudioCacheUsage(reciterId);
  const subUsage = getSubtitleCacheUsage();
  const selectedReciter = getReciterById(reciterId);

  const totalSurahs = dl.audioTotal || 114;
  const subTotal = dl.subTotal || 114;

  const isThisReciterRunning = dl.audioRunning && dl.audioReciterId === reciterId;
  const audioCountDisplay = isThisReciterRunning
    ? dl.audioCompleted
    : audioUsage.reciterSurahCount;
  const audioPct = Math.min(100, Math.round((audioCountDisplay / totalSurahs) * 100));

  const subCountDisplay = dl.subRunning ? dl.subCompleted : subUsage.savedCount;
  const subPct = Math.min(100, Math.round((subCountDisplay / subTotal) * 100));

  return (
    <div className="space-y-3">
      {/* Subtitles / Translations (All 114 Surahs) */}
      <div
        className="space-y-2 rounded-2xl p-3.5"
        style={{ backgroundColor: 'var(--elevated)', border: '1px solid var(--hairline, var(--border))' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Captions className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <div className="min-w-0">
              <p className="text-xs font-semibold">Subtitles &amp; Sync Text</p>
              <p className="text-[10px] tabular-nums" style={{ color: 'var(--muted)' }}>
                {subCountDisplay} / {subTotal} Surahs · {formatBytes(subUsage.totalBytes)}
              </p>
            </div>
          </div>
          {subUsage.savedCount >= subTotal && !dl.subRunning && (
            <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
          )}
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--surface)' }}>
          <div
            className="h-full rounded-full transition-all duration-200"
            style={{ width: `${subPct}%`, backgroundColor: 'var(--accent)' }}
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={dl.subRunning || subUsage.savedCount >= subTotal}
            onClick={() => void startSubtitlesBatchDownload()}
            className="tap-press inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-[11px] font-bold disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
          >
            <Download className="h-3.5 w-3.5" />
            <span>
              {dl.subRunning
                ? `Saving ${dl.subCompleted}/${subTotal}…`
                : subUsage.savedCount >= subTotal
                  ? 'All 114 Saved'
                  : 'Download All 114'}
            </span>
          </button>
          {subUsage.savedCount > 0 && !dl.subRunning && (
            <button
              type="button"
              onClick={async () => {
                await clearSubtitlesAndRefresh();
                onChanged?.();
              }}
              aria-label="Clear Subtitles"
              className="tap-press inline-flex min-h-[36px] items-center gap-1 rounded-xl px-2.5 text-[10px] font-semibold"
              style={{ backgroundColor: 'var(--surface)', color: 'var(--danger)' }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Audio (All 114 Surahs) */}
      <div
        className="space-y-2 rounded-2xl p-3.5"
        style={{ backgroundColor: 'var(--elevated)', border: '1px solid var(--hairline, var(--border))' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Headphones className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <div className="min-w-0">
              <p className="text-xs font-semibold">Quran Audio (MP3)</p>
              <p className="text-[10px] tabular-nums" style={{ color: 'var(--muted)' }}>
                {audioCountDisplay} / {totalSurahs} · {formatBytes(audioUsage.reciterBytes)} ({selectedReciter.shortName})
              </p>
            </div>
          </div>
          {audioUsage.reciterSurahCount >= totalSurahs && !dl.audioRunning && (
            <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
          )}
        </div>

        <select
          value={reciterId}
          disabled={dl.audioRunning}
          onChange={(e) => onReciterChange(e.target.value)}
          className="min-h-[36px] w-full rounded-xl px-2.5 text-xs outline-none disabled:opacity-60"
          style={{ backgroundColor: 'var(--surface)', color: 'var(--text)' }}
        >
          {RECITERS.map((r) => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </select>

        <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--surface)' }}>
          <div
            className="h-full rounded-full transition-all duration-200"
            style={{ width: `${audioPct}%`, backgroundColor: 'var(--accent)' }}
          />
        </div>

        <div className="flex items-center gap-2">
          {dl.audioRunning ? (
            <button
              type="button"
              onClick={pauseAudioBatchDownload}
              className="tap-press inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-[11px] font-bold"
              style={{ backgroundColor: 'var(--warn-soft)', color: 'var(--warn)' }}
            >
              <Pause className="h-3.5 w-3.5" />
              <span>Pause{dl.audioActiveSurah ? ` (Surah ${dl.audioActiveSurah})` : ''}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={audioUsage.reciterSurahCount >= totalSurahs}
              onClick={() => void startAudioBatchDownload(reciterId)}
              className="tap-press inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-[11px] font-bold disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
            >
              <Play className="h-3.5 w-3.5" />
              <span>
                {audioUsage.reciterSurahCount >= totalSurahs
                  ? 'All 114 Saved'
                  : dl.audioPaused || audioUsage.reciterSurahCount > 0
                    ? `Resume (${audioUsage.reciterSurahCount}/${totalSurahs})`
                    : 'Download All 114'}
              </span>
            </button>
          )}
          {audioUsage.reciterSurahCount > 0 && !dl.audioRunning && (
            <button
              type="button"
              onClick={async () => {
                await clearReciterAudioAndRefresh(reciterId);
                onChanged?.();
              }}
              aria-label="Clear Reciter Audio"
              className="tap-press inline-flex min-h-[36px] items-center gap-1 rounded-xl px-2.5 text-[10px] font-semibold"
              style={{ backgroundColor: 'var(--surface)', color: 'var(--danger)' }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>

        {audioUsage.totalSurahCount > audioUsage.reciterSurahCount && !dl.audioRunning && (
          <button
            type="button"
            onClick={async () => {
              await clearAllAudioAndRefresh();
              onChanged?.();
            }}
            className="text-[10px] font-semibold"
            style={{ color: 'var(--muted)' }}
          >
            Clear All Reciters ({formatBytes(audioUsage.totalBytes)})
          </button>
        )}
      </div>

      {dl.notice && (
        <p
          role="status"
          className="rounded-xl px-3 py-2 text-center text-[11px] font-medium"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
        >
          {dl.notice}
        </p>
      )}
    </div>
  );
}
