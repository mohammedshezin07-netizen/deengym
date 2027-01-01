export interface CalcMethodOption {
  id: string;
  label: string;
  region: string;
}

/**
 * Identifiers match method factories exported by `adhan` CalculationMethod.
 */
export const CALC_METHOD_OPTIONS: CalcMethodOption[] = [
  { id: 'MuslimWorldLeague', label: 'Muslim World League (MWL)', region: 'Global default' },
  { id: 'Karachi', label: 'University of Islamic Sciences, Karachi', region: 'South Asia' },
  { id: 'UmmAlQura', label: 'Umm al-Qura University, Makkah', region: 'Arabian Peninsula' },
  { id: 'NorthAmerica', label: 'ISNA (North America)', region: 'US & Canada' },
  { id: 'Egyptian', label: 'Egyptian General Authority of Survey', region: 'Egypt & Africa' },
  { id: 'Dubai', label: 'Dubai', region: 'UAE' },
  { id: 'Kuwait', label: 'Kuwait', region: 'Kuwait' },
  { id: 'Qatar', label: 'Qatar', region: 'Qatar' },
  { id: 'Singapore', label: 'MUIS (Singapore)', region: 'Southeast Asia' },
  { id: 'Turkey', label: 'Diyanet (Turkey)', region: 'Turkey & Europe' },
  { id: 'Tehran', label: 'Institute of Geophysics, Tehran', region: 'Iran' },
  { id: 'MoonsightingCommittee', label: 'Moonsighting Committee Worldwide', region: 'Global' },
];

export const DEFAULT_GYM_TAGS: string[] = [
  'Cardio',
  'Aerobics',
  'Core',
  'Abs',
  'Chest + Wings + Biceps',
  'Shoulders + Triceps + Legs',
];

export const FARD_PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type FardPrayer = (typeof FARD_PRAYERS)[number];

export const FARD_PRAYER_LABELS: Record<FardPrayer, string> = {
  fajr: 'Fajr',
  dhuhr: 'Dhuhr',
  asr: 'Asr',
  maghrib: 'Maghrib',
  isha: 'Isha',
};
