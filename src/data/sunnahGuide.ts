import type { FardPrayer } from '../constants/prayer';

export interface SunnahGuideEntry {
  prayer: FardPrayer;
  title: string;
  classification: string;
  rakahBreakdown: string[];
  howToPray: string;
  importance: string;
  hadithReferences: string[];
}

export const SUNNAH_GUIDE: Record<FardPrayer, SunnahGuideEntry> = {
  fajr: {
    prayer: 'fajr',
    title: 'Fajr Sunnah',
    classification: "Sunnah Mu'akkadah (Emphasized)",
    rakahBreakdown: ['2 rak‘ahs BEFORE Fard'],
    howToPray:
      'Pray 2 light rak‘ahs after the Fajr adhan and before the 2 Fard rak‘ahs. The Prophet (ﷺ) kept them brief and frequently recited Surah Al-Kafirun (109) in the first rak‘ah and Surah Al-Ikhlas (112) in the second.',
    importance:
      'The most emphasized of all Sunnah prayers. Even while traveling, the Prophet (ﷺ) never abandoned the 2 Sunnah rak‘ahs of Fajr.',
    hadithReferences: [
      '“The two rak‘ahs of Fajr are better than this world and all that is in it.” — Sahih Muslim 725',
      'Part of the 12 daily Rawatib rak‘ahs that build a house in Jannah. — Sahih Muslim 728',
    ],
  },
  dhuhr: {
    prayer: 'dhuhr',
    title: 'Dhuhr Sunnah',
    classification: "Sunnah Mu'akkadah (Emphasized)",
    rakahBreakdown: [
      '4 rak‘ahs BEFORE Fard (prayed in sets of 2 + 2)',
      '2 rak‘ahs AFTER Fard',
    ],
    howToPray:
      'After the Dhuhr adhan, pray 4 rak‘ahs before Fard (offering salam after every 2 rak‘ahs is the stronger Sunnah). After completing the 4 Fard rak‘ahs, pray 2 Sunnah rak‘ahs.',
    importance:
      'These 6 rak‘ahs make up half of the 12 daily Sunnah Rawatib prayers. Praying 4 before and 4 after Dhuhr carries an additional promise of protection from the Fire.',
    hadithReferences: [
      '“Whoever prays twelve rak‘ahs during the day and night, a house will be built for him in Paradise: four before Dhuhr and two after it…” — Jami‘ at-Tirmidhi 415; Sahih Muslim 728',
      '“Whoever consistently prays four rak‘ahs before Dhuhr and four after it, Allah forbids the Fire from touching him.” — Abu Dawud 1269; at-Tirmidhi 428',
    ],
  },
  asr: {
    prayer: 'asr',
    title: 'Asr Sunnah',
    classification: "Ghayr Mu'akkadah (Recommended)",
    rakahBreakdown: ['4 rak‘ahs BEFORE Fard (optional, prayed as 2 + 2)'],
    howToPray:
      'After the Asr adhan and before the 4 Fard rak‘ahs, pray 4 voluntary rak‘ahs offered as two pairs of 2 rak‘ahs (with salam after each pair). There are no Sunnah prayers after Asr.',
    importance:
      'While not strictly emphasized like the 12 Rawatib, these 4 rak‘ahs before Asr earn a special prophetic supplication for Allah’s mercy.',
    hadithReferences: [
      '“May Allah have mercy on a person who prays four rak‘ahs before Asr.” — Abu Dawud 1271; Jami‘ at-Tirmidhi 430',
    ],
  },
  maghrib: {
    prayer: 'maghrib',
    title: 'Maghrib Sunnah',
    classification: "Sunnah Mu'akkadah (Emphasized)",
    rakahBreakdown: ['2 rak‘ahs AFTER Fard'],
    howToPray:
      'Immediately after completing the 3 Fard rak‘ahs of Maghrib and the brief post-prayer dhikr, pray 2 Sunnah rak‘ahs. The Prophet (ﷺ) frequently recited Surah Al-Kafirun and Surah Al-Ikhlas in these two rak‘ahs.',
    importance:
      'Counts directly toward the 12 daily Rawatib rak‘ahs rewarded with a house in Jannah, and anchors the evening transition into remembrance.',
    hadithReferences: [
      '“…and two rak‘ahs after Maghrib…” among the 12 daily Rawatib rak‘ahs building a house in Paradise. — Sahih Muslim 728; Jami‘ at-Tirmidhi 415',
    ],
  },
  isha: {
    prayer: 'isha',
    title: 'Isha Sunnah & Witr',
    classification: "Sunnah Mu'akkadah + Witr",
    rakahBreakdown: [
      '2 rak‘ahs AFTER Fard (Sunnah Mu’akkadah)',
      'Odd number of Witr rak‘ahs (1, 3, or more) before Fajr',
    ],
    howToPray:
      'After the 4 Fard rak‘ahs of Isha, pray 2 Sunnah rak‘ahs. Conclude your night prayers with Witr—either immediately after Isha, or later in the night if you plan to pray Tahajjud.',
    importance:
      'The 2 rak‘ahs after Isha complete the 12 daily Rawatib prayers. Witr is the final seal of the night prayer and strongly emphasized across the Sunnah.',
    hadithReferences: [
      '“…and two rak‘ahs after Isha…” completing the 12 Rawatib rak‘ahs for a house in Jannah. — Sahih Muslim 728',
      '“Make Witr the last of your prayers at night.” — Sahih al-Bukhari 998; Sahih Muslim 751',
    ],
  },
};
