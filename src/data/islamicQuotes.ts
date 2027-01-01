export type QuoteCategory =
  | 'Mercy'
  | 'Tawbah'
  | 'Patience'
  | 'Discipline'
  | 'Hope'
  | 'Sincerity'
  | 'Gratitude'
  | 'Steadfastness';

export interface IslamicQuote {
  id: string;
  text: string;
  source: string;
  category: QuoteCategory;
}

/**
 * Curated offline collection of 30 authentic Hadith wisdoms and well-known sayings
 * from the Sahabah and classical scholars.
 */
export const ISLAMIC_QUOTES: IslamicQuote[] = [
  {
    id: 'q01',
    text: 'The one who repents from sin is like one who has no sin.',
    source: 'Prophet Muhammad (ﷺ) · Sunan Ibn Majah 4250',
    category: 'Tawbah',
  },
  {
    id: 'q02',
    text: 'Allah accepts the repentance of a servant as long as the death rattle has not begun.',
    source: 'Prophet Muhammad (ﷺ) · Jami‘ at-Tirmidhi 3537',
    category: 'Mercy',
  },
  {
    id: 'q03',
    text: 'When Allah created creation, He wrote in His Book: “Indeed, My mercy prevails over My wrath.”',
    source: 'Prophet Muhammad (ﷺ) · Sahih al-Bukhari 3194',
    category: 'Mercy',
  },
  {
    id: 'q04',
    text: 'The most beloved deeds to Allah are those that are most consistent, even if they are small.',
    source: 'Prophet Muhammad (ﷺ) · Sahih al-Bukhari 6464',
    category: 'Discipline',
  },
  {
    id: 'q05',
    text: 'How wonderful is the affair of the believer, for his affairs are all good. If something good happens, he is grateful; if something harmful happens, he is patient.',
    source: 'Prophet Muhammad (ﷺ) · Sahih Muslim 2999',
    category: 'Patience',
  },
  {
    id: 'q06',
    text: 'No fatigue, illness, sorrow, sadness, hurt, or distress befalls a believer—even the prick of a thorn—except that Allah expiates some of his sins by it.',
    source: 'Prophet Muhammad (ﷺ) · Sahih al-Bukhari 5641',
    category: 'Mercy',
  },
  {
    id: 'q07',
    text: 'The strong person is not the one who overcomes others in wrestling; rather, the strong person is the one who controls himself when angry.',
    source: 'Prophet Muhammad (ﷺ) · Sahih al-Bukhari 6114',
    category: 'Discipline',
  },
  {
    id: 'q08',
    text: 'Take advantage of five before five: your youth before old age, health before sickness, wealth before poverty, free time before preoccupation, and life before death.',
    source: 'Prophet Muhammad (ﷺ) · Al-Mustadrak (Sahih)',
    category: 'Discipline',
  },
  {
    id: 'q09',
    text: 'Every son of Adam commits sin, and the best of those who sin are those who repent.',
    source: 'Prophet Muhammad (ﷺ) · Jami‘ at-Tirmidhi 2499',
    category: 'Tawbah',
  },
  {
    id: 'q10',
    text: 'Know that victory comes with patience, relief comes with distress, and ease comes with hardship.',
    source: 'Prophet Muhammad (ﷺ) · Musnad Ahmad',
    category: 'Hope',
  },
  {
    id: 'q11',
    text: 'Hold yourselves accountable before you are held accountable, and weigh your deeds before they are weighed for you.',
    source: 'Umar ibn al-Khattab (RA)',
    category: 'Discipline',
  },
  {
    id: 'q12',
    text: 'We found the best of our lives through patience (sabr).',
    source: 'Umar ibn al-Khattab (RA)',
    category: 'Patience',
  },
  {
    id: 'q13',
    text: 'Do not look at the smallness of the sin, but consider the greatness of the One whom you have disobeyed.',
    source: 'Umar ibn al-Khattab (RA) / Classical Salaf',
    category: 'Sincerity',
  },
  {
    id: 'q14',
    text: 'Patience is a riding mount that never stumbles.',
    source: 'Ali ibn Abi Talib (RA)',
    category: 'Patience',
  },
  {
    id: 'q15',
    text: 'Do not be among those who hope for the Hereafter without good deeds, and who delay repentance with the excuse of a long lifespan.',
    source: 'Ali ibn Abi Talib (RA)',
    category: 'Tawbah',
  },
  {
    id: 'q16',
    text: 'Two things will never fail to bring ease: gratefulness in abundance and patience in trial.',
    source: 'Classical Wisdom',
    category: 'Gratitude',
  },
  {
    id: 'q17',
    text: 'Whenever a believer stumbles, he grieves, seeks forgiveness, and turns back—for that is the mark of a true believer.',
    source: 'Hasan al-Basri (RH)',
    category: 'Tawbah',
  },
  {
    id: 'q18',
    text: 'A believer is the guardian of his own soul; he calls himself to account for the sake of Allah.',
    source: 'Hasan al-Basri (RH)',
    category: 'Discipline',
  },
  {
    id: 'q19',
    text: 'You are only a number of days; whenever a single day passes, a part of you has passed with it.',
    source: 'Hasan al-Basri (RH)',
    category: 'Discipline',
  },
  {
    id: 'q20',
    text: 'Happiness rests upon three pillars: gratitude when blessed, patience when tested, and repentance upon sinning.',
    source: 'Ibn al-Qayyim (RH)',
    category: 'Gratitude',
  },
  {
    id: 'q21',
    text: 'A servant may commit a sin that enters him into Paradise, and do a good deed that enters him into the Fire—when the sin humbles him to repent, while the good deed fills him with pride.',
    source: 'Ibn al-Qayyim (RH) · Al-Wabil al-Sayyib',
    category: 'Sincerity',
  },
  {
    id: 'q22',
    text: 'The heart becomes rusty just as metal rusts, and its polish is remembrance of Allah and seeking forgiveness.',
    source: 'Ibn al-Qayyim (RH)',
    category: 'Steadfastness',
  },
  {
    id: 'q23',
    text: 'If a person remembers that Allah never misses an answer—giving what was asked, saving better, or averting harm—his heart rests.',
    source: 'Inspired by Sahih Muslim & Classical Scholarship',
    category: 'Hope',
  },
  {
    id: 'q24',
    text: 'Never despise a small act of goodness—not even meeting your brother with a cheerful face.',
    source: 'Prophet Muhammad (ﷺ) · Sahih Muslim 2626',
    category: 'Sincerity',
  },
  {
    id: 'q25',
    text: 'Allah does not look at your appearance or your wealth, but He looks at your hearts and your deeds.',
    source: 'Prophet Muhammad (ﷺ) · Sahih Muslim 2564',
    category: 'Sincerity',
  },
  {
    id: 'q26',
    text: 'If you rely upon Allah with true reliance, He would provide for you as He provides for the birds: they leave hungry in the morning and return full at dusk.',
    source: 'Prophet Muhammad (ﷺ) · Jami‘ at-Tirmidhi 2344',
    category: 'Hope',
  },
  {
    id: 'q27',
    text: 'Say: “I believe in Allah,” and then remain steadfast.',
    source: 'Prophet Muhammad (ﷺ) · Sahih Muslim 38',
    category: 'Steadfastness',
  },
  {
    id: 'q28',
    text: 'Ibn Mas’ud said: “Nothing is more deserving of prolonged imprisonment than the tongue.”',
    source: 'Abdullah ibn Mas‘ud (RA)',
    category: 'Discipline',
  },
  {
    id: 'q29',
    text: 'Do not despair of the mercy of Allah because you fell again. What Shaytan fears most is a servant who rises and returns to Allah every single time.',
    source: 'Reminder for the Seeking Heart',
    category: 'Mercy',
  },
  {
    id: 'q30',
    text: 'Be gentle with your soul while remaining honest with it: regret opens the door of mercy, while despair tries to lock it shut.',
    source: 'Reminder for the Seeking Heart',
    category: 'Hope',
  },
];
