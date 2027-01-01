import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ChevronRight,
  Download,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
} from 'lucide-react';
import { BottomSheet } from './BottomSheet';
import {
  RECITERS,
  deleteSurahAudio,
  downloadSurahAudio,
  formatBytes,
  getDownloadedSurahsForReciter,
  getReciterById,
  resolvePlayableAyahSrc,
  type DownloadedSurahInfo,
} from '../utils/quranAudio';

interface QuranAudioBarProps {
  reciterId: string;
  onReciterChange: (reciterId: string) => void;
  surahNumber: number;
  surahTitle?: string;
  totalAyahs: number;
  activeAyah: number;
  autoScroll: boolean;
  onToggleAutoScroll: () => void;
  onPlayingStateChange: (playing: boolean) => void;
  onAyahChange: (ayah: number, isAutoAdvance: boolean) => void;
  onSurahEnd?: () => void;
  onNextSurah?: () => void;
  onDownloadedChange: () => void;
  /** Unified bottom sheet visibility (keeps single audio element mounted with zero interruption). */
  sheetOpen?: boolean;
  onOpenSheet?: () => void;
  onCloseSheet?: () => void;
  /** Hide mini bar smoothly when chrome fades in full-screen mode. */
  miniVisible?: boolean;
  /** External imperative request (e.g. tapping an Ayah card or its Play button). */
  playRequest?: { ayah: number; seq: number } | null;
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 2] as const;

export function QuranAudioBar({
  reciterId,
  onReciterChange,
  surahNumber,
  surahTitle,
  totalAyahs,
  activeAyah,
  autoScroll,
  onToggleAutoScroll,
  onPlayingStateChange,
  onAyahChange,
  onSurahEnd,
  onNextSurah,
  onDownloadedChange,
  sheetOpen = false,
  onOpenSheet,
  onCloseSheet,
  miniVisible = true,
  playRequest = null,
}: QuranAudioBarProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const preloadRef = useRef<HTMLAudioElement | null>(null);
  const clearingSrcRef = useRef(false);
  const activeObjectUrlRef = useRef<string | null>(null);
  const preloadedRef = useRef<{
    key: string;
    src: string;
    isObjectUrl: boolean;
  } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [speedIdx, setSpeedIdx] = useState(1); // default 1x
  const [repeatAyah, setRepeatAyah] = useState(false);
  const [surahFinished, setSurahFinished] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [downloadedInfo, setDownloadedInfo] = useState<DownloadedSurahInfo | null>(
    () => getDownloadedSurahsForReciter(reciterId).get(surahNumber) ?? null,
  );
  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<{ done: number; total: number } | null>(
    null,
  );

  const playbackRate = SPEEDS[speedIdx];
  const currentReciter = getReciterById(reciterId);

  const revokePreloaded = () => {
    if (preloadedRef.current?.isObjectUrl) {
      URL.revokeObjectURL(preloadedRef.current.src);
    }
    preloadedRef.current = null;
  };

  const revokeActive = () => {
    if (activeObjectUrlRef.current) {
      URL.revokeObjectURL(activeObjectUrlRef.current);
      activeObjectUrlRef.current = null;
    }
  };

  const updatePlaying = (next: boolean) => {
    setIsPlaying(next);
    onPlayingStateChange(next);
  };

  // Auto-clear toast after 3.5s
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Reset playback and refresh download state when Surah OR Reciter changes
  useEffect(() => {
    abortRef.current?.abort();
    clearingSrcRef.current = true;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
    }
    if (preloadRef.current) {
      preloadRef.current.removeAttribute('src');
      preloadRef.current.load();
    }
    window.setTimeout(() => {
      clearingSrcRef.current = false;
    }, 50);
    revokeActive();
    revokePreloaded();
    updatePlaying(false);
    setSurahFinished(false);
    setDownloading(false);
    setDownloadProgress(null);
    setDownloadedInfo(getDownloadedSurahsForReciter(reciterId).get(surahNumber) ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surahNumber, reciterId]);

  // Keep playbackRate synced whenever user changes speed
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // Respond immediately to tapping an Ayah card or its Play button
  const lastPlaySeqRef = useRef<number>(0);
  useEffect(() => {
    if (!playRequest || playRequest.seq === lastPlaySeqRef.current) return;
    lastPlaySeqRef.current = playRequest.seq;
    void loadAndPlayAyah(playRequest.ayah, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playRequest]);

  // Preload next ayah seamlessly whenever active ayah plays
  useEffect(() => {
    if (!isPlaying || repeatAyah || activeAyah >= totalAyahs) return;
    const nextAyah = activeAyah + 1;
    const preloadKey = `${reciterId}:${surahNumber}:${nextAyah}`;
    if (preloadedRef.current?.key === preloadKey) return;

    let cancelled = false;
    resolvePlayableAyahSrc(reciterId, surahNumber, nextAyah)
      .then((resolved) => {
        if (cancelled || !resolved.src) {
          if (resolved.isObjectUrl && resolved.src) {
            URL.revokeObjectURL(resolved.src);
          }
          return;
        }
        revokePreloaded();
        preloadedRef.current = {
          key: preloadKey,
          src: resolved.src,
          isObjectUrl: resolved.isObjectUrl,
        };
        if (preloadRef.current) {
          preloadRef.current.src = resolved.src;
          preloadRef.current.preload = 'auto';
          preloadRef.current.load();
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [isPlaying, repeatAyah, activeAyah, totalAyahs, reciterId, surahNumber]);

  // Lock-screen & notification shade controls via Media Session API
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    try {
      if (typeof MediaMetadata !== 'undefined') {
        ms.metadata = new MediaMetadata({
          title: `${surahNumber}. ${surahTitle || `Surah ${surahNumber}`} · Ayah ${activeAyah}/${totalAyahs}`,
          artist: currentReciter.name,
          album: 'Deen & Discipline',
          artwork: [{ src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }],
        });
      }
      ms.playbackState = isPlaying ? 'playing' : 'paused';
      ms.setActionHandler('play', () => {
        if (!isPlaying) void loadAndPlayAyah(activeAyah, false);
      });
      ms.setActionHandler('pause', () => {
        audioRef.current?.pause();
        updatePlaying(false);
      });
      ms.setActionHandler('previoustrack', () => {
        if (activeAyah > 1) void loadAndPlayAyah(activeAyah - 1, true);
      });
      ms.setActionHandler('nexttrack', () => {
        if (activeAyah < totalAyahs) void loadAndPlayAyah(activeAyah + 1, true);
      });
    } catch {
      // Safely ignore on unsupported WebViews
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surahNumber, surahTitle, activeAyah, totalAyahs, currentReciter.name, isPlaying]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      revokeActive();
      revokePreloaded();
      onPlayingStateChange(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadAndPlayAyah = async (ayahNum: number, isAutoAdvance = false) => {
    const clamped = Math.max(1, Math.min(totalAyahs, ayahNum));
    const audio = audioRef.current;
    if (!audio) return;

    setSurahFinished(false);

    // Check gapless preloaded buffer first
    const key = `${reciterId}:${surahNumber}:${clamped}`;
    let nextSrc: string | null = null;
    let isObjectUrl = false;

    if (preloadedRef.current?.key === key) {
      nextSrc = preloadedRef.current.src;
      isObjectUrl = preloadedRef.current.isObjectUrl;
      preloadedRef.current = null;
    } else {
      const resolved = await resolvePlayableAyahSrc(reciterId, surahNumber, clamped);
      nextSrc = resolved.src;
      isObjectUrl = resolved.isObjectUrl;
    }

    if (!nextSrc) {
      updatePlaying(false);
      setToast('Connect once to download for offline use.');
      return;
    }

    revokeActive();
    if (isObjectUrl) {
      activeObjectUrlRef.current = nextSrc;
    }

    audio.src = nextSrc;
    audio.playbackRate = playbackRate;
    try {
      await audio.play();
      // Re-apply playbackRate right after play() starts (Android WebView safety)
      audio.playbackRate = playbackRate;
      updatePlaying(true);
      onAyahChange(clamped, isAutoAdvance);
    } catch {
      updatePlaying(false);
      setToast('Connect once to download for offline use.');
    }
  };

  const handleTogglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      updatePlaying(false);
      return;
    }
    // Synchronously nudge audio element inside the user tap gesture so iOS Safari unlocks playback
    try {
      if (!audio.src) {
        audio.load();
      }
    } catch {
      // Safe fallback
    }
    void loadAndPlayAyah(activeAyah, false);
  };

  const handleEnded = () => {
    if (repeatAyah) {
      const audio = audioRef.current;
      if (audio && audio.src) {
        audio.currentTime = 0;
        audio.playbackRate = playbackRate;
        audio
          .play()
          .then(() => {
            audio.playbackRate = playbackRate;
          })
          .catch(() => {
            void loadAndPlayAyah(activeAyah, false);
          });
      } else {
        void loadAndPlayAyah(activeAyah, false);
      }
      return;
    }

    if (activeAyah < totalAyahs) {
      void loadAndPlayAyah(activeAyah + 1, true);
      return;
    }

    updatePlaying(false);
    setSurahFinished(true);
    onSurahEnd?.();
  };

  const handleDownload = async () => {
    if (downloading) {
      abortRef.current?.abort();
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setDownloading(true);
    setDownloadProgress({ done: 0, total: totalAyahs });

    try {
      const info = await downloadSurahAudio(
        reciterId,
        surahNumber,
        totalAyahs,
        (done, total) => setDownloadProgress({ done, total }),
        controller.signal,
      );
      setDownloadedInfo(info);
      onDownloadedChange();
      setToast(`Saved ${currentReciter.shortName} offline (${formatBytes(info.bytes)})`);
    } catch (error) {
      setToast(
        error instanceof Error
          ? error.message
          : 'Could not download audio for offline use.',
      );
    } finally {
      setDownloading(false);
      setDownloadProgress(null);
      abortRef.current = null;
    }
  };

  const handleDeleteDownload = async () => {
    await deleteSurahAudio(reciterId, surahNumber, totalAyahs);
    setDownloadedInfo(null);
    onDownloadedChange();
    setToast(`Removed ${currentReciter.shortName} audio for this Surah.`);
  };

  const audioEls = (
    <>
      <audio
        ref={audioRef}
        playsInline
        onLoadedMetadata={() => {
          if (audioRef.current) audioRef.current.playbackRate = playbackRate;
        }}
        onEnded={handleEnded}
        onError={() => {
          if (clearingSrcRef.current) return;
          updatePlaying(false);
          setToast('Connect once to download for offline use.');
        }}
        preload="auto"
      />
      <audio ref={preloadRef} className="hidden" aria-hidden="true" muted playsInline />
    </>
  );

  return (
    <>
      {audioEls}

      {/* Sleek Mini Floating Audio Bar (shown when full sheet is closed) */}
      {!sheetOpen && (
        <div
          className={`immersion-bottom pointer-events-auto mx-auto flex max-w-md items-center justify-between gap-2 rounded-2xl px-3 py-2 shadow-xl transition-opacity duration-200 ${
            miniVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
          style={{
            backgroundColor: 'var(--surface)',
            border: '1px solid var(--hairline, var(--border))',
          }}
        >
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={activeAyah <= 1}
              onClick={() => void loadAndPlayAyah(activeAyah - 1, true)}
              aria-label="Previous ayah audio"
              className="tap-press flex h-9 w-9 items-center justify-center rounded-xl disabled:opacity-35"
              style={{ backgroundColor: 'var(--elevated)', color: 'var(--text)' }}
            >
              <SkipBack className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? 'Pause recitation' : 'Play recitation'}
              className="tap-press flex h-10 w-10 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
            >
              {isPlaying ? (
                <Pause className="h-4 w-4" fill="currentColor" />
              ) : (
                <Play className="h-4 w-4 translate-x-0.5" fill="currentColor" />
              )}
            </button>
            <button
              type="button"
              disabled={activeAyah >= totalAyahs}
              onClick={() => void loadAndPlayAyah(activeAyah + 1, true)}
              aria-label="Next ayah audio"
              className="tap-press flex h-9 w-9 items-center justify-center rounded-xl disabled:opacity-35"
              style={{ backgroundColor: 'var(--elevated)', color: 'var(--text)' }}
            >
              <SkipForward className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenSheet}
            className="tap-press flex min-h-[38px] min-w-0 flex-1 items-center justify-between gap-2 rounded-xl px-2.5 text-left"
            style={{ backgroundColor: 'var(--elevated)' }}
          >
            <div className="min-w-0">
              <p className="truncate text-[11px] font-semibold" style={{ color: 'var(--text)' }}>
                {currentReciter.shortName}
              </p>
              <p className="text-[10px] tabular-nums" style={{ color: 'var(--muted)' }}>
                Ayah {activeAyah} / {totalAyahs} · {playbackRate}x
              </p>
            </div>
            <Volume2 className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
          </button>
        </div>
      )}

      {/* Unified, Solid, Opaque Audio & Reciter Bottom Sheet (reuses shared BottomSheet) */}
      <BottomSheet
        open={sheetOpen}
        onClose={() => onCloseSheet?.()}
        title="Audio & Reciter"
        subtitle={`${surahNumber}. ${surahTitle || `Surah ${surahNumber}`} · Ayah ${activeAyah} of ${totalAyahs}`}
      >
        <div className="space-y-4 pb-2">
              {/* Qari Selector */}
              <div>
                <label
                  htmlFor="sheet-qari-select"
                  className="mb-1.5 block text-[10px] font-bold uppercase tracking-wide"
                  style={{ color: 'var(--muted)' }}
                >
                  Reciter (Qari)
                </label>
                <select
                  id="sheet-qari-select"
                  value={reciterId}
                  onChange={(e) => onReciterChange(e.target.value)}
                  className="min-h-[46px] w-full rounded-2xl px-3.5 text-sm font-semibold outline-none"
                  style={{
                    backgroundColor: 'var(--elevated)',
                    border: '1px solid var(--hairline, var(--border))',
                    color: 'var(--text)',
                  }}
                >
                  {RECITERS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Main Transport Controls */}
              <div className="flex items-center justify-center gap-5 py-1">
                <button
                  type="button"
                  disabled={activeAyah <= 1}
                  onClick={() => void loadAndPlayAyah(activeAyah - 1, true)}
                  aria-label="Previous ayah audio"
                  className="tap-press flex h-12 w-12 items-center justify-center rounded-2xl disabled:opacity-35"
                  style={{ backgroundColor: 'var(--elevated)', color: 'var(--text)' }}
                >
                  <SkipBack className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  onClick={handleTogglePlay}
                  aria-label={isPlaying ? 'Pause recitation' : 'Play recitation'}
                  className="tap-press flex h-16 w-16 items-center justify-center rounded-full shadow-lg"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
                >
                  {isPlaying ? (
                    <Pause className="h-6 w-6" fill="currentColor" />
                  ) : (
                    <Play className="h-6 w-6 translate-x-0.5" fill="currentColor" />
                  )}
                </button>

                <button
                  type="button"
                  disabled={activeAyah >= totalAyahs}
                  onClick={() => void loadAndPlayAyah(activeAyah + 1, true)}
                  aria-label="Next ayah audio"
                  className="tap-press flex h-12 w-12 items-center justify-center rounded-2xl disabled:opacity-35"
                  style={{ backgroundColor: 'var(--elevated)', color: 'var(--text)' }}
                >
                  <SkipForward className="h-5 w-5" />
                </button>
              </div>

              {/* Secondary Controls: Speed · Repeat · Auto-Scroll · Offline Save */}
              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => setSpeedIdx((prev) => (prev + 1) % SPEEDS.length)}
                  className="tap-press flex min-h-[48px] flex-col items-center justify-center rounded-2xl px-1 text-[10px] font-semibold"
                  style={{ backgroundColor: 'var(--elevated)', color: 'var(--text)' }}
                >
                  <span className="text-xs font-bold tabular-nums">{playbackRate}x</span>
                  <span className="text-[9px]" style={{ color: 'var(--muted)' }}>Speed</span>
                </button>

                <button
                  type="button"
                  onClick={() => setRepeatAyah((prev) => !prev)}
                  aria-pressed={repeatAyah}
                  className="tap-press flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[10px] font-semibold"
                  style={{
                    backgroundColor: repeatAyah ? 'var(--accent-soft)' : 'var(--elevated)',
                    color: repeatAyah ? 'var(--accent)' : 'var(--muted)',
                  }}
                >
                  <Repeat className="h-4 w-4" />
                  <span className="text-[9px]">Repeat</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleAutoScroll}
                  aria-pressed={autoScroll}
                  className="tap-press flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[10px] font-semibold"
                  style={{
                    backgroundColor: autoScroll ? 'var(--accent-soft)' : 'var(--elevated)',
                    color: autoScroll ? 'var(--accent)' : 'var(--muted)',
                  }}
                >
                  <ArrowDownToLine className="h-4 w-4" />
                  <span className="text-[9px]">Scroll</span>
                </button>

                {downloadedInfo ? (
                  <button
                    type="button"
                    onClick={() => void handleDeleteDownload()}
                    className="tap-press flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[10px] font-semibold"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                  >
                    <Trash2 className="h-4 w-4" />
                    <span className="text-[9px]">Saved</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleDownload()}
                    className="tap-press flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[10px] font-semibold"
                    style={{
                      backgroundColor: 'var(--elevated)',
                      color: downloading ? 'var(--accent)' : 'var(--muted)',
                    }}
                  >
                    <Download className="h-4 w-4" />
                    <span className="text-[9px]">
                      {downloading && downloadProgress
                        ? `${downloadProgress.done}/${downloadProgress.total}`
                        : 'Save'}
                    </span>
                  </button>
                )}
              </div>

              {surahFinished && onNextSurah && surahNumber < 114 && (
                <button
                  type="button"
                  onClick={onNextSurah}
                  className="tap-press flex min-h-[44px] w-full items-center justify-center gap-1 rounded-2xl px-3 text-xs font-semibold"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
                >
                  <span>Play Next Surah</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              )}

              {toast && (
                <p
                  role="status"
                  className="rounded-xl px-3 py-2 text-center text-[11px] font-medium"
                  style={{ backgroundColor: 'var(--elevated)', color: 'var(--accent)' }}
                >
                  {toast}
                </p>
              )}
        </div>
      </BottomSheet>
    </>
  );
}
