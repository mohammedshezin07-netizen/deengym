import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowRight,
  BookOpen,
  Check,
  Heart,
  Moon,
  Sparkles,
  Sun,
  Sunset,
} from 'lucide-react';
import {
  DEFAULT_KHATAM_STATE,
  db,
  type AppSettings,
  type RamadanLog,
} from '../db/database';
import { formatCountdown, getLocalDateKey } from '../utils/dates';
import { round1 } from '../utils/fitnessEngine';
import { triggerLightHaptic, triggerSuccessHaptic } from '../utils/haptics';
import type { RamadanPhase, RamadanWindowStatus } from '../utils/hijriCalendar';
import { computeKhatamStats, TOTAL_QURAN_AYAHS } from '../utils/khatamEngine';
import type { QuranMetaFile } from '../utils/offlineData';
import { computeDailyPrayerTimes } from '../utils/prayerEngine';
import { BottomSheet } from './BottomSheet';

interface RamadanSanctuarySheetProps {
  open: boolean;
  onClose: () => void;
  status: RamadanWindowStatus;
  settings: AppSettings;
  quranMeta: QuranMetaFile | null;
  onContinueQuran: () => void;
  onOpenDuas: () => void;
}

const PHASE_META: Record<
  RamadanPhase,
  { title: string; accent: string; icon: typeof Moon; note: string }
> = {
  suhoor: {
    title: 'Suhoor & Pre-Dawn',
    accent: '#818CF8',
    icon: Moon,
    note: 'Pre-dawn Istighfar ×33 & blessed Suhoor meal before Fajr.',
  },
  fasting: {
    title: 'Fasting Day',
    accent: '#10B981',
    icon: Sun,
    note: 'Guard your tongue, heart, and focus on today’s flexible Juz.',
  },
  iftar_golden: {
    title: 'Iftar Golden Minutes',
    accent: '#F59E0B',
    icon: Sunset,
    note: 'Last 30 minutes before Maghrib — sincere dua is accepted.',
  },
  night: {
    title: 'Ramadan Night',
    accent: '#D4AF37',
    icon: Sparkles,
    note: 'Tarawih, Witr, Dua al-Qunoot & quiet reflection.',
  },
};

function logKey(hijriYear: number, day: number): string {
  return `${hijriYear}-${String(day).padStart(2, '0')}`;
}

export function RamadanSanctuarySheet({
  open,
  onClose,
  status,
  settings,
  quranMeta,
  onContinueQuran,
  onOpenDuas,
}: RamadanSanctuarySheetProps) {
  const [now, setNow] = useState(() => new Date());
  const [customTarawih, setCustomTarawih] = useState('12');
  const [previewNotice, setPreviewNotice] = useState(false);

  useEffect(() => {
    if (!open) return;
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, [open]);

  const yearLogs =
    useLiveQuery(
      () => db.ramadanLogs.where('hijriYear').equals(status.hijriYear).toArray(),
      [status.hijriYear],
    ) ?? [];
  const khatamState =
    useLiveQuery(async () => (await db.khatamState.get('default')) ?? DEFAULT_KHATAM_STATE, []) ??
    DEFAULT_KHATAM_STATE;

  const logsByDay = useMemo(
    () => new Map(yearLogs.map((l) => [l.day, l])),
    [yearLogs],
  );
  const todayLog = logsByDay.get(status.day);
  const khatamStats = useMemo(
    () => computeKhatamStats(khatamState, quranMeta),
    [khatamState, quranMeta],
  );

  // Auto-adaptive 30-day Khatam pace (never forces 5-prayer chunks, zero guilt)
  const remainingDays = Math.max(1, 30 - status.day + 1);
  const remainingAyahs = Math.max(0, TOTAL_QURAN_AYAHS - khatamStats.completedAyahs);
  const adaptiveAyahsPerDay = Math.ceil(remainingAyahs / remainingDays);

  const ensureDayLog = async (): Promise<RamadanLog> => {
    const id = logKey(status.hijriYear, status.day);
    const existing = await db.ramadanLogs.get(id);
    if (existing) return existing;
    const fresh: RamadanLog = {
      id,
      hijriYear: status.hijriYear,
      day: status.day,
      fasted: false,
      tarawihRakats: 0,
      witrDone: false,
      tahajjudDone: false,
      juzCompleted: false,
      updatedAt: getLocalDateKey(),
    };
    await db.ramadanLogs.put(fresh);
    return fresh;
  };

  const toggleRamadanFast = async () => {
    if (status.isPreview) {
      setPreviewNotice(true);
      return;
    }
    triggerLightHaptic();
    const todayKey = getLocalDateKey();
    await db.transaction('rw', [db.ramadanLogs, db.fastingSessions], async () => {
      const row = await ensureDayLog();
      const nextFasted = !row.fasted;
      await db.ramadanLogs.put({ ...row, fasted: nextFasted, updatedAt: todayKey });

      // Find any existing Deen-synced fast for today so toggles are 100% idempotent (never duplicate!)
      const existingAll = await db.fastingSessions.toArray();
      const todayDeenRows = existingAll.filter(
        (s) => s.source === 'deen' && getLocalDateKey(new Date(s.startTime)) === todayKey,
      );

      // Strict 1-way sync: Deen Ramadan Fast -> automatically counts in Dunya Fasting logs
      if (nextFasted) {
        if (todayDeenRows.length === 0) {
          const daily = computeDailyPrayerTimes(settings, new Date());
          const startDt = daily.valid && daily.times.fajr ? daily.times.fajr : new Date();
          const endDt =
            daily.valid && daily.times.maghrib && daily.times.maghrib.getTime() > startDt.getTime()
              ? daily.times.maghrib
              : startDt;
          const hrs = round1(Math.max(0, (endDt.getTime() - startDt.getTime()) / 3_600_000));
          await db.fastingSessions.add({
            startTime: startDt.toISOString(),
            plannedEndTime: endDt.toISOString(),
            actualEndTime: endDt.toISOString(),
            targetHours: hrs,
            isSunnahFast: false,
            preFastWeightKg: null,
            postFastWeightKg: null,
            postRefeedWeightKg: null,
            refeedMealTag: null,
            electrolyteChecked: false,
            completed: true,
            source: 'deen',
          });
        }
        triggerSuccessHaptic();
      } else {
        // Removing Deen Ramadan Fast removes ONLY its synced 'deen' row(s), never 'dunya' fasts
        for (const r of todayDeenRows) {
          if (r.id !== undefined) await db.fastingSessions.delete(r.id);
        }
      }
    });
  };

  const updateNightField = async (patch: Partial<RamadanLog>) => {
    if (status.isPreview) {
      setPreviewNotice(true);
      return;
    }
    triggerLightHaptic();
    const row = await ensureDayLog();
    await db.ramadanLogs.put({ ...row, ...patch, updatedAt: getLocalDateKey() });
  };

  const phaseMeta = PHASE_META[status.phase];
  const accent = status.isLastTen ? '#D4AF37' : phaseMeta.accent;
  const countdownMs =
    status.countdownTarget && status.countdownTarget.getTime() > now.getTime()
      ? status.countdownTarget.getTime() - now.getTime()
      : 0;

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={status.isPreview ? 'Ramadan Sanctuary · Preview' : 'Ramadan Sanctuary'}
      subtitle={`Day ${status.day} of 30 · ${status.ashra === 1 ? '1st Ashra (Mercy)' : status.ashra === 2 ? '2nd Ashra (Forgiveness)' : '3rd Ashra (Refuge)'}${status.isOddNight ? ' · Odd Night ✨' : ''}`}
      accentColor={accent}
      maxHeightClass="max-h-[88dvh]"
    >
      <div className="space-y-4">
        {status.isPreview && (
          <p
            className="rounded-xl px-3 py-2 text-center text-[11px] font-semibold"
            style={{ backgroundColor: 'var(--warn-soft)', color: 'var(--warn)' }}
          >
            Preview Mode — changes are not saved to your logs{previewNotice ? ' (sandbox active)' : ''}
          </p>
        )}
        {/* Time-Aware Phase Hero Banner */}
        <div
          className="rounded-2xl p-4"
          style={{
            background: `linear-gradient(135deg, ${accent}24, var(--elevated))`,
            border: `1px solid ${accent}48`,
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
              style={{ backgroundColor: `${accent}26`, color: accent }}
            >
              <Sparkles className="h-3 w-3" />
              {phaseMeta.title}
            </span>
            {countdownMs > 0 && (
              <span className="text-xs font-bold tabular-nums" style={{ color: accent }}>
                {status.countdownLabel} {formatCountdown(countdownMs)}
              </span>
            )}
          </div>
          <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--text)' }}>
            {phaseMeta.note}
          </p>
        </div>

        {/* Last 10 Nights (Laylatul Qadr) Shift */}
        {status.isLastTen && (
          <section
            className="rounded-2xl p-3.5"
            style={{
              background: 'linear-gradient(135deg, rgba(212,175,55,0.18), var(--elevated))',
              border: '1px solid #D4AF37',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold" style={{ color: '#D4AF37' }}>
                Laylatul Qadr Dua {status.isOddNight ? '· Odd Night!' : ''}
              </p>
              <span className="text-[10px]" style={{ color: 'var(--muted)' }}>
                At-Tirmidhi 3513
              </span>
            </div>
            <p className="arabic-text mt-2 text-right text-lg">
              اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي
            </p>
            <p className="mt-1 text-[11px] italic" style={{ color: 'var(--muted)' }}>
              Allahumma innaka afuwwun tuhibbul-afwa fafu anni — &ldquo;O Allah, You are Pardoning and love pardon, so pardon me.&rdquo;
            </p>
            {status.showZakatFitr && (
              <p
                className="mt-2.5 rounded-xl px-2.5 py-2 text-[10px] font-semibold"
                style={{ backgroundColor: 'rgba(212,175,55,0.14)', color: '#F3D06B' }}
              >
                Quiet reminder: Give Zakat al-Fitr before Eid prayer.
              </p>
            )}
          </section>
        )}

        {/* Phase-contextual Duas (Suhoor / Iftar / After-Witr) */}
        <div className="grid grid-cols-1 gap-2 rounded-2xl p-3.5" style={{ backgroundColor: 'var(--elevated)' }}>
          {status.phase === 'suhoor' && (
            <>
              <p className="text-xs font-bold">Suhoor Intention &amp; Pre-Dawn Istighfar</p>
              <p className="arabic-text text-right text-base">نَوَيْتُ صَوْمَ غَدٍ عَنْ أَدَاءِ فَرْضِ شَهْرِ رَمَضَانَ</p>
              <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
                Remember: Intention resides in the heart; pre-dawn Istighfar is praised in Quran 51:18.
              </p>
            </>
          )}
          {(status.phase === 'iftar_golden' || status.phase === 'fasting') && (
            <>
              <p className="text-xs font-bold">Prophetic Iftar Dua (Sunan Abi Dawud 2357)</p>
              <p className="arabic-text text-right text-base">
                ذَهَبَ الظَّمَأُ وَابْتَلَّتِ الْعُرُوقُ وَثَبَتَ الأَجْرُ إِنْ شَاءَ اللَّهُ
              </p>
              <p className="text-[10px] italic" style={{ color: 'var(--muted)' }}>
                Dhahaba al-zama’u wabtallatil-‘uruqu wa thabatal-ajru in sha Allah.
              </p>
            </>
          )}
          {status.phase === 'night' && (
            <>
              <p className="text-xs font-bold">After-Witr Dhikr (×3) &amp; Qunoot</p>
              <p className="arabic-text text-right text-base">سُبْحَانَ الْمَلِكِ الْقُدُّوسِ</p>
              <p className="text-[10px] italic" style={{ color: 'var(--muted)' }}>
                Subhanal-Malikil-Quddus (recite 3× right after Witr Salam).
              </p>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              onOpenDuas();
              onClose();
            }}
            className="tap-press mt-1 inline-flex items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-semibold"
            style={{ backgroundColor: 'var(--surface)', color: accent }}
          >
            <Heart className="h-3.5 w-3.5" />
            <span>Open Ramadan Duas &amp; Qunoot</span>
          </button>
        </div>

        {/* Flexible 30-Day Khatam Pace (1 Juz/day, auto-adaptive, NO forced chunks) */}
        <section className="rounded-2xl p-3.5" style={{ backgroundColor: 'var(--elevated)' }}>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold">
              <BookOpen className="h-4 w-4" style={{ color: accent }} />
              Today&apos;s Flexible Juz (Juz {status.day})
            </span>
            <span className="font-bold tabular-nums" style={{ color: accent }}>
              {khatamStats.pct}% overall
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--surface)' }}>
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${khatamStats.pct}%`, backgroundColor: accent }}
            />
          </div>
          <p className="mt-1.5 text-[10px]" style={{ color: 'var(--muted)' }}>
            Auto-adaptive pace: ~{adaptiveAyahsPerDay} ayahs/day across {remainingDays} remaining day(s) — read freely in one stretch or split as you like.
          </p>
          <div className="mt-2.5 flex gap-2">
            <button
              type="button"
              onClick={() => {
                onContinueQuran();
                onClose();
              }}
              className="tap-press flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-bold"
              style={{ backgroundColor: accent, color: '#0B1215' }}
            >
              <span>Continue Today&apos;s Juz</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void updateNightField({ juzCompleted: !todayLog?.juzCompleted })}
              className="tap-press flex min-h-[40px] items-center gap-1 rounded-xl px-3 text-xs font-semibold"
              style={{
                backgroundColor: todayLog?.juzCompleted ? `${accent}26` : 'var(--surface)',
                color: todayLog?.juzCompleted ? accent : 'var(--muted)',
              }}
            >
              <Check className="h-3.5 w-3.5" />
              <span>{todayLog?.juzCompleted ? 'Juz Done' : 'Mark Juz'}</span>
            </button>
          </div>
        </section>

        {/* Daily Fast + Tarawih, Witr & Tahajjud Check-In (Separate from 5 Fard) */}
        <section className="rounded-2xl p-3.5 space-y-2.5" style={{ backgroundColor: 'var(--elevated)' }}>
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold">Day {status.day} Worship Check-In</p>
            <button
              type="button"
              onClick={() => void toggleRamadanFast()}
              className="tap-press inline-flex min-h-[32px] items-center gap-1 rounded-full px-3 text-[11px] font-bold"
              style={{
                backgroundColor: todayLog?.fasted ? accent : 'var(--surface)',
                color: todayLog?.fasted ? '#0B1215' : 'var(--muted)',
              }}
            >
              <Check className="h-3 w-3" />
              <span>{todayLog?.fasted ? 'Fasted (Synced → Gym)' : 'Log Fast'}</span>
            </button>
          </div>

          {/* Tarawih Rakats */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[10px] font-semibold" style={{ color: 'var(--muted)' }}>
              Tarawih:
            </span>
            {[0, 8, 20].map((r) => {
              const active = (todayLog?.tarawihRakats ?? 0) === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => void updateNightField({ tarawihRakats: r })}
                  className="tap-press rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                  style={{
                    backgroundColor: active ? accent : 'var(--surface)',
                    color: active ? '#0B1215' : 'var(--muted)',
                  }}
                >
                  {r === 0 ? 'None' : `${r}`}
                </button>
              );
            })}
            <input
              type="number"
              min={2}
              max={60}
              value={customTarawih}
              onChange={(e) => setCustomTarawih(e.target.value)}
              className="w-12 rounded-lg px-1.5 py-1 text-center text-[11px] font-semibold tabular-nums outline-none"
              style={{ backgroundColor: 'var(--surface)', color: 'var(--text)' }}
              aria-label="Custom Tarawih rakats"
            />
            <button
              type="button"
              onClick={() =>
                void updateNightField({ tarawihRakats: Math.max(0, Number(customTarawih) || 0) })
              }
              className="rounded-lg px-2 py-1 text-[10px] font-semibold"
              style={{ backgroundColor: 'var(--surface)', color: accent }}
            >
              Set
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void updateNightField({ witrDone: !todayLog?.witrDone })}
              className="tap-press flex min-h-[38px] items-center justify-center gap-1 rounded-xl text-xs font-semibold"
              style={{
                backgroundColor: todayLog?.witrDone ? `${accent}26` : 'var(--surface)',
                color: todayLog?.witrDone ? accent : 'var(--muted)',
              }}
            >
              <Check className="h-3.5 w-3.5" />
              <span>Witr</span>
            </button>
            <button
              type="button"
              onClick={() => void updateNightField({ tahajjudDone: !todayLog?.tahajjudDone })}
              className="tap-press flex min-h-[38px] items-center justify-center gap-1 rounded-xl text-xs font-semibold"
              style={{
                backgroundColor: todayLog?.tahajjudDone ? `${accent}26` : 'var(--surface)',
                color: todayLog?.tahajjudDone ? accent : 'var(--muted)',
              }}
            >
              <Check className="h-3.5 w-3.5" />
              <span>Tahajjud</span>
            </button>
          </div>
        </section>

        {/* 30-Day Quiet Reflection Grid (3 tiny dots: Fasted / Juz / Tarawih) */}
        <section className="rounded-2xl p-3.5" style={{ backgroundColor: 'var(--elevated)' }}>
          <div className="mb-2 flex items-center justify-between text-[10px]">
            <span className="font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
              30-Day Quiet Reflection Grid
            </span>
            <span style={{ color: 'var(--muted)' }}>Fast · Juz · Tarawih</span>
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {Array.from({ length: 30 }, (_, idx) => {
              const d = idx + 1;
              const entry = logsByDay.get(d);
              const isToday = d === status.day;
              const isOddLastTen = d >= 21 && d % 2 === 1;
              return (
                <div
                  key={d}
                  className="flex flex-col items-center justify-center rounded-xl py-1.5"
                  style={{
                    backgroundColor: 'var(--surface)',
                    border: isToday
                      ? `1px solid ${accent}`
                      : isOddLastTen
                        ? '1px solid rgba(212,175,55,0.45)'
                        : '1px solid transparent',
                  }}
                >
                  <span className="text-[10px] font-bold tabular-nums">{d}</span>
                  <div className="mt-1 flex items-center gap-0.5">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{
                        backgroundColor: entry?.fasted ? '#10B981' : 'var(--border)',
                      }}
                    />
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{
                        backgroundColor: entry?.juzCompleted ? '#D4AF37' : 'var(--border)',
                      }}
                    />
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{
                        backgroundColor: (entry?.tarawihRakats ?? 0) > 0 ? '#818CF8' : 'var(--border)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </BottomSheet>
  );
}
