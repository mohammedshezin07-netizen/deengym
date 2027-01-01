import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import {
  db,
  seedDefaults,
  updateSettings,
  type AppSettings,
  type BodyMeasurement,
  type CleanEatingLog,
  type DietComplianceEntry,
  type FastingSession,
  type FutureSelfNote,
  type GymLog,
  type Habit,
  type HabitLog,
  type JumuahLog,
  type KhatamState,
  type KhatmHistoryEntry,
  type RamadanLog,
  type NamazLog,
  type NonScaleWin,
  type PersonalDua,
  type PersonalRecord,
  type ProgressPhoto,
  type QazaBankEntry,
  type QuranState,
  type QuranStoryLogEntry,
  type SpiritualLog,
  type StoryProgressEntry,
  type WeightLog,
} from './database';
import { getLocalDateKey } from '../utils/dates';

export interface SerializedProgressPhoto {
  id?: number;
  date: string;
  angle: 'front' | 'side';
  imageBlob: string; // base64 data URL
  note: string;
}

export interface BackupTables {
  settings: AppSettings[];
  namazLogs: NamazLog[];
  qazaBank: QazaBankEntry[];
  gymLogs: GymLog[];
  habits: Habit[];
  habitLogs: HabitLog[];
  quranState: QuranState[];
  khatmHistory: KhatmHistoryEntry[];
  spiritualLogs: SpiritualLog[];
  personalDuas: PersonalDua[];
  storyProgress: StoryProgressEntry[];
  quranStoryLogs: QuranStoryLogEntry[];
  weightLogs: WeightLog[];
  bodyMeasurements: BodyMeasurement[];
  progressPhotos: SerializedProgressPhoto[];
  dietCompliance: DietComplianceEntry[];
  fastingSessions: FastingSession[];
  personalRecords: PersonalRecord[];
  nonScaleWins: NonScaleWin[];
  futureSelfNotes: FutureSelfNote[];
  jumuahLogs: JumuahLog[];
  khatamState: KhatamState[];
  ramadanLogs: RamadanLog[];
  cleanEatingLogs: CleanEatingLog[];
}

export const CURRENT_BACKUP_SCHEMA_VERSION = 9;

export interface BackupPayload {
  app: 'Deen & Discipline';
  schemaVersion: number;
  exportedAt: string;
  photosExcluded?: boolean;
  tables: BackupTables;
}

const TABLE_KEYS: (keyof BackupTables)[] = [
  'settings',
  'namazLogs',
  'qazaBank',
  'gymLogs',
  'habits',
  'habitLogs',
  'quranState',
  'khatmHistory',
  'spiritualLogs',
  'personalDuas',
  'storyProgress',
  'quranStoryLogs',
  'weightLogs',
  'bodyMeasurements',
  'progressPhotos',
  'dietCompliance',
  'fastingSessions',
  'personalRecords',
  'nonScaleWins',
  'futureSelfNotes',
  'jumuahLogs',
  'khatamState',
  'ramadanLogs',
  'cleanEatingLogs',
];

export interface TableCounts {
  settings: number;
  namazLogs: number;
  qazaBank: number;
  gymLogs: number;
  habits: number;
  habitLogs: number;
  quranState: number;
  khatmHistory: number;
  spiritualLogs: number;
  personalDuas: number;
  storyProgress: number;
  quranStoryLogs: number;
  weightLogs: number;
  bodyMeasurements: number;
  progressPhotos: number;
  dietCompliance: number;
  fastingSessions: number;
  personalRecords: number;
  nonScaleWins: number;
  futureSelfNotes: number;
  jumuahLogs: number;
  khatamState: number;
  ramadanLogs: number;
  cleanEatingLogs: number;
  total: number;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error ?? new Error('Failed to encode photo.'));
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBlob(dataUrl: string): Blob | string {
  if (!dataUrl.startsWith('data:')) return dataUrl;
  try {
    const [meta, b64] = dataUrl.split(',');
    const mimeMatch = /data:([^;]+)/.exec(meta);
    const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const binary = atob(b64 ?? '');
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return dataUrl;
  }
}

export async function getTableCounts(): Promise<TableCounts> {
  const [
    settings,
    namazLogs,
    qazaBank,
    gymLogs,
    habits,
    habitLogs,
    quranState,
    khatmHistory,
    spiritualLogs,
    personalDuas,
    storyProgress,
    quranStoryLogs,
    weightLogs,
    bodyMeasurements,
    progressPhotos,
    dietCompliance,
    fastingSessions,
    personalRecords,
    nonScaleWins,
    futureSelfNotes,
    jumuahLogs,
    khatamState,
    ramadanLogs,
    cleanEatingLogs,
  ] = await Promise.all([
    db.settings.count(),
    db.namazLogs.count(),
    db.qazaBank.count(),
    db.gymLogs.count(),
    db.habits.count(),
    db.habitLogs.count(),
    db.quranState.count(),
    db.khatmHistory.count(),
    db.spiritualLogs.count(),
    db.personalDuas.count(),
    db.storyProgress.count(),
    db.quranStoryLogs.count(),
    db.weightLogs.count(),
    db.bodyMeasurements.count(),
    db.progressPhotos.count(),
    db.dietCompliance.count(),
    db.fastingSessions.count(),
    db.personalRecords.count(),
    db.nonScaleWins.count(),
    db.futureSelfNotes.count(),
    db.jumuahLogs.count(),
    db.khatamState.count(),
    db.ramadanLogs.count(),
    db.cleanEatingLogs.count(),
  ]);

  const total =
    settings +
    namazLogs +
    qazaBank +
    gymLogs +
    habits +
    habitLogs +
    quranState +
    khatmHistory +
    spiritualLogs +
    personalDuas +
    storyProgress +
    quranStoryLogs +
    weightLogs +
    bodyMeasurements +
    progressPhotos +
    dietCompliance +
    fastingSessions +
    personalRecords +
    nonScaleWins +
    futureSelfNotes +
    jumuahLogs +
    khatamState +
    ramadanLogs +
    cleanEatingLogs;

  return {
    settings,
    namazLogs,
    qazaBank,
    gymLogs,
    habits,
    habitLogs,
    quranState,
    khatmHistory,
    spiritualLogs,
    personalDuas,
    storyProgress,
    quranStoryLogs,
    weightLogs,
    bodyMeasurements,
    progressPhotos,
    dietCompliance,
    fastingSessions,
    personalRecords,
    nonScaleWins,
    futureSelfNotes,
    jumuahLogs,
    khatamState,
    ramadanLogs,
    cleanEatingLogs,
    total,
  };
}

export async function exportAllData(options?: {
  excludePhotos?: boolean;
}): Promise<BackupPayload> {
  const excludePhotos = Boolean(options?.excludePhotos);
  const [
    settings,
    namazLogs,
    qazaBank,
    gymLogs,
    habits,
    habitLogs,
    quranState,
    khatmHistory,
    spiritualLogs,
    personalDuas,
    storyProgress,
    quranStoryLogs,
    weightLogs,
    bodyMeasurements,
    rawPhotos,
    dietCompliance,
    fastingSessions,
    personalRecords,
    nonScaleWins,
    futureSelfNotes,
    jumuahLogs,
    khatamState,
    ramadanLogs,
    cleanEatingLogs,
  ] = await Promise.all([
    db.settings.toArray(),
    db.namazLogs.toArray(),
    db.qazaBank.toArray(),
    db.gymLogs.toArray(),
    db.habits.toArray(),
    db.habitLogs.toArray(),
    db.quranState.toArray(),
    db.khatmHistory.toArray(),
    db.spiritualLogs.toArray(),
    db.personalDuas.toArray(),
    db.storyProgress.toArray(),
    db.quranStoryLogs.toArray(),
    db.weightLogs.toArray(),
    db.bodyMeasurements.toArray(),
    excludePhotos ? Promise.resolve([] as ProgressPhoto[]) : db.progressPhotos.toArray(),
    db.dietCompliance.toArray(),
    db.fastingSessions.toArray(),
    db.personalRecords.toArray(),
    db.nonScaleWins.toArray(),
    db.futureSelfNotes.toArray(),
    db.jumuahLogs.toArray(),
    db.khatamState.toArray(),
    db.ramadanLogs.toArray(),
    db.cleanEatingLogs.toArray(),
  ]);

  const progressPhotos: SerializedProgressPhoto[] = [];
  for (const photo of rawPhotos) {
    const encoded =
      photo.imageBlob instanceof Blob
        ? await blobToDataUrl(photo.imageBlob)
        : String(photo.imageBlob);
    progressPhotos.push({
      id: photo.id,
      date: photo.date,
      angle: photo.angle,
      imageBlob: encoded,
      note: photo.note,
    });
  }

  return {
    app: 'Deen & Discipline',
    schemaVersion: CURRENT_BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    photosExcluded: excludePhotos,
    tables: {
      settings,
      namazLogs,
      qazaBank,
      gymLogs,
      habits,
      habitLogs,
      quranState,
      khatmHistory,
      spiritualLogs,
      personalDuas,
      storyProgress,
      quranStoryLogs,
      weightLogs,
      bodyMeasurements,
      progressPhotos,
      dietCompliance,
      fastingSessions,
      personalRecords,
      nonScaleWins,
      futureSelfNotes,
      jumuahLogs,
      khatamState,
      ramadanLogs,
      cleanEatingLogs,
    },
  };
}

export async function downloadBackupJson(options?: {
  excludePhotos?: boolean;
}): Promise<{ filename: string; recordCount: number }> {
  const payload = await exportAllData(options);
  const recordCount = TABLE_KEYS.reduce(
    (sum, key) => sum + payload.tables[key].length,
    0,
  );
  const suffix = options?.excludePhotos ? '-no-photos' : '';
  const filename = `deen-discipline-backup-${getLocalDateKey()}${suffix}.json`;
  const jsonText = JSON.stringify(payload, null, 2);

  const blob = new Blob([jsonText], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);

  await updateSettings({ lastBackupAt: new Date().toISOString() });
  return { filename, recordCount };
}

/**
 * 1-tap native Android Share sheet backup export using Capacitor Filesystem + Share.
 * Falls back cleanly to standard file download on desktop/web.
 */
export async function shareBackupJson(options?: {
  excludePhotos?: boolean;
}): Promise<{ filename: string; recordCount: number; sharedNatively: boolean }> {
  if (!Capacitor.isNativePlatform()) {
    const res = await downloadBackupJson(options);
    return { ...res, sharedNatively: false };
  }
  const payload = await exportAllData(options);
  const recordCount = TABLE_KEYS.reduce(
    (sum, key) => sum + payload.tables[key].length,
    0,
  );
  const suffix = options?.excludePhotos ? '-no-photos' : '';
  const filename = `deen-discipline-backup-${getLocalDateKey()}${suffix}.json`;
  const jsonText = JSON.stringify(payload, null, 2);

  const written = await Filesystem.writeFile({
    path: filename,
    data: jsonText,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  });

  await Share.share({
    title: 'Deen & Discipline Backup',
    text: `Offline backup (${recordCount} records)`,
    url: written.uri,
    dialogTitle: 'Share backup file',
  });

  await updateSettings({ lastBackupAt: new Date().toISOString() });
  return { filename, recordCount, sharedNatively: true };
}

export interface ParsedBackupSummary {
  payload: BackupPayload;
  recordCount: number;
  exportedAt: string;
}

export function parseAndValidateBackup(rawJson: string): ParsedBackupSummary {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Selected file is not valid JSON.');
  }

  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('Backup file must be a JSON object.');
  }

  const candidate = parsed as {
    schemaVersion?: unknown;
    tables?: unknown;
    exportedAt?: unknown;
    photosExcluded?: unknown;
  };

  if (candidate.schemaVersion !== undefined) {
    const version = Number(candidate.schemaVersion);
    if (!Number.isInteger(version) || version < 1) {
      throw new Error('Invalid backup schema version.');
    }
    if (version > CURRENT_BACKUP_SCHEMA_VERSION) {
      throw new Error(
        `Backup schema v${version} is newer than this app supports (v${CURRENT_BACKUP_SCHEMA_VERSION}). Update the app before importing.`,
      );
    }
  }

  if (
    typeof candidate.tables !== 'object' ||
    candidate.tables === null ||
    Array.isArray(candidate.tables)
  ) {
    throw new Error('Backup file is missing the "tables" object.');
  }

  const tablesRecord = candidate.tables as Record<string, unknown>;
  const normalizedTables: Record<keyof BackupTables, unknown[]> = {
    settings: [],
    namazLogs: [],
    qazaBank: [],
    gymLogs: [],
    habits: [],
    habitLogs: [],
    quranState: [],
    khatmHistory: [],
    spiritualLogs: [],
    personalDuas: [],
    storyProgress: [],
    quranStoryLogs: [],
    weightLogs: [],
    bodyMeasurements: [],
    progressPhotos: [],
    dietCompliance: [],
    fastingSessions: [],
    personalRecords: [],
    nonScaleWins: [],
    futureSelfNotes: [],
    jumuahLogs: [],
    khatamState: [],
    ramadanLogs: [],
    cleanEatingLogs: [],
  };

  let recordCount = 0;
  for (const key of TABLE_KEYS) {
    const value = tablesRecord[key];
    if (value === undefined) {
      normalizedTables[key] = [];
      continue;
    }
    if (!Array.isArray(value)) {
      throw new Error(`Invalid backup format: table "${key}" must be an array.`);
    }
    normalizedTables[key] = value;
    recordCount += value.length;
  }

  if (recordCount === 0) {
    throw new Error('Backup file contains no records to restore.');
  }

  return {
    payload: {
      app: 'Deen & Discipline',
      schemaVersion:
        typeof candidate.schemaVersion === 'number'
          ? candidate.schemaVersion
          : 1,
      exportedAt:
        typeof candidate.exportedAt === 'string' ? candidate.exportedAt : '',
      photosExcluded: Boolean(candidate.photosExcluded),
      tables: normalizedTables as unknown as BackupTables,
    },
    recordCount,
    exportedAt:
      typeof candidate.exportedAt === 'string' ? candidate.exportedAt : '',
  };
}

export async function restoreBackupPayload(
  payload: BackupPayload,
): Promise<number> {
  const { tables, photosExcluded } = payload;

  const decodedPhotos: ProgressPhoto[] = tables.progressPhotos.map((p) => ({
    id: p.id,
    date: p.date,
    angle: p.angle,
    imageBlob: typeof p.imageBlob === 'string' ? dataUrlToBlob(p.imageBlob) : p.imageBlob,
    note: p.note,
  }));

  // Normalize settings with safe defaults when restoring older backups
  const normalizedSettings: AppSettings[] = tables.settings.map((s) => {
    const legacyConfirmed = Array.isArray(s.confirmedMoonMonths)
      ? [...s.confirmedMoonMonths]
      : [];
    const nextPromptState: AppSettings['moonPromptState'] =
      s.moonPromptState && typeof s.moonPromptState === 'object'
        ? { ...s.moonPromptState }
        : {};
    for (const key of legacyConfirmed) {
      if (!nextPromptState[key]) {
        nextPromptState[key] = { declines: 0, confirmed: true };
      }
    }
    return {
      ...s,
      hijriRegionPreset:
        s.hijriRegionPreset === 'umm-al-qura' ? 'umm-al-qura' : 'local-india',
      hijriMonthOverrides:
        s.hijriMonthOverrides && typeof s.hijriMonthOverrides === 'object'
          ? { ...s.hijriMonthOverrides }
          : {},
      confirmedMoonMonths: legacyConfirmed,
      moonPromptState: nextPromptState,
      namazMode:
        s.namazMode === 'simple' || s.namazMode === 'detailed' || s.namazMode === 'focus'
          ? s.namazMode
          : 'detailed',
    };
  });

  await db.transaction(
    'rw',
    [
      db.settings,
      db.namazLogs,
      db.qazaBank,
      db.gymLogs,
      db.habits,
      db.habitLogs,
      db.quranState,
      db.khatmHistory,
      db.spiritualLogs,
      db.personalDuas,
      db.storyProgress,
      db.quranStoryLogs,
      db.weightLogs,
      db.bodyMeasurements,
      db.progressPhotos,
      db.dietCompliance,
      db.fastingSessions,
      db.personalRecords,
      db.nonScaleWins,
      db.futureSelfNotes,
      db.jumuahLogs,
      db.khatamState,
      db.ramadanLogs,
      db.cleanEatingLogs,
    ],
    async () => {
      await Promise.all([
        db.settings.clear(),
        db.namazLogs.clear(),
        db.qazaBank.clear(),
        db.gymLogs.clear(),
        db.habits.clear(),
        db.habitLogs.clear(),
        db.quranState.clear(),
        db.khatmHistory.clear(),
        db.spiritualLogs.clear(),
        db.personalDuas.clear(),
        db.storyProgress.clear(),
        db.quranStoryLogs.clear(),
        db.weightLogs.clear(),
        db.bodyMeasurements.clear(),
        photosExcluded ? Promise.resolve() : db.progressPhotos.clear(),
        db.dietCompliance.clear(),
        db.fastingSessions.clear(),
        db.personalRecords.clear(),
        db.nonScaleWins.clear(),
        db.futureSelfNotes.clear(),
        db.jumuahLogs.clear(),
        db.khatamState.clear(),
        db.ramadanLogs.clear(),
        db.cleanEatingLogs.clear(),
      ]);

      await Promise.all([
        normalizedSettings.length > 0 ? db.settings.bulkPut(normalizedSettings) : Promise.resolve(),
        tables.namazLogs.length > 0 ? db.namazLogs.bulkPut(tables.namazLogs) : Promise.resolve(),
        tables.qazaBank.length > 0 ? db.qazaBank.bulkPut(tables.qazaBank) : Promise.resolve(),
        tables.gymLogs.length > 0 ? db.gymLogs.bulkPut(tables.gymLogs) : Promise.resolve(),
        tables.habits.length > 0 ? db.habits.bulkPut(tables.habits) : Promise.resolve(),
        tables.habitLogs.length > 0 ? db.habitLogs.bulkPut(tables.habitLogs) : Promise.resolve(),
        tables.quranState.length > 0 ? db.quranState.bulkPut(tables.quranState) : Promise.resolve(),
        tables.khatmHistory.length > 0 ? db.khatmHistory.bulkPut(tables.khatmHistory) : Promise.resolve(),
        tables.spiritualLogs.length > 0 ? db.spiritualLogs.bulkPut(tables.spiritualLogs) : Promise.resolve(),
        tables.personalDuas.length > 0 ? db.personalDuas.bulkPut(tables.personalDuas) : Promise.resolve(),
        tables.storyProgress.length > 0 ? db.storyProgress.bulkPut(tables.storyProgress) : Promise.resolve(),
        tables.quranStoryLogs.length > 0 ? db.quranStoryLogs.bulkPut(tables.quranStoryLogs) : Promise.resolve(),
        tables.weightLogs.length > 0 ? db.weightLogs.bulkPut(tables.weightLogs) : Promise.resolve(),
        tables.bodyMeasurements.length > 0 ? db.bodyMeasurements.bulkPut(tables.bodyMeasurements) : Promise.resolve(),
        !photosExcluded && decodedPhotos.length > 0 ? db.progressPhotos.bulkPut(decodedPhotos) : Promise.resolve(),
        tables.dietCompliance.length > 0 ? db.dietCompliance.bulkPut(tables.dietCompliance) : Promise.resolve(),
        tables.fastingSessions.length > 0 ? db.fastingSessions.bulkPut(tables.fastingSessions) : Promise.resolve(),
        tables.personalRecords.length > 0 ? db.personalRecords.bulkPut(tables.personalRecords) : Promise.resolve(),
        tables.nonScaleWins.length > 0 ? db.nonScaleWins.bulkPut(tables.nonScaleWins) : Promise.resolve(),
        tables.futureSelfNotes.length > 0 ? db.futureSelfNotes.bulkPut(tables.futureSelfNotes) : Promise.resolve(),
        tables.jumuahLogs.length > 0 ? db.jumuahLogs.bulkPut(tables.jumuahLogs) : Promise.resolve(),
        tables.khatamState.length > 0 ? db.khatamState.bulkPut(tables.khatamState) : Promise.resolve(),
        tables.ramadanLogs.length > 0 ? db.ramadanLogs.bulkPut(tables.ramadanLogs) : Promise.resolve(),
        tables.cleanEatingLogs.length > 0 ? db.cleanEatingLogs.bulkPut(tables.cleanEatingLogs) : Promise.resolve(),
      ]);
    },
  );

  await seedDefaults();

  return TABLE_KEYS.reduce((sum, key) => sum + tables[key].length, 0);
}
