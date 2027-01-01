export type SalahPosture =
  | 'qiyam_takbir'
  | 'ruku'
  | 'itidal'
  | 'sujud'
  | 'jalsa'
  | 'tashahhud'
  | 'salam';

export interface GuideDuaRef {
  label: string;
  hisnId: string;
}

export interface SalahStep {
  id: string;
  stepNumber: number;
  title: string;
  posture: SalahPosture;
  summary: string;
  tip: string;
  duas?: GuideDuaRef[];
}

/**
 * Every `hisnId` references a verified verbatim entry inside `public/data/hisn-duas.json`.
 */
export const SALAH_STEPS: SalahStep[] = [
  {
    id: 'niyyah',
    stepNumber: 1,
    title: 'Niyyah (Intention)',
    posture: 'qiyam_takbir',
    summary:
      'Face the Qibla standing calmly. Make a quiet intention in your heart for which prayer you are praying (e.g., 2 Fard of Fajr). No need to say it aloud.',
    tip: 'Pause for a second, soften your shoulders, and leave worldly thoughts behind.',
  },
  {
    id: 'takbir',
    stepNumber: 2,
    title: 'Takbir al-Ihram (Opening Takbir)',
    posture: 'qiyam_takbir',
    summary:
      'Raise both hands to earlobes or shoulder level with palms facing the Qibla and say “Allahu Akbar,” then fold your right hand over your left on your chest.',
    tip: 'This Takbir is a pillar (Fard) — your prayer officially begins here.',
    duas: [
      { label: 'Option 1 · Common', hisnId: '7-11-25' },
      { label: 'Option 2', hisnId: '7-11-24' },
      { label: 'Option 3', hisnId: '7-11-23' },
    ],
  },
  {
    id: 'qiyam',
    stepNumber: 3,
    title: 'Qiyam (Standing & Recitation)',
    posture: 'qiyam_takbir',
    summary:
      'Keep your eyes on the spot of Sujood. Say A‘udhu billah and Bismillah softly, recite Surah Al-Fatihah completely (a pillar of every rak‘ah), say “Ameen,” and recite any Surah or ayahs after it in the first two rak‘ahs.',
    tip: 'Recite slowly and clearly rather than rushing through Al-Fatihah.',
  },
  {
    id: 'ruku',
    stepNumber: 4,
    title: 'Ruku (Bowing)',
    posture: 'ruku',
    summary:
      'Say “Allahu Akbar” and bow until your back is flat and level, gripping your knees firmly with fingers spread slightly. Stay still until your joints settle (at least 3 times).',
    tip: 'Keep your head aligned with your back—neither drooping too low nor lifted high.',
    duas: [
      { label: 'Option 1 · Common', hisnId: '8-12-26' },
      { label: 'Option 2', hisnId: '8-12-27' },
      { label: 'Option 3', hisnId: '8-12-28' },
    ],
  },
  {
    id: 'qawmah',
    stepNumber: 5,
    title: 'Standing from Ruku (I‘tidal)',
    posture: 'itidal',
    summary:
      'Rise completely upright saying “Sami‘allahu liman hamidah” (Allah hears the one who praises Him). Once fully straight and calm, say “Rabbana wa lakal-hamd.”',
    tip: 'Wait a full moment standing straight before moving down to Sujood.',
  },
  {
    id: 'sujood',
    stepNumber: 6,
    title: 'Sujood (Prostration)',
    posture: 'sujud',
    summary:
      'Say “Allahu Akbar” and prostrate gently on seven bones: forehead & nose, both palms, both knees, and the toes of both feet pointing toward the Qibla. Keep elbows lifted off the floor.',
    tip: 'Sujood is the closest moment to Allah — make sincere personal dua after the adhkar.',
    duas: [
      { label: 'Option 1 · Common', hisnId: '8-13-31' },
      { label: 'Option 2', hisnId: '8-13-27' },
      { label: 'Option 3', hisnId: '8-13-34' },
    ],
  },
  {
    id: 'jalsah',
    stepNumber: 7,
    title: 'Sitting Between Two Sujoods',
    posture: 'jalsa',
    summary:
      'Say “Allahu Akbar,” sit calmly upright with hands resting on your thighs, pause until every bone settles, ask for forgiveness, and then go down for the second Sujood.',
    tip: 'Do not bounce quickly between prostrations—calm stillness (tuma’ninah) is essential.',
    duas: [
      { label: 'Option 1 · Common', hisnId: '8-14-35' },
      { label: 'Option 2', hisnId: '8-14-36' },
    ],
  },
  {
    id: 'tashahhud',
    stepNumber: 8,
    title: 'Tashahhud (Sitting in Witness)',
    posture: 'tashahhud',
    summary:
      'In the sitting after the 2nd rak‘ah (and the final rak‘ah), sit calmly with hands on thighs and recite At-Tahiyyat. Raise the right index finger gently during the testimony of faith.',
    tip: 'If it is the middle sitting of a 3 or 4 rak‘ah prayer, stand up right after Tashahhud.',
    duas: [{ label: 'Common Tashahhud', hisnId: '8-16-39' }],
  },
  {
    id: 'durood',
    stepNumber: 9,
    title: 'Durood-e-Ibraheem (Final Sitting)',
    posture: 'tashahhud',
    summary:
      'In the final sitting of your prayer, immediately after Tashahhud, send abundant peace and blessings upon Prophet Muhammad (ﷺ) and Prophet Ibrahim (AS).',
    tip: 'Praying Durood connects your Salah directly to Prophetic mercy.',
    duas: [{ label: 'Durood-e-Ibraheem', hisnId: '8-17-40' }],
  },
  {
    id: 'dua-before-salam',
    stepNumber: 10,
    title: 'Dua Before Salam',
    posture: 'tashahhud',
    summary:
      'Right after Durood and before ending prayer, seek Allah’s protection and ask for whatever good you need in this life and the next.',
    tip: 'This is one of the prime moments for accepted dua.',
    duas: [
      { label: 'Option 1 · Common', hisnId: '8-18-41' },
      { label: 'Option 2', hisnId: '8-18-42' },
      { label: 'Option 3', hisnId: '8-18-43' },
    ],
  },
  {
    id: 'salam',
    stepNumber: 11,
    title: 'Salam (Concluding Prayer)',
    posture: 'salam',
    summary:
      'Turn your head calmly to the right saying “Assalamu ‘alaykum wa rahmatullah,” then turn to the left repeating the same greeting of peace. Your prayer is complete!',
    tip: 'Remain seated for a minute afterward for Astaghfirullah (3×) and post-Salah dhikr.',
  },
];

export const SALAH_CAREFUL_SECTIONS = [
  {
    title: 'Common Mistakes to Avoid',
    items: [
      'Rushing through Ruku, Qawmah, Sujood, or sitting without pausing until joints settle (lack of tuma’ninah).',
      'Keeping the nose lifted off the ground during Sujood, or resting forearms flat on the floor like a dog.',
      'Looking around, checking the phone, or fidgeting with clothes repeatedly during prayer.',
      'Raising the gaze up toward the sky instead of looking softly toward the place of prostration.',
      'Skipping Surah Al-Fatihah or racing ahead of the Imam in congregation.',
    ],
  },
  {
    title: 'Pillars (Arkan / Fard) of Salah',
    items: [
      'Standing (if able) for obligatory prayers and saying the opening Takbir al-Ihram.',
      'Reciting Surah Al-Fatihah cleanly in every rak‘ah.',
      'Bowing (Ruku), rising upright, prostrating (Sujood) twice, and sitting between them—each with calm stillness.',
      'The final sitting, Tashahhud, Durood (according to majority), and concluding Salam.',
      'Performing all steps in proper order.',
    ],
  },
  {
    title: 'What Invalidates Salah',
    items: [
      'Breaking Wudu during prayer (e.g., passing gas).',
      'Deliberately speaking worldly words, laughing aloud, eating, or drinking.',
      'Turning the chest away completely from the Qibla without excuse.',
      'Excessive continuous unnecessary movements unrelated to prayer.',
      'Knowingly leaving out a Pillar (Fard) without correcting it.',
    ],
  },
];
