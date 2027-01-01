import type { StoryScene } from '../components/StoryIllustration';

export interface QuranStoryChapter {
  id: string;
  title: string;
  subtitle: string;
  scene: StoryScene;
  paragraphs: string[];
  ayahReference?: { ref: string; meaning: string };
}

export const QURAN_STORY_CHAPTERS: QuranStoryChapter[] = [
  {
    id: 'first-light',
    title: 'How the First Words Arrived',
    subtitle: 'Ramadan · Cave Hira (610 CE)',
    scene: 'lantern_cave',
    paragraphs: [
      'The Quran did not arrive as a printed book dropped from the sky all at once. It began softly in a quiet cave overlooking Makkah, when Angel Jibril (AS) brought the very first words to Prophet Muhammad (ﷺ) during Ramadan.',
      'Instead of arriving in a single night, Allah sent the Quran gradually over 23 years—sometimes a few gentle verses to comfort a worried heart, sometimes a clear rule to protect justice, and sometimes an uplifting story when believers felt tired.',
    ],
    ayahReference: {
      ref: 'Surah Al-Isra 17:106',
      meaning: 'Allah revealed the Quran in stages so it could be recited with calm steadiness.',
    },
  },
  {
    id: 'memorized-written',
    title: 'Guarded in Hearts & Ink',
    subtitle: 'The Prophetic Era',
    scene: 'open_book',
    paragraphs: [
      'Whenever new ayahs came down, Prophet Muhammad (ﷺ) immediately recited them aloud and taught them to companions. Men, women, and even young children memorized them carefully—reciting them in daily prayers so every sound stayed crystal clear.',
      'At the same time, trusted scribes such as Zayd ibn Thabit (RA) wrote the verses down carefully on parchment, flat stones, leather, and palm branches. Every Ramadan, Angel Jibril (AS) reviewed the entire Quran with the Prophet (ﷺ)—and twice in his final year.',
    ],
  },
  {
    id: 'compiled',
    title: 'Gathered into One Book (Mushaf)',
    subtitle: 'Abu Bakr (RA) & Uthman (RA)',
    scene: 'makkah_hills',
    paragraphs: [
      'After many memorizers passed away in the Battle of Yamamah, Umar (RA) advised Caliph Abu Bakr (RA) to gather every written verse and cross-check it carefully against living memorizers. Zayd ibn Thabit led this careful effort, producing the first single compiled manuscript.',
      'Years later, as Islam spread across distant lands with different accents, Caliph Uthman (RA) formed a committee to copy that exact master manuscript into standardized Mushafs and send them to major cities—protecting the Quran’s unity across the globe.',
    ],
  },
  {
    id: 'preserved',
    title: 'An Unbroken Promise',
    subtitle: '1,400+ Years of Preservation',
    scene: 'moon_stars',
    paragraphs: [
      'Every single day right now, millions of Muslims around the world—from Kerala to London to Cairo—recite the exact same Arabic letters inside every single prayer. Even if every book disappeared, millions of Huffaz carry the entire Quran word-for-word in their hearts.',
    ],
    ayahReference: {
      ref: 'Surah Al-Hijr 15:9',
      meaning: 'Allah Himself promised to send down the Reminder and guard it faithfully.',
    },
  },
  {
    id: 'core-message',
    title: 'What the Quran Actually Talks About',
    subtitle: 'Core Themes for Everyday Life',
    scene: 'olive_tree',
    paragraphs: [
      '• Tawhid & Relationship with Allah: Knowing your Creator loves mercy, hears every silent whisper, and deserves worship alone.',
      '• Purpose & Hope: You were never created by accident—life is a meaningful journey with ease promised after hardship.',
      '• Stories That Mirror Us: Past prophets felt fear, grief, joy, and regret just like us, showing us how to rise and trust Allah.',
      '• Daily Guidance: Honesty in business, gentleness with parents, helping neighbors, controlling anger, and keeping prayer alive.',
    ],
    ayahReference: {
      ref: 'Surah Al-Baqarah 2:2',
      meaning: 'A Book without doubt—a warm, reliable guide for everyone who seeks God-consciousness.',
    },
  },
];
