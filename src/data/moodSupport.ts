import type { DuaItem } from '../utils/offlineData';

export interface MoodAyahRef {
  surah: number;
  ayah: number;
}

export type MoodDuaSource =
  | { kind: 'hisn'; duaId: string }
  | { kind: 'verified'; dua: DuaItem };

export interface MoodSupportEntry {
  id: string;
  label: string;
  ayahs: MoodAyahRef[];
  duas: MoodDuaSource[];
  groundingStep: string;
}

/**
 * Verified from sunnah.com (Jami` at-Tirmidhi 2140 / 3522 — Hasan/Sahih).
 */
const YA_MUQALLIB_AL_QULUB: DuaItem = {
  id: 'verified-tirmidhi-2140',
  title: 'For Firmness of the Heart',
  arabic: 'يَا مُقَلِّبَ الْقُلُوبِ ثَبِّتْ قَلْبِي عَلَى دِينِكَ',
  transliteration: "Yā Muqallibal-qulūb, thabbit qalbī 'alā dīnik.",
  translation: 'O Turner of the hearts, keep my heart firm upon Your religion.',
  reference: 'Jami‘ at-Tirmidhi 2140, 3522',
  benefits: 'A frequent supplication of the Prophet (ﷺ) when asking for steadfastness of faith.',
  targetCount: 1,
};

/**
 * Every Quran ayah reference resolves verbatim from `public/data/quran-full.json`,
 * and every `hisn` dua ID resolves verbatim from `public/data/hisn-duas.json`.
 */
export const MOOD_SUPPORT_LIST: MoodSupportEntry[] = [
  {
    id: 'guilty',
    label: 'Guilty / Sinned',
    ayahs: [
      { surah: 39, ayah: 53 },
      { surah: 4, ayah: 110 },
      { surah: 3, ayah: 135 },
    ],
    duas: [
      { kind: 'hisn', duaId: '13-65-75' }, // Sayyidul Istighfar
      { kind: 'hisn', duaId: '13-65-42' }, // Greatly wronged myself
      { kind: 'hisn', duaId: '13-65-132' }, // Astaghfirullah wa atubu ilayh
    ],
    groundingStep:
      'Make fresh wudu, pray 2 rak’ahs of Salat al-Tawbah, ask sincerely for forgiveness, and leave the past behind.',
  },
  {
    id: 'regretful',
    label: 'Regretful / Ashamed',
    ayahs: [
      { surah: 21, ayah: 87 },
      { surah: 25, ayah: 70 },
      { surah: 66, ayah: 8 },
    ],
    duas: [
      { kind: 'hisn', duaId: '18-103-69' }, // Dua of Yunus AS
      { kind: 'hisn', duaId: '13-50-137' }, // Rabbana zalamna anfusana
      { kind: 'hisn', duaId: '13-65-34' }, // Forgive all sins great and small
    ],
    groundingStep:
      'Turn shame into humility: make one sincere dua, take one small positive step right now, and trust Allah’s mercy.',
  },
  {
    id: 'tempted',
    label: 'Tempted / Struggling',
    ayahs: [
      { surah: 29, ayah: 69 },
      { surah: 12, ayah: 23 },
      { surah: 2, ayah: 45 },
    ],
    duas: [
      { kind: 'verified', dua: YA_MUQALLIB_AL_QULUB },
      { kind: 'hisn', duaId: '14-76-167' }, // Whisperings of Shayateen (23:97-98)
      { kind: 'hisn', duaId: '14-76-168' }, // A'udhu billahi minash-shaytan
    ],
    groundingStep:
      'Step out of the room or lock your phone for 10 minutes, say A’udhu billah, and drink a glass of water.',
  },
  {
    id: 'low_iman',
    label: 'Distant / Low Iman',
    ayahs: [
      { surah: 57, ayah: 16 },
      { surah: 8, ayah: 24 },
      { surah: 50, ayah: 16 },
    ],
    duas: [
      { kind: 'verified', dua: YA_MUQALLIB_AL_QULUB },
      { kind: 'hisn', duaId: '21-57-116' }, // Rabbana la tuzigh qulubana (3:8)
      { kind: 'hisn', duaId: '21-57-84' }, // Radeetu billahi rabba
    ],
    groundingStep:
      'Start tiny: read just 3 ayahs with translation today or sit quietly for 2 minutes making dhikr without pressure.',
  },
  {
    id: 'anxious',
    label: 'Anxious / Stressed',
    ayahs: [
      { surah: 13, ayah: 28 },
      { surah: 65, ayah: 3 },
      { surah: 9, ayah: 40 },
    ],
    duas: [
      { kind: 'hisn', duaId: '18-100-199' }, // Hasbunallahu wa ni'mal wakeel (3:173)
      { kind: 'hisn', duaId: '18-102-201' }, // Worry and sadness (Bukhari 6369)
      { kind: 'hisn', duaId: '18-103-259' }, // Ya Hayyu Ya Qayyum
    ],
    groundingStep:
      'Unclench your jaw, take 4 slow breaths, and whisper “Hasbunallahu wa ni’mal wakeel” until your shoulders drop.',
  },
  {
    id: 'sad',
    label: 'Sad / Broken',
    ayahs: [
      { surah: 94, ayah: 5 },
      { surah: 94, ayah: 6 },
      { surah: 93, ayah: 5 },
    ],
    duas: [
      { kind: 'hisn', duaId: '18-101-200' }, // Only complain of my grief to Allah (12:86)
      { kind: 'hisn', duaId: '18-103-69' }, // Dua of Yunus AS
      { kind: 'hisn', duaId: '18-103-203' }, // Hope for Your mercy
    ],
    groundingStep:
      'Let yourself talk honestly to Allah in Sujood — He hears what you cannot put into words for anyone else.',
  },
  {
    id: 'overwhelmed',
    label: 'Overwhelmed',
    ayahs: [
      { surah: 2, ayah: 286 },
      { surah: 94, ayah: 5 },
      { surah: 94, ayah: 6 },
    ],
    duas: [
      { kind: 'hisn', duaId: '18-103-259' }, // Ya Hayyu Ya Qayyum
      { kind: 'hisn', duaId: '18-102-201' }, // Worry & laziness
      { kind: 'hisn', duaId: '18-103-204' }, // La ilaha illallahul-azeemul-haleem
    ],
    groundingStep:
      'Pause everything, write down just the next single manageable task, and entrust the rest of the day to Allah.',
  },
  {
    id: 'angry',
    label: 'Angry',
    ayahs: [
      { surah: 3, ayah: 134 },
      { surah: 42, ayah: 43 },
      { surah: 41, ayah: 34 },
    ],
    duas: [
      { kind: 'hisn', duaId: '18-111-168' }, // Controlling anger (Abu Dawud 4781)
      { kind: 'hisn', duaId: '13-65-33' }, // Protection in Your pleasure from Your anger
    ],
    groundingStep:
      'Follow the Sunnah immediately: stay silent, change your posture (sit or lie down), and wash your face with cool water.',
  },
  {
    id: 'lonely',
    label: 'Lonely',
    ayahs: [
      { surah: 93, ayah: 3 },
      { surah: 50, ayah: 16 },
      { surah: 9, ayah: 40 },
    ],
    duas: [
      { kind: 'hisn', duaId: '18-103-203' }, // Do not leave me to myself
      { kind: 'hisn', duaId: '18-101-200' }, // Yusuf 12:86
    ],
    groundingStep:
      'Remember Allah is closer to you than your jugular vein — send a quick Salaam message to one trusted friend or family member.',
  },
  {
    id: 'grateful',
    label: 'Grateful',
    ayahs: [
      { surah: 14, ayah: 7 },
      { surah: 16, ayah: 18 },
      { surah: 55, ayah: 13 },
    ],
    duas: [
      { kind: 'hisn', duaId: '12-72-157' }, // Al-Ahqaf 46:15
      { kind: 'hisn', duaId: '12-72-158' }, // An-Naml 27:19
      { kind: 'hisn', duaId: '12-71-156' }, // Abundant praise
    ],
    groundingStep:
      'Name 3 specific blessings out loud right now, say “Alhamdulillah,” and share one small act of kindness today.',
  },
  {
    id: 'hopeful',
    label: 'Hopeful',
    ayahs: [
      { surah: 39, ayah: 53 },
      { surah: 12, ayah: 87 },
      { surah: 40, ayah: 60 },
    ],
    duas: [
      { kind: 'hisn', duaId: '18-108-79' }, // HasbiAllahu (9:129)
      { kind: 'hisn', duaId: '18-103-203' }, // Hope for Your mercy
      { kind: 'hisn', duaId: '18-158-266' }, // House in Paradise (66:11)
    ],
    groundingStep:
      'Channel your hope into action — make a clear dua for what you seek and take one consistent step toward it today.',
  },
];
