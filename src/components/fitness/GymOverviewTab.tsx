import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Edit3,
  Flame,
  Lock,
  Palette,
  Plus,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  Trophy,
  Unlock,
} from 'lucide-react';
import {
  db,
  type AppSettings,
  type DietComplianceEntry,
  type DietComplianceStatus,
  type FitnessProfile,
  type FutureSelfNote,
  type GymLog,
  type GymStatus,
  type NonScaleWin,
  type PersonalRecord,
  type WeightLog,
  type WorkoutIntensity,
} from '../../db/database';
import {
  formatMonthHeading,
  formatShortDateLabel,
  getLocalDateKey,
  getMonthDateKeys,
  parseLocalDateKey,
} from '../../utils/dates';
import {
  computeWeeklyTargetStreak,
  computeXpFromHistory,
  evaluateCalorieStatus,
  getIsoWeekKey,
  getRankForXp,
  getSmartNextSplit,
} from '../../utils/fitnessEngine';
import { getRamadanWindowStatus, shouldShowRamadanUI } from '../../utils/hijriCalendar';
import { computeGymStats } from '../../utils/streaks';
import { triggerLightHaptic } from '../../utils/haptics';
import { VisualMuscleMap } from './VisualMuscleMap';
import { CleanCutCard } from './CleanCutCard';

interface GymOverviewTabProps {
  settings: AppSettings;
  profile: FitnessProfile;
  gymLogs: GymLog[];
  weightLogs: WeightLog[];
  dietLogs: DietComplianceEntry[];
  prs: PersonalRecord[];
  wins: NonScaleWin[];
  futureNotes: FutureSelfNote[];
  onOpenSettings: () => void;
}

const GYM_STATUS_OPTIONS: { id: GymStatus; label: string; color: string; bg: string }[] = [
  { id: 'went', label: 'Went', color: 'var(--bg)', bg: 'var(--accent)' },
  { id: 'rest', label: 'Rest Day', color: 'var(--accent)', bg: 'var(--accent-soft)' },
  { id: 'recovery', label: 'Recovery', color: '#38BDF8', bg: 'rgba(56,189,248,0.16)' },
  { id: 'sick', label: 'Sick', color: 'var(--warn)', bg: 'var(--warn-soft)' },
  { id: 'skipped', label: 'Skipped', color: 'var(--danger)', bg: 'var(--danger-soft)' },
];

const CARDIO_ACTIVITIES = ['Treadmill', 'Indoor Bike', 'Elliptical', 'Walking', 'HIIT', 'Football'];
const INTENSITY_OPTIONS: { id: WorkoutIntensity; label: string; color: string }[] = [
  { id: 'low', label: 'Low', color: '#38BDF8' },
  { id: 'medium', label: 'Medium', color: '#10B981' },
  { id: 'high', label: 'High', color: '#F59E0B' },
];
const SPLIT_COLORS = ['#10B981', '#38BDF8', '#F59E0B', '#A78BFA', '#F472B6', '#FB7185'];
const SPLIT_ICONS = ['💪', '🔥', '🏃', '🦵', '🛡️', '⚡'];
const WEEKDAY_HEADER = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const DIET_OPTIONS: { id: DietComplianceStatus; label: string; color: string }[] = [
  { id: 'on_target', label: 'On Target', color: '#10B981' },
  { id: 'slightly_over', label: 'Slightly Over', color: '#F59E0B' },
  { id: 'cheat_day', label: 'Cheat Day', color: '#EF4444' },
];

function defaultColorForTag(tag: string, idx: number): string {
  const hash = Array.from(tag).reduce((a, c) => a + c.charCodeAt(0), idx);
  return SPLIT_COLORS[hash % SPLIT_COLORS.length];
}

export function GymOverviewTab({
  settings,
  profile,
  gymLogs,
  weightLogs,
  dietLogs,
  prs,
  wins,
  futureNotes,
  onOpenSettings,
}: GymOverviewTabProps) {
  const todayKey = getLocalDateKey();
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);
  const [viewMonth, setViewMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), monthIndex: now.getMonth() };
  });
  const [noteDraft, setNoteDraft] = useState('');
  const [editingBanner, setEditingBanner] = useState(false);
  const [bannerDraft, setBannerDraft] = useState(profile.whyIStartedBanner);
  const [stylingTag, setStylingTag] = useState<string | null>(null);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [calTargetDraft, setCalTargetDraft] = useState(String(profile.dailyCalorieTarget ?? ''));
  const [todayCalDraft, setTodayCalDraft] = useState('');

  // Vault forms
  const [prTitle, setPrTitle] = useState('');
  const [prValue, setPrValue] = useState('');
  const [prCat, setPrCat] = useState('Endurance');
  const [winTitle, setWinTitle] = useState('');
  const [futureMsg, setFutureMsg] = useState('');
  const [futureType, setFutureType] = useState<'goal_weight' | 'gym_sessions'>('gym_sessions');
  const [futureTarget, setFutureTarget] = useState('25');

  const logsByDate = useMemo(() => new Map(gymLogs.map((l) => [l.date, l])), [gymLogs]);
  const dietByDate = useMemo(() => new Map(dietLogs.map((d) => [d.date, d])), [dietLogs]);

  const currentLog = logsByDate.get(selectedDateKey);
  const currentDiet = dietByDate.get(selectedDateKey);

  useEffect(() => {
    setNoteDraft(currentLog?.note ?? '');
  }, [selectedDateKey, currentLog?.note]);

  useEffect(() => {
    setTodayCalDraft(
      currentDiet?.calories !== null && currentDiet?.calories !== undefined
        ? String(currentDiet.calories)
        : '',
    );
  }, [selectedDateKey, currentDiet?.calories]);

  useEffect(() => {
    setCalTargetDraft(profile.dailyCalorieTarget ? String(profile.dailyCalorieTarget) : '');
  }, [profile.dailyCalorieTarget]);

  const deloadDaysLeft = useMemo(() => {
    if (!profile.deloadWeekActive || !profile.deloadEndsAt) return profile.deloadWeekActive ? 7 : 0;
    const diff = Math.ceil((new Date(profile.deloadEndsAt).getTime() - Date.now()) / 86_400_000);
    return Math.max(0, diff);
  }, [profile.deloadWeekActive, profile.deloadEndsAt]);

  // Auto-expire Deload Week cleanly once deloadEndsAt passes
  useEffect(() => {
    if (!profile.deloadWeekActive || !profile.deloadEndsAt) return;
    if (Date.now() >= new Date(profile.deloadEndsAt).getTime()) {
      void db.settings.update('default', {
        fitnessProfile: {
          ...profile,
          deloadWeekActive: false,
          deloadEndsAt: null,
        },
      });
    }
  }, [profile]);

  const isRamadanActive = useMemo(
    () => shouldShowRamadanUI(getRamadanWindowStatus(settings, new Date())),
    [settings],
  );

  const workoutAnalytics = useMemo(() => {
    const cardioCounts: Record<string, number> = {};
    let absCount = 0;
    const intensityCounts: Record<WorkoutIntensity, number> = { low: 0, medium: 0, high: 0 };
    for (const g of gymLogs) {
      if (g.status !== 'went') continue;
      const mods = g.cardioModalities ?? (g.cardioTag ? [g.cardioTag] : []);
      for (const m of mods) cardioCounts[m] = (cardioCounts[m] ?? 0) + 1;
      if (g.tags.some((t) => t.toLowerCase().includes('abs') || t.toLowerCase().includes('core'))) {
        absCount += 1;
      }
      if (g.intensity) intensityCounts[g.intensity] += 1;
    }
    return { cardioCounts, absCount, intensityCounts };
  }, [gymLogs]);

  const dailyStreak = useMemo(() => computeGymStats(gymLogs, todayKey), [gymLogs, todayKey]);
  const weeklyStats = useMemo(
    () => computeWeeklyTargetStreak(gymLogs, profile.weeklyGymTarget, profile.pauseModeActive, todayKey),
    [gymLogs, profile.weeklyGymTarget, profile.pauseModeActive, todayKey],
  );

  const smartNext = useMemo(
    () => getSmartNextSplit(settings.customGymTags, gymLogs),
    [settings.customGymTags, gymLogs],
  );

  const xp = useMemo(
    () => computeXpFromHistory(gymLogs, weightLogs, dietLogs, profile.xpTotal),
    [gymLogs, weightLogs, dietLogs, profile.xpTotal],
  );
  const rank = useMemo(() => getRankForXp(xp), [xp]);

  const totalGymSessions = useMemo(
    () => gymLogs.filter((l) => l.status === 'went').length,
    [gymLogs],
  );
  const latestWeightKg = useMemo(() => {
    if (weightLogs.length === 0) return profile.startWeightKg;
    return [...weightLogs].sort((a, b) => b.date.localeCompare(a.date))[0].weightKg;
  }, [weightLogs, profile.startWeightKg]);

  // Past You Ghost Tracker (this month up to today's day-of-month vs last month)
  const ghostComparison = useMemo(() => {
    const now = new Date();
    const dom = now.getDate();
    const thisPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevPrefix = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

    const thisCount = gymLogs.filter(
      (l) => l.status === 'went' && l.date.startsWith(thisPrefix) && Number(l.date.slice(8, 10)) <= dom,
    ).length;
    const prevCount = gymLogs.filter(
      (l) => l.status === 'went' && l.date.startsWith(prevPrefix) && Number(l.date.slice(8, 10)) <= dom,
    ).length;
    return { thisCount, prevCount, dom };
  }, [gymLogs]);

  // Weekly solo quests
  const weeklyQuests = useMemo(() => {
    const wk = getIsoWeekKey(todayKey);
    const weekDietOn = dietLogs.filter((d) => getIsoWeekKey(d.date) === wk && d.status === 'on_target').length;
    const weekWeights = weightLogs.filter((w) => getIsoWeekKey(w.date) === wk).length;
    return [
      { label: `Hit ${weeklyStats.target} gym sessions`, done: weeklyStats.thisWeekWent >= weeklyStats.target, cur: weeklyStats.thisWeekWent, max: weeklyStats.target },
      { label: '5 days On-Target diet', done: weekDietOn >= 5, cur: weekDietOn, max: 5 },
      { label: 'Log at least 1 weigh-in', done: weekWeights >= 1, cur: weekWeights, max: 1 },
    ];
  }, [dietLogs, weightLogs, todayKey, weeklyStats]);

  // Badges
  const badges = useMemo(
    () => [
      { label: 'First Step', unlocked: totalGymSessions >= 1 },
      { label: '10 Sessions', unlocked: totalGymSessions >= 10 },
      { label: '25 Club', unlocked: totalGymSessions >= 25 },
      { label: '4-Wk Streak', unlocked: weeklyStats.weeksStreak >= 4 },
      { label: 'PR Logged', unlocked: prs.length >= 1 },
    ],
    [totalGymSessions, weeklyStats.weeksStreak, prs.length],
  );

  // Calendar grid
  const monthKeys = useMemo(() => getMonthDateKeys(viewMonth.year, viewMonth.monthIndex), [viewMonth]);
  const leadingEmptyDays = useMemo(() => new Date(viewMonth.year, viewMonth.monthIndex, 1).getDay(), [viewMonth]);
  const monthWentCount = useMemo(
    () => monthKeys.reduce((c, k) => c + (logsByDate.get(k)?.status === 'went' ? 1 : 0), 0),
    [monthKeys, logsByDate],
  );

  const updateProfile = async (patch: Partial<FitnessProfile>) => {
    await db.settings.update('default', {
      fitnessProfile: { ...profile, ...patch },
    });
  };

  const handleOneTapCheckIn = async () => {
    const existing = await db.gymLogs.get(todayKey);
    const nextTags = existing?.tags?.length ? existing.tags : smartNext ? [smartNext] : [];
    await db.gymLogs.put({
      ...existing,
      date: todayKey,
      status: 'went',
      tags: nextTags,
      note: existing?.note ?? '',
      cardioTag: existing?.cardioTag,
      cardioModalities: existing?.cardioModalities,
      intensity: existing?.intensity ?? (profile.deloadWeekActive ? 'low' : undefined),
    });
    void triggerLightHaptic();
    setSelectedDateKey(todayKey);
  };

  const handleSelectStatus = async (status: GymStatus) => {
    const existing = await db.gymLogs.get(selectedDateKey);
    if (existing?.status === status) {
      await db.gymLogs.delete(selectedDateKey);
      return;
    }
    await db.gymLogs.put({
      date: selectedDateKey,
      status,
      tags: status === 'went' ? existing?.tags ?? [] : [],
      note: status === 'went' ? existing?.note ?? noteDraft.trim() : '',
      cardioTag: status === 'went' ? existing?.cardioTag : undefined,
      cardioModalities: status === 'went' ? existing?.cardioModalities : undefined,
      intensity:
        status === 'went'
          ? existing?.intensity ?? (profile.deloadWeekActive ? 'low' : undefined)
          : undefined,
    });
  };

  const handleToggleTag = async (tag: string) => {
    const existing = await db.gymLogs.get(selectedDateKey);
    const current = existing?.tags ?? [];
    const next = current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag];
    await db.gymLogs.put({
      ...existing,
      date: selectedDateKey,
      status: 'went',
      tags: next,
      note: existing?.note ?? noteDraft.trim(),
      cardioTag: existing?.cardioTag,
      cardioModalities: existing?.cardioModalities,
      intensity: existing?.intensity ?? (profile.deloadWeekActive ? 'low' : undefined),
    });
  };

  const handleToggleCardio = async (act: string) => {
    const existing = await db.gymLogs.get(selectedDateKey);
    if (!existing) return;
    const prevList = existing.cardioModalities ?? (existing.cardioTag ? [existing.cardioTag] : []);
    const nextList = prevList.includes(act)
      ? prevList.filter((x) => x !== act)
      : [...prevList, act];
    await db.gymLogs.update(selectedDateKey, {
      cardioModalities: nextList,
      cardioTag: nextList[0],
    });
  };

  const handleSetIntensity = async (level: WorkoutIntensity) => {
    const existing = await db.gymLogs.get(selectedDateKey);
    if (!existing) return;
    await db.gymLogs.update(selectedDateKey, { intensity: level });
  };

  const handleSaveCalories = async () => {
    const targetVal = Number(calTargetDraft) || null;
    if (targetVal !== (profile.dailyCalorieTarget ?? null)) {
      await updateProfile({ dailyCalorieTarget: targetVal });
    }
    const kcal = todayCalDraft.trim() ? Number(todayCalDraft) : null;
    const existing = await db.dietCompliance.where('date').equals(selectedDateKey).first();
    const evaluated = evaluateCalorieStatus(kcal, targetVal);
    const nextStatus: DietComplianceStatus =
      evaluated?.complianceStatus ?? existing?.status ?? 'on_target';
    if (existing?.id !== undefined) {
      await db.dietCompliance.update(existing.id, { calories: kcal, status: nextStatus });
    } else if (kcal !== null) {
      await db.dietCompliance.add({ date: selectedDateKey, calories: kcal, status: nextStatus });
    }
  };

  const calorieBadge = useMemo(
    () => evaluateCalorieStatus(currentDiet?.calories, profile.dailyCalorieTarget),
    [profile.dailyCalorieTarget, currentDiet?.calories],
  );

  const handleSetDiet = async (status: DietComplianceStatus) => {
    const existing = await db.dietCompliance.where('date').equals(selectedDateKey).first();
    if (existing?.status === status && existing.id !== undefined) {
      await db.dietCompliance.delete(existing.id);
      return;
    }
    if (existing?.id !== undefined) {
      await db.dietCompliance.update(existing.id, { status });
    } else {
      await db.dietCompliance.add({ date: selectedDateKey, status });
    }
  };

  const handleStyleTag = async (tag: string, color?: string, icon?: string) => {
    const prev = profile.customSplitStyles[tag] ?? {
      color: defaultColorForTag(tag, 0),
      icon: '💪',
    };
    await updateProfile({
      customSplitStyles: {
        ...profile.customSplitStyles,
        [tag]: { color: color ?? prev.color, icon: icon ?? prev.icon },
      },
    });
  };

  const hasCardioSelected = Boolean(
    currentLog?.tags.some((t) => /cardio|aerob/i.test(t)),
  );

  // Auto-check unlocked future-self notes
  useEffect(() => {
    for (const note of futureNotes) {
      if (note.unlockedAt || note.id === undefined) continue;
      const reached =
        note.unlockType === 'gym_sessions'
          ? totalGymSessions >= note.unlockTarget
          : profile.startWeightKg > profile.goalWeightKg
            ? latestWeightKg <= note.unlockTarget
            : latestWeightKg >= note.unlockTarget;
      if (reached) {
        void db.futureSelfNotes.update(note.id, { unlockedAt: todayKey });
      }
    }
  }, [futureNotes, totalGymSessions, latestWeightKg, profile.startWeightKg, profile.goalWeightKg, todayKey]);

  const handleAddPr = async () => {
    if (!prTitle.trim() || !prValue.trim()) return;
    await db.personalRecords.add({
      title: prTitle.trim(),
      value: prValue.trim(),
      date: todayKey,
      category: prCat,
    });
    setPrTitle('');
    setPrValue('');
  };

  const handleAddWin = async () => {
    if (!winTitle.trim()) return;
    await db.nonScaleWins.add({ date: todayKey, title: winTitle.trim() });
    setWinTitle('');
  };

  const handleAddFutureNote = async () => {
    if (!futureMsg.trim()) return;
    const t = Number.parseFloat(futureTarget);
    if (!Number.isFinite(t)) return;
    await db.futureSelfNotes.add({
      message: futureMsg.trim(),
      unlockType: futureType,
      unlockTarget: t,
      unlockedAt: null,
    });
    setFutureMsg('');
  };

  return (
    <div className="space-y-4">
      {/* Why I Started Banner */}
      <div
        className="rounded-2xl border px-3.5 py-2.5"
        style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--accent)' }}
      >
        {editingBanner ? (
          <div className="flex gap-2">
            <input
              type="text"
              value={bannerDraft}
              onChange={(e) => setBannerDraft(e.target.value)}
              className="min-h-[36px] flex-1 rounded-lg border px-2.5 text-xs outline-none"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
              placeholder="Write your 1-line why…"
            />
            <button
              type="button"
              onClick={async () => {
                await updateProfile({ whyIStartedBanner: bannerDraft.trim() || 'Stay steady.' });
                setEditingBanner(false);
              }}
              className="min-h-[36px] rounded-lg px-3 text-xs font-semibold"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
            >
              Save
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium italic" style={{ color: 'var(--text)' }}>
              “{profile.whyIStartedBanner}”
            </p>
            <button
              type="button"
              onClick={() => {
                setBannerDraft(profile.whyIStartedBanner);
                setEditingBanner(true);
              }}
              aria-label="Edit Why I Started note"
              className="shrink-0 p-1"
              style={{ color: 'var(--accent)' }}
            >
              <Edit3 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Special Modes Strip (Functional Deload Week / Travel-Exam Pause) */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => {
            const next = !profile.deloadWeekActive;
            const ends = next
              ? new Date(Date.now() + 7 * 86_400_000).toISOString()
              : null;
            void updateProfile({ deloadWeekActive: next, deloadEndsAt: ends });
          }}
          className="min-h-[32px] rounded-xl border px-2.5 text-[11px] font-semibold"
          style={{
            backgroundColor: profile.deloadWeekActive ? 'rgba(56,189,248,0.18)' : 'var(--surface)',
            borderColor: profile.deloadWeekActive ? '#38BDF8' : 'var(--border)',
            color: profile.deloadWeekActive ? '#38BDF8' : 'var(--muted)',
          }}
        >
          {profile.deloadWeekActive ? `✓ Deload (${deloadDaysLeft}d left)` : 'Deload Week'}
        </button>
        <button
          type="button"
          onClick={() => void updateProfile({ pauseModeActive: !profile.pauseModeActive })}
          className="min-h-[32px] rounded-xl border px-2.5 text-[11px] font-semibold"
          style={{
            backgroundColor: profile.pauseModeActive ? 'var(--warn-soft)' : 'var(--surface)',
            borderColor: profile.pauseModeActive ? 'var(--warn)' : 'var(--border)',
            color: profile.pauseModeActive ? 'var(--warn)' : 'var(--muted)',
          }}
        >
          {profile.pauseModeActive ? '⏸ Travel/Exam Pause' : 'Pause Mode'}
        </button>
      </div>

      {/* Functional Deload Recovery Banner */}
      {profile.deloadWeekActive && (
        <div
          className="rounded-2xl px-3.5 py-2.5 text-xs"
          style={{
            backgroundColor: 'rgba(56,189,248,0.12)',
            border: '1px solid rgba(56,189,248,0.35)',
            color: 'var(--text)',
          }}
        >
          <p className="font-bold" style={{ color: '#38BDF8' }}>
            Recovery / Deload Week Active ({deloadDaysLeft} day{deloadDaysLeft === 1 ? '' : 's'} remaining)
          </p>
          <p className="mt-0.5 text-[11px]" style={{ color: 'var(--muted)' }}>
            Intensity target set to Low / Medium · Heavy PR nudges paused so joints and energy recover cleanly.
          </p>
        </div>
      )}

      {/* 1-Tap "I'm at the Gym" Smart Check-In */}
      <button
        type="button"
        onClick={() => void handleOneTapCheckIn()}
        className="flex min-h-[58px] w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left"
        style={{
          backgroundColor: logsByDate.get(todayKey)?.status === 'went' ? 'var(--accent-soft)' : 'var(--accent)',
          borderColor: logsByDate.get(todayKey)?.status === 'went' ? 'var(--accent)' : 'transparent',
          color: logsByDate.get(todayKey)?.status === 'went' ? 'var(--text)' : 'var(--bg)',
        }}
      >
        <div className="flex items-center gap-3">
          <Dumbbell className="h-5 w-5 shrink-0" />
          <div>
            <p className="text-sm font-bold">
              {logsByDate.get(todayKey)?.status === 'went'
                ? 'Checked In Today ✓'
                : "I'm at the Gym — 1-Tap Check-In"}
            </p>
            {smartNext && (
              <p className="text-[11px] opacity-90">
                Up Next: <strong>{smartNext}</strong>
              </p>
            )}
          </div>
        </div>
        <Check className="h-4 w-4 shrink-0" />
      </button>

      {/* Streak & Rank Summary Cards */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--muted)' }}>
            <Flame className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            <span>Weekly Target Streak</span>
          </div>
          <p className="mt-1 text-xl font-bold tabular-nums">
            {weeklyStats.weeksStreak} wk · {weeklyStats.thisWeekWent}/{weeklyStats.target}
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-[10px]" style={{ color: 'var(--muted)' }}>
            <Shield className="h-3 w-3" style={{ color: 'var(--accent)' }} />
            {profile.streakFreezeTokens + weeklyStats.earnedFreezeTokens} Freeze token(s) · {dailyStreak.current}d active
          </p>
        </div>

        <div className="rounded-2xl border p-3" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--muted)' }}>
            <Trophy className="h-3.5 w-3.5" style={{ color: rank.current.color }} />
            <span>Rank · {xp} XP</span>
          </div>
          <p className="mt-1 text-xl font-bold" style={{ color: rank.current.color }}>
            {rank.current.name}
          </p>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--elevated)' }}>
            <div className="h-full rounded-full" style={{ width: `${rank.progressPct}%`, backgroundColor: rank.current.color }} />
          </div>
        </div>
      </div>

      {/* Selected Day Attendance, Splits, Cardio & Diet Compliance */}
      <section className="rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold">{formatShortDateLabel(selectedDateKey)}</h2>
            <p className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
              {selectedDateKey} · Backdate any day below
            </p>
          </div>
          <input
            type="date"
            value={selectedDateKey}
            max={todayKey}
            onChange={(e) => {
              if (!e.target.value) return;
              setSelectedDateKey(e.target.value);
              const d = parseLocalDateKey(e.target.value);
              setViewMonth({ year: d.getFullYear(), monthIndex: d.getMonth() });
            }}
            className="min-h-[34px] rounded-lg border px-2 text-[11px] outline-none"
            style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {GYM_STATUS_OPTIONS.map((opt) => {
            const active = currentLog?.status === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => void handleSelectStatus(opt.id)}
                className="flex min-h-[40px] items-center justify-center gap-1 rounded-xl border px-2 text-[11px] font-semibold"
                style={{
                  backgroundColor: active ? opt.bg : 'var(--elevated)',
                  borderColor: active ? 'transparent' : 'var(--border)',
                  color: active ? opt.color : 'var(--text)',
                }}
              >
                {active && <Check className="h-3 w-3" />}
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        {currentLog?.status === 'went' && (
          <div className="mt-3.5 space-y-3 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold">Splits &amp; Custom Colors</p>
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center gap-1 text-[11px] font-medium"
                style={{ color: 'var(--accent)' }}
              >
                <Settings className="h-3 w-3" /> Edit Tags
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {settings.customGymTags.map((tag, idx) => {
                const selected = currentLog.tags.includes(tag);
                const st = profile.customSplitStyles[tag] ?? {
                  color: defaultColorForTag(tag, idx),
                  icon: '💪',
                };
                return (
                  <div key={tag} className="inline-flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => void handleToggleTag(tag)}
                      className="min-h-[34px] rounded-xl border px-2.5 text-[11px] font-semibold"
                      style={{
                        backgroundColor: selected ? `${st.color}28` : 'var(--elevated)',
                        borderColor: selected ? st.color : 'var(--border)',
                        color: selected ? st.color : 'var(--text)',
                      }}
                    >
                      {st.icon} {tag}
                    </button>
                    <button
                      type="button"
                      onClick={() => setStylingTag((p) => (p === tag ? null : tag))}
                      aria-label={`Style ${tag}`}
                      className="p-1 opacity-70 hover:opacity-100"
                      style={{ color: st.color }}
                    >
                      <Palette className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>

            {stylingTag && (
              <div className="rounded-xl border p-2.5 text-xs" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
                <p className="mb-1.5 font-semibold">Customize “{stylingTag}”</p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {SPLIT_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => void handleStyleTag(stylingTag, c, undefined)}
                      className="h-6 w-6 rounded-full border-2"
                      style={{ backgroundColor: c, borderColor: '#fff' }}
                    />
                  ))}
                  {SPLIT_ICONS.map((ic) => (
                    <button
                      key={ic}
                      type="button"
                      onClick={() => void handleStyleTag(stylingTag, undefined, ic)}
                      className="rounded-lg border px-2 py-0.5"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      {ic}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {hasCardioSelected && (
              <div>
                <p className="mb-1 text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
                  Cardio Modalities (select multiple)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {CARDIO_ACTIVITIES.map((act) => {
                    const mods = currentLog.cardioModalities ?? (currentLog.cardioTag ? [currentLog.cardioTag] : []);
                    const active = mods.includes(act);
                    return (
                      <button
                        key={act}
                        type="button"
                        onClick={() => void handleToggleCardio(act)}
                        className="tap-press min-h-[32px] rounded-lg border px-2.5 text-[11px] font-semibold"
                        style={{
                          backgroundColor: active ? 'var(--accent-soft)' : 'var(--elevated)',
                          borderColor: active ? 'var(--accent)' : 'var(--border)',
                          color: active ? 'var(--accent)' : 'var(--muted)',
                        }}
                      >
                        {active ? `✓ ${act}` : act}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Workout Intensity 3-Level Selector */}
            <div>
              <p className="mb-1 text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
                Workout Intensity {profile.deloadWeekActive ? '(Deload target: Low / Medium)' : ''}
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {INTENSITY_OPTIONS.map((opt) => {
                  const defaultLevel: WorkoutIntensity = profile.deloadWeekActive ? 'low' : 'medium';
                  const active = (currentLog.intensity ?? defaultLevel) === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => void handleSetIntensity(opt.id)}
                      className="tap-press min-h-[34px] rounded-xl text-[11px] font-bold"
                      style={{
                        backgroundColor: active ? `${opt.color}28` : 'var(--elevated)',
                        border: `1px solid ${active ? opt.color : 'transparent'}`,
                        color: active ? opt.color : 'var(--muted)',
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Daily Calorie Target & Today's Calories */}
            <div
              className="space-y-2 rounded-xl p-3"
              style={{ backgroundColor: 'var(--elevated)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold">Daily Calorie Check (Optional)</p>
                {calorieBadge && (
                  <span
                    className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                    style={{ backgroundColor: calorieBadge.bg, color: calorieBadge.color }}
                  >
                    {calorieBadge.label}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <input
                  type="number"
                  value={calTargetDraft}
                  onChange={(e) => setCalTargetDraft(e.target.value)}
                  placeholder="Target"
                  className="min-h-[34px] rounded-lg px-2 text-xs tabular-nums outline-none"
                  style={{ backgroundColor: 'var(--surface)', color: 'var(--text)' }}
                  aria-label="Daily calorie target"
                />
                <input
                  type="number"
                  value={todayCalDraft}
                  onChange={(e) => setTodayCalDraft(e.target.value)}
                  placeholder="Today kcal"
                  className="min-h-[34px] rounded-lg px-2 text-xs tabular-nums outline-none"
                  style={{ backgroundColor: 'var(--surface)', color: 'var(--text)' }}
                  aria-label="Today's calories"
                />
                <button
                  type="button"
                  onClick={() => void handleSaveCalories()}
                  className="min-h-[34px] rounded-lg text-[11px] font-bold"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
                >
                  Save
                </button>
              </div>
            </div>

            {/* Collapsible Cardio / Abs / Intensity Analytics */}
            <div className="rounded-xl p-2.5" style={{ backgroundColor: 'var(--elevated)' }}>
              <button
                type="button"
                onClick={() => setAnalyticsOpen((o) => !o)}
                className="flex w-full items-center justify-between text-[11px] font-semibold"
                style={{ color: 'var(--text)' }}
              >
                <span>Cardio, Abs &amp; Intensity Summary</span>
                <span style={{ color: 'var(--accent)' }}>{analyticsOpen ? 'Hide' : 'Show'}</span>
              </button>
              {analyticsOpen && (
                <div className="mt-2 space-y-2 border-t pt-2 text-[10px]" style={{ borderColor: 'var(--border)' }}>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(workoutAnalytics.cardioCounts).map(([name, cnt]) => (
                      <span
                        key={name}
                        className="rounded-md px-2 py-0.5 font-semibold tabular-nums"
                        style={{ backgroundColor: 'var(--surface)', color: 'var(--accent)' }}
                      >
                        {name}: {cnt}
                      </span>
                    ))}
                    <span
                      className="rounded-md px-2 py-0.5 font-semibold tabular-nums"
                      style={{ backgroundColor: 'var(--surface)', color: 'var(--text)' }}
                    >
                      Abs/Core: {workoutAnalytics.absCount}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-center tabular-nums">
                    <div className="rounded-lg py-1" style={{ backgroundColor: 'var(--surface)', color: '#38BDF8' }}>
                      Low: {workoutAnalytics.intensityCounts.low}
                    </div>
                    <div className="rounded-lg py-1" style={{ backgroundColor: 'var(--surface)', color: '#10B981' }}>
                      Med: {workoutAnalytics.intensityCounts.medium}
                    </div>
                    <div className="rounded-lg py-1" style={{ backgroundColor: 'var(--surface)', color: '#F59E0B' }}>
                      High: {workoutAnalytics.intensityCounts.high}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                onBlur={() => void db.gymLogs.update(selectedDateKey, { note: noteDraft.trim() })}
                placeholder="Optional 1-line note…"
                className="min-h-[38px] flex-1 rounded-xl border px-3 text-xs outline-none"
                style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
              <button
                type="button"
                onClick={() => void db.gymLogs.update(selectedDateKey, { note: noteDraft.trim() })}
                className="min-h-[38px] rounded-xl border px-3 text-xs font-semibold"
                style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--accent)' }}
              >
                Save
              </button>
            </div>
          </div>
        )}

        {/* Simple Diet Compliance Toggle */}
        <div className="mt-3.5 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
          <div className="mb-1.5 flex items-center justify-between">
            <p className="text-xs font-semibold">Diet Compliance</p>
            {isRamadanActive && (
              <span className="text-[10px]" style={{ color: 'var(--accent)' }}>
                Daytime reminders paused (Ramadan)
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {DIET_OPTIONS.map((opt) => {
              const active = currentDiet?.status === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => void handleSetDiet(opt.id)}
                  className="min-h-[36px] rounded-xl border px-2 text-[11px] font-semibold"
                  style={{
                    backgroundColor: active ? `${opt.color}28` : 'var(--elevated)',
                    borderColor: active ? opt.color : 'var(--border)',
                    color: active ? opt.color : 'var(--muted)',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Slim synced Sugar & Oil Clean Cut quick-log bar */}
        <CleanCutCard compact />
      </section>

      {/* Visual Muscle Map */}
      <VisualMuscleMap gymLogs={gymLogs} />

      {/* Split Color-Coded Monthly Calendar */}
      <section className="rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">{formatMonthHeading(viewMonth.year, viewMonth.monthIndex)}</h2>
            <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
              {monthWentCount} gym sessions · Bottom dot = diet compliance
            </p>
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setViewMonth((p) => { const d = new Date(p.year, p.monthIndex - 1, 1); return { year: d.getFullYear(), monthIndex: d.getMonth() }; })}
              className="flex h-8 w-8 items-center justify-center rounded-lg border"
              style={{ borderColor: 'var(--border)' }}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMonth((p) => { const d = new Date(p.year, p.monthIndex + 1, 1); return { year: d.getFullYear(), monthIndex: d.getMonth() }; })}
              className="flex h-8 w-8 items-center justify-center rounded-lg border"
              style={{ borderColor: 'var(--border)' }}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold" style={{ color: 'var(--muted)' }}>
          {WEEKDAY_HEADER.map((d, i) => <div key={i}>{d}</div>)}
        </div>
        <div className="mt-1.5 grid grid-cols-7 gap-1">
          {Array.from({ length: leadingEmptyDays }).map((_, i) => <div key={`e-${i}`} />)}
          {monthKeys.map((key) => {
            const log = logsByDate.get(key);
            const diet = dietByDate.get(key);
            const dayNum = Number(key.slice(8, 10));
            const selected = key === selectedDateKey;
            const firstTag = log?.status === 'went' ? log.tags[0] : undefined;
            const splitColor = firstTag
              ? profile.customSplitStyles[firstTag]?.color ?? defaultColorForTag(firstTag, 0)
              : '#10B981';

            let bg = 'var(--elevated)';
            let fg = 'var(--text)';
            if (log?.status === 'went') { bg = `${splitColor}33`; fg = splitColor; }
            else if (log?.status === 'rest') { bg = 'var(--accent-soft)'; fg = 'var(--accent)'; }
            else if (log?.status === 'recovery') { bg = 'rgba(56,189,248,0.18)'; fg = '#38BDF8'; }
            else if (log?.status === 'sick') { bg = 'var(--warn-soft)'; fg = 'var(--warn)'; }
            else if (log?.status === 'skipped') { bg = 'var(--danger-soft)'; fg = 'var(--danger)'; }

            const dietDotColor =
              diet?.status === 'on_target'
                ? '#10B981'
                : diet?.status === 'slightly_over'
                  ? '#F59E0B'
                  : diet?.status === 'cheat_day'
                    ? '#EF4444'
                    : null;

            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedDateKey(key)}
                className="relative flex h-9 flex-col items-center justify-center rounded-lg border text-[11px] font-semibold tabular-nums"
                style={{
                  backgroundColor: bg,
                  color: fg,
                  borderColor: selected ? 'var(--accent)' : 'transparent',
                }}
              >
                <span>{dayNum}</span>
                {dietDotColor && (
                  <span className="h-1 w-1 rounded-full" style={{ backgroundColor: dietDotColor }} />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Past You Ghost Tracker & Weekly Solo Quests */}
      <div className="grid grid-cols-1 gap-3">
        <section className="rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">“Past You” Ghost Tracker</h2>
            <span className="text-[10px] font-semibold" style={{ color: ghostComparison.thisCount >= ghostComparison.prevCount ? '#10B981' : 'var(--warn)' }}>
              {ghostComparison.thisCount >= ghostComparison.prevCount ? 'Ahead!' : 'Catch up!'}
            </span>
          </div>
          <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
            By day {ghostComparison.dom}: <strong>{ghostComparison.thisCount}</strong> sessions this month vs{' '}
            <strong>{ghostComparison.prevCount}</strong> last month.
          </p>
        </section>

        <section className="rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
          <h2 className="mb-2 text-sm font-semibold">Weekly Solo Quests</h2>
          <div className="space-y-2">
            {weeklyQuests.map((q) => (
              <div key={q.label} className="flex items-center justify-between gap-2 text-xs">
                <span style={{ color: q.done ? 'var(--accent)' : 'var(--text)' }}>
                  {q.done ? '✓ ' : '○ '}
                  {q.label}
                </span>
                <span className="tabular-nums text-[11px]" style={{ color: 'var(--muted)' }}>
                  {q.cur}/{q.max}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5 border-t pt-2.5" style={{ borderColor: 'var(--border)' }}>
            {badges.map((b) => (
              <span
                key={b.label}
                className="inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-semibold"
                style={{
                  backgroundColor: b.unlocked ? 'var(--accent-soft)' : 'var(--elevated)',
                  borderColor: b.unlocked ? 'var(--accent)' : 'var(--border)',
                  color: b.unlocked ? 'var(--accent)' : 'var(--muted)',
                  opacity: b.unlocked ? 1 : 0.6,
                }}
              >
                <Award className="h-3 w-3" /> {b.label}
              </span>
            ))}
          </div>
        </section>
      </div>

      {/* PR Vault */}
      <section className="space-y-2.5 rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
        <h2 className="text-sm font-semibold">Personal Records (PR) Vault</h2>
        <div className="grid grid-cols-3 gap-1.5">
          <input value={prTitle} onChange={(e) => setPrTitle(e.target.value)} placeholder="e.g. 5K Run" className="col-span-2 min-h-[38px] rounded-xl border px-2.5 text-xs outline-none" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          <input value={prValue} onChange={(e) => setPrValue(e.target.value)} placeholder="26:40" className="min-h-[38px] rounded-xl border px-2.5 text-xs outline-none" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        </div>
        <div className="flex gap-2">
          <select value={prCat} onChange={(e) => setPrCat(e.target.value)} className="min-h-[36px] flex-1 rounded-xl border px-2.5 text-xs outline-none" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}>
            <option>Endurance</option><option>Consistency</option><option>Calisthenics</option><option>Other</option>
          </select>
          <button type="button" onClick={() => void handleAddPr()} className="inline-flex min-h-[36px] items-center gap-1 rounded-xl px-3 text-xs font-semibold" style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}>
            <Plus className="h-3.5 w-3.5" /> Add PR
          </button>
        </div>
        {prs.map((p) => (
          <div key={p.id} className="flex items-center justify-between rounded-xl border px-3 py-2 text-xs" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
            <div><p className="font-semibold">{p.title} · <span style={{ color: 'var(--accent)' }}>{p.value}</span></p><p className="text-[10px]" style={{ color: 'var(--muted)' }}>{p.category} · {p.date}</p></div>
            <button type="button" onClick={() => p.id !== undefined && void db.personalRecords.delete(p.id)} style={{ color: 'var(--danger)' }}><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        ))}
      </section>

      {/* Non-Scale Wins */}
      <section className="space-y-2.5 rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
        <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold"><Sparkles className="h-4 w-4" style={{ color: 'var(--accent)' }} />Non-Scale Wins</h2>
        <div className="flex gap-2">
          <input value={winTitle} onChange={(e) => setWinTitle(e.target.value)} placeholder="e.g. Dropped 1 belt hole, L shirt loose" className="min-h-[38px] flex-1 rounded-xl border px-3 text-xs outline-none" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          <button type="button" onClick={() => void handleAddWin()} className="min-h-[38px] rounded-xl px-3 text-xs font-semibold" style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}>Add</button>
        </div>
        {wins.map((w) => (
          <div key={w.id} className="flex items-center justify-between rounded-xl border px-3 py-2 text-xs" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
            <span>🎉 {w.title} <span className="text-[10px]" style={{ color: 'var(--muted)' }}>({w.date})</span></span>
            <button type="button" onClick={() => w.id !== undefined && void db.nonScaleWins.delete(w.id)} style={{ color: 'var(--danger)' }}><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        ))}
      </section>

      {/* Locked Future-Self Notes */}
      <section className="space-y-2.5 rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
        <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold"><Lock className="h-4 w-4" style={{ color: 'var(--accent)' }} />Future-Self Notes</h2>
        <textarea value={futureMsg} onChange={(e) => setFutureMsg(e.target.value)} rows={2} placeholder="Write a message to unlock later…" className="w-full rounded-xl border px-3 py-2 text-xs outline-none" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        <div className="flex gap-2">
          <select value={futureType} onChange={(e) => setFutureType(e.target.value as 'goal_weight' | 'gym_sessions')} className="min-h-[36px] flex-1 rounded-xl border px-2 text-xs outline-none" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}>
            <option value="gym_sessions">Unlock at Gym Sessions</option>
            <option value="goal_weight">Unlock at Weight ({profile.weightUnit})</option>
          </select>
          <input type="number" step="0.1" value={futureTarget} onChange={(e) => setFutureTarget(e.target.value)} className="min-h-[36px] w-20 rounded-xl border px-2 text-xs outline-none" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          <button type="button" onClick={() => void handleAddFutureNote()} className="min-h-[36px] rounded-xl px-3 text-xs font-semibold" style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}>Lock</button>
        </div>
        {futureNotes.map((n) => (
          <div key={n.id} className="rounded-xl border p-3 text-xs" style={{ backgroundColor: 'var(--elevated)', borderColor: n.unlockedAt ? 'var(--accent)' : 'var(--border)' }}>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 font-semibold" style={{ color: n.unlockedAt ? 'var(--accent)' : 'var(--muted)' }}>
                {n.unlockedAt ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                {n.unlockType === 'gym_sessions' ? `${n.unlockTarget} gym sessions` : `${n.unlockTarget} ${profile.weightUnit}`}
              </span>
              <button type="button" onClick={() => n.id !== undefined && void db.futureSelfNotes.delete(n.id)} style={{ color: 'var(--danger)' }}><Trash2 className="h-3.5 w-3.5" /></button>
            </div>
            <p className="mt-1 italic" style={{ color: n.unlockedAt ? 'var(--text)' : 'var(--muted)' }}>
              {n.unlockedAt ? `“${n.message}”` : 'Locked until milestone is reached…'}
            </p>
          </div>
        ))}
      </section>
    </div>
  );
}
