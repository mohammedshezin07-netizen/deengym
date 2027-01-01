import { useEffect, useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowRight,
  BookOpen,
  Check,
  Heart,
  Info,
  Plus,
  Sparkles,
  Sun,
  Sunset,
  Moon,
  Trash2,
} from 'lucide-react';
import { db, type AppSettings, type JumuahLog } from '../db/database';
import { formatCountdown, getLocalDateKey } from '../utils/dates';
import { triggerLightHaptic, triggerSuccessHaptic } from '../utils/haptics';
import {
  JUMUAH_SUNNAH_PILLS,
  KAHF_SEGMENTS,
  type JumuahPhase,
  type JumuahWindowStatus,
} from '../utils/jumuahEngine';
import { computeDailyPrayerTimes } from '../utils/prayerEngine';
import { BottomSheet } from './BottomSheet';

interface JumuahSanctuarySheetProps {
  open: boolean;
  onClose: () => void;
  status: JumuahWindowStatus;
  settings: AppSettings;
  onOpenSurahKahf: (ayah: number) => void;
}

const PHASE_META: Record<
  JumuahPhase,
  { label: string; badge: string; accent: string; subtitle: string; icon: typeof Moon }
> = {
  eve: {
    label: "Eve of Jumu'ah",
    badge: 'Thu Maghrib – Fri Fajr',
    accent: '#D4AF37',
    subtitle: 'Begin Surah Al-Kahf early & send evening Salawat.',
    icon: Moon,
  },
  morning: {
    label: 'Friday Morning & Prayer',
    badge: "Fri Fajr – Jumu'ah",
    accent: '#10B981',
    subtitle: "Prepare with the Prophetic Sunnahs for Jumu'ah.",
    icon: Sun,
  },
  golden: {
    label: 'The Golden Hour',
    badge: "Sa'at al-Istijabah",
    accent: '#F59E0B',
    subtitle: 'Final hour before Maghrib — ask sincerely from the heart.',
    icon: Sunset,
  },
};

const SALAWAT_SHORT = {
  title: 'Concise Salawat',
  arabic: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ',
  translit: 'Allahumma salli wa sallim ala nabiyyina Muhammad',
};

const SALAWAT_IBRAHIM = {
  title: 'Durood Ibrahim',
  arabic:
    'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ إِنَّكَ حَمِيدٌ مَجِيدٌ، اللَّهُمَّ بَارِكْ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ كَمَا بَارَكْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ إِنَّكَ حَمِيدٌ مَجِيدٌ',
  translit:
    'Allahumma salli ala Muhammad wa ala ali Muhammad kama sallayta ala Ibrahim wa ala ali Ibrahim, innaka Hamidun Majid. Allahumma barik ala Muhammad...',
};

const GOLDEN_HOUR_DUAS = [
  {
    arabic: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',
    meaning: 'Our Lord, grant us good in this world and good in the Hereafter, and protect us from the Fire.',
    source: 'Quran 2:201',
  },
  {
    arabic: 'يَا مُقَلِّبَ الْقُلُوبِ ثَبِّتْ قَلْبِي عَلَى دِينِكَ',
    meaning: 'O Turner of hearts, keep my heart firm upon Your religion.',
    source: 'At-Tirmidhi 2140',
  },
  {
    arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالآخِرَةِ',
    meaning: 'O Allah, I ask You for pardon and well-being in this life and the next.',
    source: 'Sunan Abi Dawud 5074',
  },
];

export function JumuahSanctuarySheet({
  open,
  onClose,
  status,
  settings,
  onOpenSurahKahf,
}: JumuahSanctuarySheetProps) {
  const [activePhase, setActivePhase] = useState<JumuahPhase>(status.phase);
  const [now, setNow] = useState(() => new Date());
  const [salawatTarget, setSalawatTarget] = useState<10 | 33 | 100>(33);
  const [salawatInfoOpen, setSalawatInfoOpen] = useState(false);
  const [newDuaTitle, setNewDuaTitle] = useState('');
  const [newDuaCat, setNewDuaCat] = useState('Family');
  const [previewNotice, setPreviewNotice] = useState(false);

  useEffect(() => {
    setActivePhase(status.phase);
  }, [status.phase, open]);

  useEffect(() => {
    if (!open) return;
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, [open]);

  const cycleLog = useLiveQuery(
    () => db.jumuahLogs.get(status.cycleKey),
    [status.cycleKey],
  );
  const honoredTotal =
    useLiveQuery(() => db.jumuahLogs.filter((l) => l.honored).count(), []) ?? 0;
  const personalDuas =
    useLiveQuery(() => db.personalDuas.orderBy('id').reverse().limit(15).toArray(), []) ?? [];

  const ensureLog = async (): Promise<JumuahLog> => {
    const existing = await db.jumuahLogs.get(status.cycleKey);
    if (existing) return existing;
    const fresh: JumuahLog = {
      weekKey: status.cycleKey,
      kahfSegments: [],
      salawatTotal: 0,
      salawatMode: 'short',
      sunnahChecks: [],
      honored: false,
      updatedAt: getLocalDateKey(),
    };
    await db.jumuahLogs.put(fresh);
    return fresh;
  };

  const toggleKahfSegment = async (segId: number) => {
    if (status.isPreview) {
      setPreviewNotice(true);
      return;
    }
    triggerLightHaptic();
    const row = await ensureLog();
    const has = row.kahfSegments.includes(segId);
    const next = has
      ? row.kahfSegments.filter((id) => id !== segId)
      : [...row.kahfSegments, segId].sort((a, b) => a - b);
    const nextSunnah =
      next.length === 4 && !row.sunnahChecks.includes('kahf')
        ? [...row.sunnahChecks, 'kahf']
        : row.sunnahChecks;
    const honored = row.honored || next.length > 0 || nextSunnah.length >= 2 || row.salawatTotal >= 10;
    await db.jumuahLogs.put({
      ...row,
      kahfSegments: next,
      sunnahChecks: nextSunnah,
      honored,
      updatedAt: getLocalDateKey(),
    });
    if (next.length === 4) triggerSuccessHaptic();
  };

  const toggleSunnahPill = async (id: string) => {
    if (status.isPreview) {
      setPreviewNotice(true);
      return;
    }
    triggerLightHaptic();
    const row = await ensureLog();
    const next = row.sunnahChecks.includes(id)
      ? row.sunnahChecks.filter((p) => p !== id)
      : [...row.sunnahChecks, id];
    const honored = row.honored || next.length >= 2 || row.kahfSegments.length > 0 || row.salawatTotal >= 10;
    await db.jumuahLogs.put({
      ...row,
      sunnahChecks: next,
      honored,
      updatedAt: getLocalDateKey(),
    });
  };

  const tapSalawat = async () => {
    if (status.isPreview) {
      setPreviewNotice(true);
      return;
    }
    triggerLightHaptic();
    const row = await ensureLog();
    const next = row.salawatTotal + 1;
    if (next === salawatTarget) triggerSuccessHaptic();
    await db.jumuahLogs.put({
      ...row,
      salawatTotal: next,
      honored: row.honored || next >= 10,
      updatedAt: getLocalDateKey(),
    });
  };

  const setSalawatMode = async (mode: 'short' | 'ibrahim') => {
    if (status.isPreview) {
      setPreviewNotice(true);
      return;
    }
    const row = await ensureLog();
    await db.jumuahLogs.put({ ...row, salawatMode: mode, updatedAt: getLocalDateKey() });
  };

  const addGoldenDua = async (e: FormEvent) => {
    e.preventDefault();
    if (status.isPreview) {
      setPreviewNotice(true);
      return;
    }
    const clean = newDuaTitle.trim();
    if (!clean) return;
    await db.personalDuas.add({
      title: clean,
      body: `Saved during Jumu'ah (${newDuaCat})`,
      category: newDuaCat,
      answered: false,
      createdAt: getLocalDateKey(),
    });
    setNewDuaTitle('');
    triggerSuccessHaptic();
  };

  const kahfDone = cycleLog?.kahfSegments ?? [];
  const sunnahDone = cycleLog?.sunnahChecks ?? [];
  const salawatCount = cycleLog?.salawatTotal ?? 0;
  const salawatMode = cycleLog?.salawatMode ?? 'short';
  const nextKahfSeg = KAHF_SEGMENTS.find((s) => !kahfDone.includes(s.id)) ?? KAHF_SEGMENTS[0];
  const sunnahPct = Math.round((sunnahDone.length / JUMUAH_SUNNAH_PILLS.length) * 100);
  const ringRadius = 22;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc * (1 - sunnahPct / 100);

  const meta = PHASE_META[activePhase];
  const phaseCountdownTarget = (() => {
    if (activePhase === status.phase || status.isPreview) return status.countdownTarget;
    const daily = computeDailyPrayerTimes(settings, now);
    if (!daily.valid) return status.countdownTarget;
    if (activePhase === 'golden') return daily.times.maghrib;
    if (activePhase === 'morning') {
      return daily.times.dhuhr && daily.times.dhuhr.getTime() > now.getTime()
        ? daily.times.dhuhr
        : daily.times.asr;
    }
    return daily.times.fajr;
  })();
  const countdownMs =
    phaseCountdownTarget && phaseCountdownTarget.getTime() > now.getTime()
      ? phaseCountdownTarget.getTime() - now.getTime()
      : 0;

  const salawatDisplay = salawatMode === 'short' ? SALAWAT_SHORT : SALAWAT_IBRAHIM;

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={status.isPreview ? "Jumu'ah Sanctuary · Preview" : "Jumu'ah Sanctuary"}
      subtitle={`${meta.label} · ${honoredTotal} Jumu'ahs honored`}
      accentColor={meta.accent}
      maxHeightClass="max-h-[88dvh]"
    >
      <div className="space-y-4">
        {status.isPreview && (
          <p
            className="rounded-xl px-3 py-2 text-center text-[11px] font-semibold"
            style={{ backgroundColor: 'var(--warn-soft)', color: 'var(--warn)' }}
          >
            Preview Mode — changes are not saved to your Jumu&apos;ah logs{previewNotice ? ' (sandbox active)' : ''}
          </p>
        )}
        {/* Phase Selector */}
        <div
          className="grid grid-cols-3 gap-1 rounded-2xl p-1"
          style={{ backgroundColor: 'var(--elevated)' }}
        >
          {(['eve', 'morning', 'golden'] as JumuahPhase[]).map((p) => {
            const active = activePhase === p;
            return (
              <button
                key={p}
                type="button"
                onClick={() => setActivePhase(p)}
                className="tap-press min-h-[36px] rounded-xl text-[11px] font-semibold"
                style={{
                  backgroundColor: active ? PHASE_META[p].accent : 'transparent',
                  color: active ? '#0B1215' : 'var(--muted)',
                }}
              >
                {p === 'eve' ? 'Eve' : p === 'morning' ? 'Morning' : 'Golden Hr'}
              </button>
            );
          })}
        </div>

        {/* Phase Hero Banner */}
        <div
          className="rounded-2xl p-3.5"
          style={{
            background: `linear-gradient(135deg, ${meta.accent}22, var(--elevated))`,
            border: `1px solid ${meta.accent}44`,
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold"
              style={{ backgroundColor: `${meta.accent}28`, color: meta.accent }}
            >
              <Sparkles className="h-3 w-3" />
              {meta.badge}
            </span>
            {countdownMs > 0 && (
              <span className="text-xs font-bold tabular-nums" style={{ color: meta.accent }}>
                {formatCountdown(countdownMs)}
              </span>
            )}
          </div>
          <p className="mt-2 text-xs font-medium" style={{ color: 'var(--text)' }}>
            {meta.subtitle}
          </p>
        </div>

        {/* Surah Al-Kahf 4-Part Guided Tracker (Featured on Eve & Morning) */}
        <section className="rounded-2xl p-3.5" style={{ backgroundColor: 'var(--elevated)' }}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4" style={{ color: meta.accent }} />
              <p className="text-xs font-bold">Surah Al-Kahf (18)</p>
            </div>
            <span className="text-[11px] font-bold tabular-nums" style={{ color: meta.accent }}>
              {kahfDone.length} / 4 parts
            </span>
          </div>

          <div className="mt-2.5 grid grid-cols-4 gap-1.5">
            {KAHF_SEGMENTS.map((seg) => {
              const done = kahfDone.includes(seg.id);
              return (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => void toggleKahfSegment(seg.id)}
                  className="tap-press rounded-xl p-2 text-left"
                  style={{
                    backgroundColor: done ? `${meta.accent}26` : 'var(--surface)',
                    border: `1px solid ${done ? meta.accent : 'var(--hairline, var(--border))'}`,
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold tabular-nums" style={{ color: done ? meta.accent : 'var(--muted)' }}>
                      {seg.range}
                    </span>
                    {done && <Check className="h-3 w-3" style={{ color: meta.accent }} />}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[9px] leading-tight" style={{ color: 'var(--text)' }}>
                    {seg.title}
                  </p>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              onOpenSurahKahf(nextKahfSeg.startAyah);
              onClose();
            }}
            className="tap-press mt-2.5 flex min-h-[42px] w-full items-center justify-between rounded-xl px-3 text-xs font-semibold"
            style={{ backgroundColor: meta.accent, color: '#0B1215' }}
          >
            <span>
              {kahfDone.length >= 4 ? 'Revisit Surah Al-Kahf' : `Read: ${nextKahfSeg.title} (18:${nextKahfSeg.startAyah})`}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </section>

        {/* Sunnah Prep Pills with Minimal Progress Ring */}
        <section className="rounded-2xl p-3.5" style={{ backgroundColor: 'var(--elevated)' }}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold">Sunnah Prep</p>
              <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
                Resets gently every Thursday at Maghrib
              </p>
            </div>
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
              <svg viewBox="0 0 56 56" className="h-12 w-12 -rotate-90">
                <circle
                  cx="28"
                  cy="28"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--surface)"
                  strokeWidth="4.5"
                />
                <circle
                  cx="28"
                  cy="28"
                  r={ringRadius}
                  fill="none"
                  stroke={meta.accent}
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCirc}
                  strokeDashoffset={ringOffset}
                  style={{ transition: 'stroke-dashoffset 280ms ease' }}
                />
              </svg>
              <span className="absolute text-[10px] font-bold tabular-nums">{sunnahPct}%</span>
            </div>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {JUMUAH_SUNNAH_PILLS.map((pill) => {
              const done = sunnahDone.includes(pill.id);
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => void toggleSunnahPill(pill.id)}
                  className="tap-press inline-flex min-h-[34px] items-center gap-1 rounded-full px-3 text-[11px] font-semibold"
                  style={{
                    backgroundColor: done ? `${meta.accent}26` : 'var(--surface)',
                    color: done ? meta.accent : 'var(--muted)',
                  }}
                >
                  {done && <Check className="h-3 w-3" />}
                  <span>{pill.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Minimal Thumb-Friendly Salawat Counter */}
        <section className="rounded-2xl p-3.5" style={{ backgroundColor: 'var(--elevated)' }}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-bold">Salawat (Durood)</p>
              <button
                type="button"
                onClick={() => setSalawatInfoOpen((v) => !v)}
                aria-label="Salawat virtues"
                className="flex h-6 w-6 items-center justify-center rounded-full"
                style={{ backgroundColor: 'var(--surface)', color: meta.accent }}
              >
                <Info className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-1">
              {([10, 33, 100] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSalawatTarget(t)}
                  className="rounded-lg px-2 py-0.5 text-[10px] font-bold tabular-nums"
                  style={{
                    backgroundColor: salawatTarget === t ? meta.accent : 'var(--surface)',
                    color: salawatTarget === t ? '#0B1215' : 'var(--muted)',
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {salawatInfoOpen && (
            <p
              className="mt-2 rounded-xl p-2.5 text-[11px] leading-relaxed"
              style={{ backgroundColor: 'var(--surface)', color: 'var(--muted)' }}
            >
              “Whoever sends one blessing upon me, Allah sends ten blessings upon him.” (Sahih Muslim 408) · Increase Salawat especially from Thursday Maghrib through Friday (Sunan Abi Dawud 1047).
            </p>
          )}

          <div className="mt-2 grid grid-cols-2 gap-1 rounded-xl p-0.5" style={{ backgroundColor: 'var(--surface)' }}>
            {(['short', 'ibrahim'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => void setSalawatMode(mode)}
                className="min-h-[30px] rounded-lg text-[10px] font-semibold"
                style={{
                  backgroundColor: salawatMode === mode ? `${meta.accent}28` : 'transparent',
                  color: salawatMode === mode ? meta.accent : 'var(--muted)',
                }}
              >
                {mode === 'short' ? 'Concise Salawat' : 'Durood Ibrahim'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void tapSalawat()}
            className="tap-press mt-2.5 flex w-full flex-col items-center justify-center rounded-2xl px-3 py-4 text-center"
            style={{
              backgroundColor: 'var(--surface)',
              border: `1px solid ${meta.accent}44`,
            }}
          >
            <p className="arabic-text text-base leading-loose" style={{ color: 'var(--text)' }}>
              {salawatDisplay.arabic}
            </p>
            <p className="mt-1 text-[10px] italic" style={{ color: 'var(--muted)' }}>
              {salawatDisplay.translit}
            </p>
            <div className="mt-2.5 flex items-baseline gap-1.5">
              <span className="text-2xl font-bold tabular-nums" style={{ color: meta.accent }}>
                {salawatCount}
              </span>
              <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
                / {salawatTarget} · Tap to count
              </span>
            </div>
          </button>
        </section>

        {/* Golden Hour Personal Dua Notebook + Authentic Prophetic Duas */}
        <section className="rounded-2xl p-3.5" style={{ backgroundColor: 'var(--elevated)' }}>
          <div className="flex items-center gap-1.5">
            <Heart className="h-4 w-4" style={{ color: meta.accent }} />
            <p className="text-xs font-bold">Golden Hour Dua Notebook</p>
          </div>

          <div className="mt-2 space-y-1.5">
            {GOLDEN_HOUR_DUAS.map((d) => (
              <div key={d.source} className="rounded-xl p-2.5" style={{ backgroundColor: 'var(--surface)' }}>
                <p className="arabic-text text-right text-sm">{d.arabic}</p>
                <p className="mt-1 text-[11px]" style={{ color: 'var(--muted)' }}>
                  {d.meaning} <span className="font-semibold" style={{ color: meta.accent }}>({d.source})</span>
                </p>
              </div>
            ))}
          </div>

          <form onSubmit={(e) => void addGoldenDua(e)} className="mt-3 flex gap-1.5">
            <select
              value={newDuaCat}
              onChange={(e) => setNewDuaCat(e.target.value)}
              aria-label="Dua category"
              className="rounded-xl px-2 text-[11px] font-semibold outline-none"
              style={{ backgroundColor: 'var(--surface)', color: 'var(--text)' }}
            >
              {['Family', 'Studies', 'Health', 'Deen'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              type="text"
              value={newDuaTitle}
              onChange={(e) => setNewDuaTitle(e.target.value)}
              placeholder="Add private dua…"
              className="min-h-[40px] flex-1 rounded-xl px-3 text-xs outline-none"
              style={{ backgroundColor: 'var(--surface)', color: 'var(--text)' }}
            />
            <button
              type="submit"
              aria-label="Save personal dua"
              className="tap-press flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: meta.accent, color: '#0B1215' }}
            >
              <Plus className="h-4 w-4" />
            </button>
          </form>

          {personalDuas.length > 0 && (
            <ul className="mt-2.5 space-y-1.5">
              {personalDuas.slice(0, 6).map((d) => (
                <li
                  key={d.id}
                  className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs"
                  style={{ backgroundColor: 'var(--surface)' }}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{d.title}</p>
                    <p className="text-[10px]" style={{ color: 'var(--muted)' }}>{d.category}</p>
                  </div>
                  {d.id !== undefined && (
                    <button
                      type="button"
                      onClick={() => {
                        if (status.isPreview) {
                          setPreviewNotice(true);
                          return;
                        }
                        void db.personalDuas.delete(d.id!);
                      }}
                      aria-label="Delete dua"
                      className="flex h-7 w-7 items-center justify-center rounded-lg"
                      style={{ color: 'var(--muted)' }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </BottomSheet>
  );
}
