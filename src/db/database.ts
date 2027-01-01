import Dexie, { type EntityTable } from 'dexie';
import { DEFAULT_GYM_TAGS, FARD_PRAYERS, type FardPrayer } from '../constants/prayer';
import type { AppTheme, Madhab } from '../types/navigation';
import { getLocalDateKey } from '../utils/dates';

export type NamazStatus = 'jamaah' | 'on_time' | 'delayed' | 'missed' | 'unlogged';
export type KhushuRating = 1 | 2 | 3 | null;
export type GymStatus = 'went' | 'rest' | 'recovery' | 'sick' | 'skipped';
export type HabitAnchor = 'anytime' | FardPrayer;
export type HabitType = 'build' | 'avoid';
export type HabitLogStatus = 'done' | 'excused' | 'missed';

export type WeightTrackingFrequency = 'daily' | 'twice_weekly' | 'weekly' | 'monthly';
export type WeightUnit = 'kg' | 'lbs';
export type ActivityLevel = 1.2 | 1.375 | 1.55 | 1.725 | 1.9;
export type BiologicalSex = 'male' | 'female';
export type DietComplianceStatus = 'on_target' | 'slightly_over' | 'cheat_day';
export type CleanCutLevel = 'clean' | 'light' | 'heavy';
export type RefeedMealTag = 'light_protein' | 'normal' | 'heavy' | null;
export type PhotoAngle = 'front' | 'side';

export interface CleanEatingLog {
  date: string; // Primary Key, local YYYY-MM-DD
  sugarCut: CleanCutLevel | null;
  oilCut: CleanCutLevel | null;
  note?: string;
  updatedAt: number;
}

export interface SplitStyle {
  color: string;
  icon: string;
}

export interface FitnessProfile {
  heightCm: number;
  age: number;
  sex: BiologicalSex;
  startWeightKg: number;
  goalWeightKg: number;
  activityLevel: ActivityLevel;
  weightTrackingFrequency: WeightTrackingFrequency;
  weightUnit: WeightUnit;
  weeklyGymTarget: number;
  whyIStartedBanner: string;
  pauseModeActive: boolean;
  deloadWeekActive: boolean;
  streakFreezeTokens: number;
  photoVaultPinHash: string | null;
  photoVaultRecoveryQuestion: string | null;
  photoVaultRecoveryAnswerHash: string | null;
  customSplitStyles: Record<string, SplitStyle>;
  xpTotal: number;
  lastRecalibratedWeightKg?: number;
  dailyCalorieTarget?: number | null;
  deloadEndsAt?: string | null;
}

export interface WeightLog {
  id?: number;
  date: string; // YYYY-MM-DD (unique)
  weightKg: number; // 1 decimal
  note: string;
  highSodiumOrHeavyMeal: boolean;
  updatedAt: string;
}

export interface BodyMeasurement {
  id?: number;
  date: string; // YYYY-MM-DD (unique)
  waistCm: number | null;
  neckCm: number | null;
  chestCm: number | null;
  armCm: number | null;
  hipCm?: number | null;
}

export interface ProgressPhoto {
  id?: number;
  date: string; // YYYY-MM-DD
  angle: PhotoAngle;
  imageBlob: Blob | string;
  note: string;
}

export interface DietComplianceEntry {
  id?: number;
  date: string; // YYYY-MM-DD (unique)
  status: DietComplianceStatus;
  calories?: number | null;
}

export interface FastingSession {
  id?: number;
  startTime: string; // ISO datetime string
  plannedEndTime: string; // ISO datetime string
  actualEndTime: string | null;
  targetHours: number;
  isSunnahFast: boolean;
  preFastWeightKg: number | null;
  postFastWeightKg: number | null;
  postRefeedWeightKg: number | null;
  refeedMealTag: RefeedMealTag;
  electrolyteChecked: boolean;
  completed: boolean;
  /** Strict 1-way source tag: 'deen' fasts auto-flow to Dunya; 'dunya' fasts never enter Deen. */
  source?: 'deen' | 'dunya';
}

export interface PersonalRecord {
  id?: number;
  title: string;
  value: string;
  date: string;
  category: string;
}

export interface NonScaleWin {
  id?: number;
  date: string;
  title: string;
}

export interface FutureSelfNote {
  id?: number;
  message: string;
  unlockType: 'goal_weight' | 'gym_sessions';
  unlockTarget: number;
  unlockedAt: string | null;
}

export interface TravelPlanSettings {
  arrivalTime: string; // Local 24h "HH:MM"
  travelingAllDay: boolean;
}

export interface BookProgressState {
  chapterNumber: number;
  pageNumber: number;
  updatedAt: string;
}

export interface ProphetProgressState {
  episodeNumber: number;
  updatedAt: string;
}

export interface JumuahLog {
  weekKey: string; // Thursday YYYY-MM-DD key (resets each Thu Maghrib)
  kahfSegments: number[]; // 1..4
  salawatTotal: number;
  salawatMode: 'short' | 'ibrahim';
  sunnahChecks: string[]; // pill ids
  honored: boolean;
  updatedAt: string;
}

export type HomeCardId =
  | 'jumuah'
  | 'countdown'
  | 'prayers'
  | 'weakest'
  | 'khatm'
  | 'dailyGoal'
  | 'morningProgress'
  | 'qaza'
  | 'hijriStrip'
  | 'qibla'
  | 'dailyQuote'
  | 'continueReading';

export const DEFAULT_HOME_CARD_ORDER: HomeCardId[] = [
  'jumuah',
  'countdown',
  'prayers',
  'weakest',
  'khatm',
  'dailyGoal',
  'morningProgress',
  'qaza',
  'hijriStrip',
  'qibla',
  'dailyQuote',
  'continueReading',
];

export interface KhatamArchiveEntry {
  khatamNumber: number;
  startedAt: string; // YYYY-MM-DD
  completedAt: string; // YYYY-MM-DD
  daysTaken: number;
}

export type AyahRange = [number, number]; // inclusive [startAyah, endAyah]

export interface KhatamState {
  id: 'default';
  activeKhatamNumber: number;
  startedAt: string; // YYYY-MM-DD
  /** Compact merged [start, end] inclusive Ayah ranges per Surah (1..114). Zero double-counting! */
  completedBySurah: Record<number, AyahRange[]>;
  completedKhatams: KhatamArchiveEntry[];
}

export type QuranExperienceMode = 'recite' | 'read';

export interface RamadanLog {
  id: string; // e.g., "<hijriYear>-01" .. "<hijriYear>-30"
  hijriYear: number;
  day: number; // 1..30
  fasted: boolean;
  tarawihRakats: number; // 0, 8, 20, or custom
  witrDone: boolean;
  tahajjudDone: boolean;
  juzCompleted: boolean;
  updatedAt: string;
}

export type PrayerTimingStatus = 'on-time' | 'delayed' | 'qada';
export type NamazLoggingMode = 'simple' | 'detailed' | 'focus';
export type WorkoutIntensity = 'low' | 'medium' | 'high';
export type HijriRegionPreset = 'local-india' | 'umm-al-qura';
export type MoonPromptTestMode =
  | false
  | 'shaban29'
  | 'shaban29_e2'
  | 'ramadan29'
  | 'ramadan29_e2';

export interface MoonPromptEntry {
  declines: number;
  lastDeclinedDate?: string; // local YYYY-MM-DD
  confirmed?: boolean;
}

export interface AppSettings {
  id: 'default';
  theme: AppTheme;
  quranTheme: AppTheme;
  lat: number;
  lng: number;
  cityLabel: string;
  calcMethod: string;
  madhab: Madhab;
  customGymTags: string[];
  khatmTargetDate: string | null;
  showMorningProgress?: boolean;
  showEveningProgress?: boolean;
  showDailyReadingGoal?: boolean;
  showPrayerTimingBadges?: boolean;
  namazMode?: NamazLoggingMode;
  prayerGraceMinutes?: number;
  perPrayerGraceMinutes?: Partial<Record<FardPrayer, number>>;
  /** @deprecated Legacy field kept only for backwards-compatible JSON backup restore. */
  hijriOffset?: -2 | -1 | 0 | 1 | 2;
  /** Locality baseline: 'local-india' applies -1 day from Umm al-Qura; 'umm-al-qura' applies 0. */
  hijriRegionPreset?: HijriRegionPreset;
  /** Confirmed local Gregorian start date ("YYYY-MM-DD") keyed by Hijri "YYYY-MM" (e.g. "1448-09", "1448-10"). */
  hijriMonthOverrides?: Record<string, string>;
  /** Hijri "YYYY-MM" keys already confirmed via the home Moon-Sighting prompt (legacy compat). */
  confirmedMoonMonths?: string[];
  /** 2-evening cascading moon-sighting prompt state keyed by Hijri "YYYY-MM" ("YYYY-09" / "YYYY-10"). */
  moonPromptState?: Record<string, MoonPromptEntry>;
  ramadanModeEnabled?: boolean;
  ramadanPreviewDay?: number | null;
  ramadanConfirmedYear?: number | null;
  ramadanPromptTest?: MoonPromptTestMode | boolean;
  developerOptionsUnlocked?: boolean;
  notifSuhoorEnd?: boolean;
  notifIftarGolden?: boolean;
  quranExperienceMode?: QuranExperienceMode;
  quranAutoMarkOnAudio?: boolean;
  jumuahModeEnabled?: boolean;
  jumuahPreviewMode?: 'eve' | 'morning' | 'golden' | null;
  qadaPaceMode?: boolean;
  notifPrayerEnd?: boolean;
  notifGoldenHour?: boolean;
  notifFastingMilestones?: boolean;
  lastBackupAt?: string | null;
  defaultStartupSpace?: 'deen' | 'dunya' | 'last';
  lastUsedSpace?: 'deen' | 'dunya';
  homeCardOrder?: HomeCardId[];
  hiddenHomeCards?: HomeCardId[];
  biometricVaultEnabled?: boolean;
  duaVaultLocked?: boolean;
  travelPlan?: TravelPlanSettings;
  favoriteQuoteIds?: string[];
  favoriteDuaIds?: string[];
  quranReciterId?: string;
  lastQuranStory?: { surahNumber: number; episodeNumber: number };
  lastBookProgress?: Record<string, BookProgressState>;
  lastProphetProgress?: Record<string, ProphetProgressState>;
  lastProphetSlug?: string;
  fitnessProfile?: FitnessProfile;
}

export interface NamazLog {
  id?: number;
  date: string;
  prayer: FardPrayer;
  status: NamazStatus;
  sunnahDone: boolean;
  naflTags: string[];
  khushuRating: KhushuRating;
  isQasr: boolean;
  combined?: boolean;
  timingStatus?: PrayerTimingStatus;
}

export interface QazaBankEntry {
  prayer: FardPrayer;
  count: number;
}

export interface GymLog {
  date: string;
  status: GymStatus;
  tags: string[];
  note: string;
  cardioTag?: string;
  cardioModalities?: string[];
  intensity?: WorkoutIntensity;
}

export interface Habit {
  id?: number;
  title: string;
  anchor: HabitAnchor;
  type: HabitType;
  createdAt: string;
  archived: boolean;
}

export interface HabitLog {
  id?: number;
  date: string;
  habitId: number;
  status: HabitLogStatus;
}

export interface QuranBookmark {
  surah: number;
  ayah: number;
  label?: string;
  tag?: 'Favorite' | 'Memorize' | 'Reflect';
  createdAt: string;
}

export interface QuranState {
  id: 'default';
  lastSurah: number;
  lastAyah: number;
  completedJuz: number[];
  bookmarks: QuranBookmark[];
  ayahsReadToday: number;
  memorizedAyahs?: string[];
  memorizedSurahs?: number[];
  lastReadDate?: string;
  khatmNumber?: number;
  startedAt?: string;
  ayahNotes?: Record<string, string>;
  dailyAyahGoal?: number;
}

export interface KhatmHistoryEntry {
  id?: number;
  khatmNumber: number;
  startedAt: string;
  completedAt: string;
  durationDays: number;
}

export interface SpiritualLog {
  date: string;
  morningAdhkar: boolean;
  eveningAdhkar: boolean;
  tasbihTotal: number;
  salawatTotal: number;
  muhasabahNote: string;
  shukrLine: string;
  morningCounts?: Record<string, number>;
  eveningCounts?: Record<string, number>;
  tasbihByPreset?: Record<string, number>;
}

export interface PersonalDua {
  id?: number;
  title: string;
  body: string;
  category: string;
  answered: boolean;
  createdAt: string;
  answeredAt?: string | null;
}

export type StoryProgressKind = 'prophet' | 'seerah' | 'sahabah' | 'book';

export interface StoryProgressEntry {
  id: string; // e.g., "prophet:adam", "seerah:hijrah", "sahabah:abu-bakr"
  kind: StoryProgressKind;
  completed: boolean;
  completedAt?: string | null;
  bestScore?: number | null;
  quizTotal?: number | null;
}

export interface QuranStoryLogEntry {
  id: string; // e.g., "s001_e1"
  surahNumber: number;
  episodeNumber: number;
  completed: boolean;
  completedAt?: string | null; // local YYYY-MM-DD
  bookmarked: boolean;
  reflectionNote: string;
  updatedAt: string; // local YYYY-MM-DD
}

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'default',
  theme: 'amoled',
  quranTheme: 'sepia',
  lat: 10.9506,
  lng: 76.349,
  cityLabel: 'Thachanattukara, Kerala 678583',
  calcMethod: 'Karachi',
  madhab: 'shafi',
  customGymTags: [...DEFAULT_GYM_TAGS],
  khatmTargetDate: null,
  showMorningProgress: true,
  showEveningProgress: true,
  showDailyReadingGoal: true,
  showPrayerTimingBadges: true,
  namazMode: 'detailed',
  prayerGraceMinutes: 15,
  perPrayerGraceMinutes: {},
  hijriOffset: 0,
  hijriRegionPreset: 'local-india',
  hijriMonthOverrides: {},
  confirmedMoonMonths: [],
  moonPromptState: {},
  ramadanModeEnabled: true,
  ramadanPreviewDay: null,
  ramadanConfirmedYear: null,
  ramadanPromptTest: false,
  developerOptionsUnlocked: false,
  notifSuhoorEnd: false,
  notifIftarGolden: false,
  quranExperienceMode: 'read',
  quranAutoMarkOnAudio: false,
  jumuahModeEnabled: true,
  jumuahPreviewMode: null,
  qadaPaceMode: false,
  notifPrayerEnd: false,
  notifGoldenHour: false,
  notifFastingMilestones: false,
  lastBackupAt: null,
  defaultStartupSpace: 'last',
  homeCardOrder: [...DEFAULT_HOME_CARD_ORDER],
  hiddenHomeCards: [],
  biometricVaultEnabled: false,
  duaVaultLocked: false,
};

export const DEFAULT_QURAN_STATE: QuranState = {
  id: 'default',
  lastSurah: 1,
  lastAyah: 1,
  completedJuz: [],
  bookmarks: [],
  ayahsReadToday: 0,
  khatmNumber: 1,
  startedAt: getLocalDateKey(),
};

export const DEFAULT_KHATAM_STATE: KhatamState = {
  id: 'default',
  activeKhatamNumber: 1,
  startedAt: getLocalDateKey(),
  completedBySurah: {},
  completedKhatams: [],
};

export class DeenAndDisciplineDatabase extends Dexie {
  settings!: EntityTable<AppSettings, 'id'>;
  namazLogs!: EntityTable<NamazLog, 'id'>;
  qazaBank!: EntityTable<QazaBankEntry, 'prayer'>;
  gymLogs!: EntityTable<GymLog, 'date'>;
  habits!: EntityTable<Habit, 'id'>;
  habitLogs!: EntityTable<HabitLog, 'id'>;
  quranState!: EntityTable<QuranState, 'id'>;
  khatmHistory!: EntityTable<KhatmHistoryEntry, 'id'>;
  spiritualLogs!: EntityTable<SpiritualLog, 'date'>;
  personalDuas!: EntityTable<PersonalDua, 'id'>;
  storyProgress!: EntityTable<StoryProgressEntry, 'id'>;
  quranStoryLogs!: EntityTable<QuranStoryLogEntry, 'id'>;
  weightLogs!: EntityTable<WeightLog, 'id'>;
  bodyMeasurements!: EntityTable<BodyMeasurement, 'id'>;
  progressPhotos!: EntityTable<ProgressPhoto, 'id'>;
  dietCompliance!: EntityTable<DietComplianceEntry, 'id'>;
  fastingSessions!: EntityTable<FastingSession, 'id'>;
  personalRecords!: EntityTable<PersonalRecord, 'id'>;
  nonScaleWins!: EntityTable<NonScaleWin, 'id'>;
  futureSelfNotes!: EntityTable<FutureSelfNote, 'id'>;
  jumuahLogs!: EntityTable<JumuahLog, 'weekKey'>;
  khatamState!: EntityTable<KhatamState, 'id'>;
  ramadanLogs!: EntityTable<RamadanLog, 'id'>;
  cleanEatingLogs!: EntityTable<CleanEatingLog, 'date'>;

  constructor() {
    super('DeenAndDisciplineDB');

    this.version(1).stores({
      settings: 'id',
      namazLogs: '++id, [date+prayer], date, prayer',
      qazaBank: 'prayer',
      gymLogs: 'date',
      habits: '++id, title, anchor, type, createdAt, archived',
      habitLogs: '++id, [date+habitId], date, habitId, status',
      quranState: 'id',
      spiritualLogs: 'date',
      personalDuas: '++id, title, body, category, answered, createdAt',
    });

    this.version(2).stores({
      settings: 'id',
      namazLogs: '++id, [date+prayer], date, prayer',
      qazaBank: 'prayer',
      gymLogs: 'date',
      habits: '++id, title, anchor, type, createdAt, archived',
      habitLogs: '++id, [date+habitId], date, habitId, status',
      quranState: 'id',
      khatmHistory: '++id, khatmNumber, startedAt, completedAt, durationDays',
      spiritualLogs: 'date',
      personalDuas: '++id, title, body, category, answered, createdAt',
    });

    this.version(3).stores({
      settings: 'id',
      namazLogs: '++id, [date+prayer], date, prayer',
      qazaBank: 'prayer',
      gymLogs: 'date',
      habits: '++id, title, anchor, type, createdAt, archived',
      habitLogs: '++id, [date+habitId], date, habitId, status',
      quranState: 'id',
      khatmHistory: '++id, khatmNumber, startedAt, completedAt, durationDays',
      spiritualLogs: 'date',
      personalDuas: '++id, title, body, category, answered, createdAt',
      storyProgress: 'id, kind, completed, completedAt',
    });

    this.version(4).stores({
      settings: 'id',
      namazLogs: '++id, [date+prayer], date, prayer',
      qazaBank: 'prayer',
      gymLogs: 'date',
      habits: '++id, title, anchor, type, createdAt, archived',
      habitLogs: '++id, [date+habitId], date, habitId, status',
      quranState: 'id',
      khatmHistory: '++id, khatmNumber, startedAt, completedAt, durationDays',
      spiritualLogs: 'date',
      personalDuas: '++id, title, body, category, answered, createdAt',
      storyProgress: 'id, kind, completed, completedAt',
      quranStoryLogs: 'id, surahNumber, completed, completedAt',
    });

    this.version(5).stores({
      settings: 'id',
      namazLogs: '++id, [date+prayer], date, prayer',
      qazaBank: 'prayer',
      gymLogs: 'date',
      habits: '++id, title, anchor, type, createdAt, archived',
      habitLogs: '++id, [date+habitId], date, habitId, status',
      quranState: 'id',
      khatmHistory: '++id, khatmNumber, startedAt, completedAt, durationDays',
      spiritualLogs: 'date',
      personalDuas: '++id, title, body, category, answered, createdAt',
      storyProgress: 'id, kind, completed, completedAt',
      quranStoryLogs: 'id, surahNumber, completed, completedAt',
      weightLogs: '++id, &date, updatedAt',
      bodyMeasurements: '++id, &date',
      progressPhotos: '++id, date, angle',
      dietCompliance: '++id, &date, status',
      fastingSessions: '++id, startTime, completed',
      personalRecords: '++id, date, category',
      nonScaleWins: '++id, date',
      futureSelfNotes: '++id, unlockType, unlockedAt',
    });

    this.version(6).stores({
      settings: 'id',
      namazLogs: '++id, [date+prayer], date, prayer',
      qazaBank: 'prayer',
      gymLogs: 'date',
      habits: '++id, title, anchor, type, createdAt, archived',
      habitLogs: '++id, [date+habitId], date, habitId, status',
      quranState: 'id',
      khatmHistory: '++id, khatmNumber, startedAt, completedAt, durationDays',
      spiritualLogs: 'date',
      personalDuas: '++id, title, body, category, answered, createdAt',
      storyProgress: 'id, kind, completed, completedAt',
      quranStoryLogs: 'id, surahNumber, completed, completedAt',
      weightLogs: '++id, &date, updatedAt',
      bodyMeasurements: '++id, &date',
      progressPhotos: '++id, date, angle',
      dietCompliance: '++id, &date, status',
      fastingSessions: '++id, startTime, completed',
      personalRecords: '++id, date, category',
      nonScaleWins: '++id, date',
      futureSelfNotes: '++id, unlockType, unlockedAt',
      jumuahLogs: 'weekKey, honored, updatedAt',
    });

    this.version(7).stores({
      settings: 'id',
      namazLogs: '++id, [date+prayer], date, prayer',
      qazaBank: 'prayer',
      gymLogs: 'date',
      habits: '++id, title, anchor, type, createdAt, archived',
      habitLogs: '++id, [date+habitId], date, habitId, status',
      quranState: 'id',
      khatmHistory: '++id, khatmNumber, startedAt, completedAt, durationDays',
      spiritualLogs: 'date',
      personalDuas: '++id, title, body, category, answered, createdAt',
      storyProgress: 'id, kind, completed, completedAt',
      quranStoryLogs: 'id, surahNumber, completed, completedAt',
      weightLogs: '++id, &date, updatedAt',
      bodyMeasurements: '++id, &date',
      progressPhotos: '++id, date, angle',
      dietCompliance: '++id, &date, status',
      fastingSessions: '++id, startTime, completed',
      personalRecords: '++id, date, category',
      nonScaleWins: '++id, date',
      futureSelfNotes: '++id, unlockType, unlockedAt',
      jumuahLogs: 'weekKey, honored, updatedAt',
      khatamState: 'id',
    });

    this.version(8).stores({
      settings: 'id',
      namazLogs: '++id, [date+prayer], date, prayer',
      qazaBank: 'prayer',
      gymLogs: 'date',
      habits: '++id, title, anchor, type, createdAt, archived',
      habitLogs: '++id, [date+habitId], date, habitId, status',
      quranState: 'id',
      khatmHistory: '++id, khatmNumber, startedAt, completedAt, durationDays',
      spiritualLogs: 'date',
      personalDuas: '++id, title, body, category, answered, createdAt',
      storyProgress: 'id, kind, completed, completedAt',
      quranStoryLogs: 'id, surahNumber, completed, completedAt',
      weightLogs: '++id, &date, updatedAt',
      bodyMeasurements: '++id, &date',
      progressPhotos: '++id, date, angle',
      dietCompliance: '++id, &date, status',
      fastingSessions: '++id, startTime, completed',
      personalRecords: '++id, date, category',
      nonScaleWins: '++id, date',
      futureSelfNotes: '++id, unlockType, unlockedAt',
      jumuahLogs: 'weekKey, honored, updatedAt',
      khatamState: 'id',
      ramadanLogs: 'id, hijriYear, day',
    });

    this.version(9).stores({
      settings: 'id',
      namazLogs: '++id, [date+prayer], date, prayer',
      qazaBank: 'prayer',
      gymLogs: 'date',
      habits: '++id, title, anchor, type, createdAt, archived',
      habitLogs: '++id, [date+habitId], date, habitId, status',
      quranState: 'id',
      khatmHistory: '++id, khatmNumber, startedAt, completedAt, durationDays',
      spiritualLogs: 'date',
      personalDuas: '++id, title, body, category, answered, createdAt',
      storyProgress: 'id, kind, completed, completedAt',
      quranStoryLogs: 'id, surahNumber, completed, completedAt',
      weightLogs: '++id, &date, updatedAt',
      bodyMeasurements: '++id, &date',
      progressPhotos: '++id, date, angle',
      dietCompliance: '++id, &date, status',
      fastingSessions: '++id, startTime, completed',
      personalRecords: '++id, date, category',
      nonScaleWins: '++id, date',
      futureSelfNotes: '++id, unlockType, unlockedAt',
      jumuahLogs: 'weekKey, honored, updatedAt',
      khatamState: 'id',
      ramadanLogs: 'id, hijriYear, day',
      cleanEatingLogs: 'date, updatedAt',
    });
  }
}

/**
 * Atomic, idempotent update for a single Clean Cut field (Sugar or Oil).
 * Never overwrites the sibling field; tapping the active pill clears it back to null.
 */
export async function toggleCleanCutField(
  date: string,
  field: 'sugarCut' | 'oilCut',
  level: CleanCutLevel,
): Promise<CleanCutLevel | null> {
  let result: CleanCutLevel | null = null;
  await db.transaction('rw', db.cleanEatingLogs, async () => {
    const existing = await db.cleanEatingLogs.get(date);
    const current = existing?.[field] ?? null;
    const nextValue: CleanCutLevel | null = current === level ? null : level;
    result = nextValue;

    const nextRow: CleanEatingLog = {
      date,
      sugarCut: field === 'sugarCut' ? nextValue : existing?.sugarCut ?? null,
      oilCut: field === 'oilCut' ? nextValue : existing?.oilCut ?? null,
      note: existing?.note,
      updatedAt: Date.now(),
    };

    if (nextRow.sugarCut === null && nextRow.oilCut === null && !nextRow.note?.trim()) {
      if (existing) await db.cleanEatingLogs.delete(date);
    } else {
      await db.cleanEatingLogs.put(nextRow);
    }
  });
  return result;
}

/**
 * Atomic note update for a day's Clean Eating log (preserves both sugarCut and oilCut).
 */
export async function saveCleanCutNote(date: string, rawNote: string): Promise<void> {
  const note = rawNote.trim();
  await db.transaction('rw', db.cleanEatingLogs, async () => {
    const existing = await db.cleanEatingLogs.get(date);
    const nextRow: CleanEatingLog = {
      date,
      sugarCut: existing?.sugarCut ?? null,
      oilCut: existing?.oilCut ?? null,
      note: note || undefined,
      updatedAt: Date.now(),
    };
    if (nextRow.sugarCut === null && nextRow.oilCut === null && !nextRow.note) {
      if (existing) await db.cleanEatingLogs.delete(date);
    } else {
      await db.cleanEatingLogs.put(nextRow);
    }
  });
}

export const db = new DeenAndDisciplineDatabase();

let initPromise: Promise<void> | null = null;

/**
 * Idempotent database initialization that seeds default settings,
 * empty Qaza Bank (all 5 Fard prayers = 0), and initial Quran state.
 */
export async function initializeDatabase(): Promise<void> {
  if (!initPromise) {
    initPromise = seedDefaults().catch((error: unknown) => {
      initPromise = null;
      throw error;
    });
  }
  return initPromise;
}

export async function seedDefaults(): Promise<void> {
  await db.transaction('rw', [db.settings, db.qazaBank, db.quranState, db.khatamState], async () => {
    const existingSettings = await db.settings.get('default');
    if (!existingSettings) {
      await db.settings.put({
        ...DEFAULT_SETTINGS,
        customGymTags: [...DEFAULT_GYM_TAGS],
      });
    } else if (
      existingSettings.lat === 21.4225 &&
      existingSettings.lng === 39.8262
    ) {
      // One-time migration from the old Makkah placeholder to Thachanattukara, Kerala 678583
      await db.settings.update('default', {
        lat: DEFAULT_SETTINGS.lat,
        lng: DEFAULT_SETTINGS.lng,
        cityLabel: DEFAULT_SETTINGS.cityLabel,
        calcMethod: DEFAULT_SETTINGS.calcMethod,
        madhab: DEFAULT_SETTINGS.madhab,
      });
    }

    const existingQaza = await db.qazaBank.toArray();
    const existingPrayers = new Set(existingQaza.map((entry) => entry.prayer));
    const missingQaza: QazaBankEntry[] = FARD_PRAYERS.filter(
      (prayer) => !existingPrayers.has(prayer),
    ).map((prayer) => ({ prayer, count: 0 }));

    if (missingQaza.length > 0) {
      await db.qazaBank.bulkPut(missingQaza);
    }

    const existingQuranState = await db.quranState.get('default');
    if (!existingQuranState) {
      await db.quranState.put({
        ...DEFAULT_QURAN_STATE,
        completedJuz: [],
        bookmarks: [],
        khatmNumber: 1,
        startedAt: getLocalDateKey(),
      });
    } else if (
      existingQuranState.khatmNumber === undefined ||
      !existingQuranState.startedAt
    ) {
      await db.quranState.update('default', {
        khatmNumber: existingQuranState.khatmNumber ?? 1,
        startedAt: existingQuranState.startedAt ?? getLocalDateKey(),
      });
    }

    const existingKhatam = await db.khatamState.get('default');
    if (!existingKhatam) {
      await db.khatamState.put({
        ...DEFAULT_KHATAM_STATE,
        startedAt: existingQuranState?.startedAt ?? getLocalDateKey(),
        activeKhatamNumber: existingQuranState?.khatmNumber ?? 1,
        completedBySurah: {},
        completedKhatams: [],
      });
    }
  });
}

export async function updateSettings(
  patch: Partial<Omit<AppSettings, 'id'>>,
): Promise<void> {
  const current = await db.settings.get('default');
  if (!current) {
    await db.settings.put({
      ...DEFAULT_SETTINGS,
      ...patch,
      customGymTags: patch.customGymTags
        ? [...patch.customGymTags]
        : [...DEFAULT_GYM_TAGS],
      id: 'default',
    });
    return;
  }
  await db.settings.update('default', patch);
}
