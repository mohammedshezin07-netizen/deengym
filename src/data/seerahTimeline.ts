import type { StoryQuizQuestion } from './prophetStories';

export interface SeerahMilestone {
  id: string;
  order: number;
  title: string;
  hijriDate: string;
  gregorianDate: string;
  period: 'Makkan' | 'Madinan';
  summary: string;
  details: string[];
  lessons: string[];
  quiz: StoryQuizQuestion[];
}

export const SEERAH_TIMELINE: SeerahMilestone[] = [
  {
    id: 'birth',
    order: 1,
    title: 'Birth (Year of the Elephant)',
    hijriDate: '53 BH',
    gregorianDate: 'c. 570 CE',
    period: 'Makkan',
    summary:
      'Born in Makkah into the noble Banu Hashim clan shortly after Allah protected the Ka‘bah from Abrahah’s army of elephants.',
    details: [
      'His father Abdullah passed away before his birth; his mother Aminah named him Muhammad.',
      'Raised during early childhood in the desert with Halimah al-Sa‘diyyah, gaining eloquence and resilience.',
      'Orphaned by age six, he was cared for by his grandfather Abdul Muttalib and then his uncle Abu Talib.',
    ],
    lessons: [
      'Hard beginnings do not limit a life Allah intends to bless and elevate.',
    ],
    quiz: [
      {
        question: 'Which event took place in the same year the Prophet (ﷺ) was born?',
        options: ['Treaty of Hudaybiyyah', 'Year of the Elephant', 'Opening of Makkah', 'Migration to Abyssinia'],
        correctIndex: 1,
        explanation: 'The Year of the Elephant commemorates Allah’s protection of the Ka‘bah from Abrahah’s army.',
      },
      {
        question: 'Who cared for the young Prophet (ﷺ) after his grandfather passed away?',
        options: ['His uncle Abu Talib', 'Abu Bakr', 'His uncle Abu Lahab', 'Zayd ibn Harithah'],
        correctIndex: 0,
        explanation: 'Abu Talib lovingly protected and raised Muhammad (ﷺ) in Makkah.',
      },
      {
        question: 'Which foster mother raised him during his early desert childhood?',
        options: ['Asma bint Abi Bakr', 'Halimah al-Sa‘diyyah', 'Safiyyah', 'Fatimah bint Asad'],
        correctIndex: 1,
        explanation: 'Halimah al-Sa‘diyyah nursed and raised him in the countryside of Banu Sa‘d.',
      },
    ],
  },
  {
    id: 'revelation',
    order: 2,
    title: 'First Revelation in Cave Hira',
    hijriDate: '13 BH',
    gregorianDate: '610 CE',
    period: 'Makkan',
    summary:
      'At age 40, while reflecting in solitude in Cave Hira, Angel Jibril (AS) brought the first verses of Surah Al-‘Alaq: “Read in the name of your Lord…”',
    details: [
      'Shaken by the weight of revelation, he returned to Khadijah (RA), who comforted him with timeless reassurance about his goodness.',
      'Waraqah ibn Nawfal recognized the message as the same divine revelation brought to Musa (AS).',
      'Khadijah, Ali, Zayd ibn Harithah, and Abu Bakr were among the earliest to embrace Islam.',
    ],
    lessons: [
      'Knowledge, reading, and reflection stand at the very beginning of Islam.',
      'Supportive companionship stabilizes the heart during pivotal life moments.',
    ],
    quiz: [
      {
        question: 'Which Surah’s opening verses were revealed first?',
        options: ['Surah Al-Fatihah', 'Surah Al-‘Alaq', 'Surah Al-Ikhlas', 'Surah Yasin'],
        correctIndex: 1,
        explanation: 'The opening five ayahs of Surah Al-‘Alaq (96) marked the start of revelation.',
      },
      {
        question: 'Who was the very first person to believe in and comfort the Prophet (ﷺ)?',
        options: ['Umar ibn al-Khattab', 'Khadijah bint Khuwaylid (RA)', 'Bilal ibn Rabah', 'Khalid ibn al-Walid'],
        correctIndex: 1,
        explanation: 'Khadijah (RA) immediately reassured him of his noble character and supported the mission.',
      },
      {
        question: 'At what age did revelation begin?',
        options: ['25', '33', '40', '50'],
        correctIndex: 2,
        explanation: 'Revelation began when Prophet Muhammad (ﷺ) was 40 years old.',
      },
    ],
  },
  {
    id: 'makkan-period',
    order: 3,
    title: 'Makkan Period & Perseverance',
    hijriDate: '13 – 1 BH',
    gregorianDate: '610 – 622 CE',
    period: 'Makkan',
    summary:
      'Thirteen years focused on strengthening faith (Aqidah), moral character, patience under boycott, and building resilient early Muslims.',
    details: [
      'Early believers like Bilal, Sumayyah, and Yasir endured severe persecution without abandoning Tawhid.',
      'Some companions migrated to Abyssinia (Ethiopia) to seek refuge under the just Christian king Negus.',
      'In the Year of Sorrow (~619 CE), both Khadijah (RA) and Abu Talib passed away.',
    ],
    lessons: [
      'Strong inner foundations of faith and character must precede outward expansion.',
    ],
    quiz: [
      {
        question: 'Where did early persecuted Muslims migrate for safety before Madinah?',
        options: ['Egypt', 'Abyssinia (Ethiopia)', 'Damascus', 'Yemen'],
        correctIndex: 1,
        explanation: 'The just ruler (Negus) of Abyssinia protected the Muslim refugees.',
      },
      {
        question: 'Whose deaths marked the Year of Sorrow?',
        options: ['Hamza and Zayd', 'Khadijah (RA) and Abu Talib', 'Abu Bakr and Umar', 'Uthman and Ali'],
        correctIndex: 1,
        explanation: 'Losing both his beloved wife Khadijah and protective uncle Abu Talib was deeply painful.',
      },
      {
        question: 'What was the primary focus of the Makkan revelations?',
        options: ['Trade contracts', 'Faith, accountability, patience, and character', 'Military strategy', 'Tax law'],
        correctIndex: 1,
        explanation: 'Makkan surahs anchored Tawhid, the Hereafter, and moral steadfastness.',
      },
    ],
  },
  {
    id: 'isra-miraj',
    order: 4,
    title: 'Al-Isra & Al-Mi‘raj',
    hijriDate: 'c. 2 BH',
    gregorianDate: 'c. 621 CE',
    period: 'Makkan',
    summary:
      'The miraculous Night Journey from Makkah to Al-Aqsa in Jerusalem and ascension through the heavens, where the five daily prayers were gifted.',
    details: [
      'The Prophet (ﷺ) led all previous prophets in prayer at Masjid Al-Aqsa.',
      'Initially commanded as fifty daily prayers, Allah out of mercy reduced them to five while keeping the reward of fifty.',
      'Abu Bakr earned the title As-Siddiq for affirming the truth without hesitation.',
    ],
    lessons: [
      'Salah is a direct gift from above—an ongoing nightly and daily ascension for the believer.',
    ],
    quiz: [
      {
        question: 'Which core pillar of Islam was gifted during Al-Mi‘raj?',
        options: ['Zakat', 'Five daily prayers (Salah)', 'Fasting in Ramadan', 'Hajj'],
        correctIndex: 1,
        explanation: 'The five daily prayers were prescribed directly during the ascension.',
      },
      {
        question: 'Which masjid in Jerusalem was the destination of Al-Isra?',
        options: ['Masjid Quba', 'Masjid Al-Aqsa', 'Masjid an-Nabawi', 'Masjid al-Haram'],
        correctIndex: 1,
        explanation: 'Al-Isra took the Prophet (ﷺ) from Masjid al-Haram to Masjid Al-Aqsa.',
      },
      {
        question: 'Who earned the title As-Siddiq by immediately believing the Night Journey?',
        options: ['Abu Bakr (RA)', 'Umar (RA)', 'Uthman (RA)', 'Salman al-Farsi (RA)'],
        correctIndex: 0,
        explanation: 'Abu Bakr affirmed that if the Prophet said it, it is true.',
      },
    ],
  },
  {
    id: 'hijrah',
    order: 5,
    title: 'The Hijrah to Madinah',
    hijriDate: '1 AH',
    gregorianDate: '622 CE',
    period: 'Madinan',
    summary:
      'The historic migration from Makkah to Yathrib (later Madinah), marking Year 1 of the Islamic (Hijri) calendar and the birth of a cohesive Muslim community.',
    details: [
      'Accompanied by Abu Bakr (RA), resting in Cave Thawr with complete trust in Allah.',
      'First built Masjid Quba upon arrival, then established Masjid an-Nabawi in Madinah.',
      'Paired each Muhajir (migrant) with an Ansari (host) helper in an extraordinary bond of brotherhood.',
    ],
    lessons: [
      'Smart planning combined with deep Tawakkul (trust in Allah) defines prophetic action.',
    ],
    quiz: [
      {
        question: 'Which event marks Year 1 of the Hijri calendar?',
        options: ['Birth of the Prophet', 'First Revelation', 'The Hijrah to Madinah', 'Conquest of Makkah'],
        correctIndex: 2,
        explanation: 'The Hijrah inaugurated the Islamic calendar during Umar ibn al-Khattab’s caliphate.',
      },
      {
        question: 'Who accompanied the Prophet (ﷺ) in Cave Thawr?',
        options: ['Ali (RA)', 'Abu Bakr (RA)', 'Umar (RA)', 'Bilal (RA)'],
        correctIndex: 1,
        explanation: 'Abu Bakr (RA) stood beside him throughout the migration journey.',
      },
      {
        question: 'Which mosque was built first upon reaching the outskirts of Madinah?',
        options: ['Masjid Quba', 'Masjid al-Qiblatayn', 'Masjid al-Aqsa', 'Masjid Al-Haram'],
        correctIndex: 0,
        explanation: 'Masjid Quba holds the honor of being the first masjid built in Islam.',
      },
    ],
  },
  {
    id: 'badr',
    order: 6,
    title: 'Battle of Badr',
    hijriDate: '17 Ramadan, 2 AH',
    gregorianDate: '624 CE',
    period: 'Madinan',
    summary:
      'The decisive first battle in Ramadan where 313 vastly outnumbered believers stood firm with sincere dua and Allah sent angels to support them.',
    details: [
      'The Prophet (ﷺ) consulted companions and accepted Hubab ibn al-Mundhir’s strategic advice regarding positioning by water.',
      'Prisoners who could read and write were ransomed by teaching ten Muslim children literacy.',
      'Remembered in the Quran as Yawm al-Furqan—the Day of Criterion.',
    ],
    lessons: [
      'Numeric strength never outranks sincerity, discipline, consultation, and Allah’s help.',
    ],
    quiz: [
      {
        question: 'In which Islamic month did the Battle of Badr take place?',
        options: ['Muharram', 'Shawwal', 'Ramadan', 'Dhul Hijjah'],
        correctIndex: 2,
        explanation: 'Badr occurred on the 17th of Ramadan in 2 AH.',
      },
      {
        question: 'How could literate captives of Badr earn their freedom?',
        options: ['By teaching Muslim children to read and write', 'By building a wall', 'By farming for 10 years', 'By traveling to Yemen'],
        correctIndex: 0,
        explanation: 'This reflected Islam’s remarkable emphasis on education and human dignity.',
      },
      {
        question: 'Roughly how many Muslims fought at Badr?',
        options: ['1,000', '313', '1,400', '10,000'],
        correctIndex: 1,
        explanation: 'About 313 believers faced roughly 1,000 Quraysh fighters.',
      },
    ],
  },
  {
    id: 'uhud',
    order: 7,
    title: 'Battle of Uhud',
    hijriDate: 'Shawwal, 3 AH',
    gregorianDate: '625 CE',
    period: 'Madinan',
    summary:
      'A deeply sobering test of discipline: after gaining early victory, most archers left their assigned post on the hill, turning momentum around.',
    details: [
      'Seventy noble companions were martyred, including the Prophet’s beloved uncle Hamza ibn Abdul Muttalib (RA).',
      'Despite severe injury, the Prophet (ﷺ) remained composed and continued to care for and pray for his companions.',
      'The Quran counseled the community gently—reminding them not to lose heart after a setback.',
    ],
    lessons: [
      'Small lapses in discipline during success can unravel hard-earned progress.',
    ],
    quiz: [
      {
        question: 'What key mistake shifted momentum during the Battle of Uhud?',
        options: ['Running out of water', 'Most archers left their assigned hill post early', 'A sudden sandstorm', 'Refusal to consult'],
        correctIndex: 1,
        explanation: 'Leaving the hill allowed Khalid ibn al-Walid’s cavalry to flank the Muslims from behind.',
      },
      {
        question: 'Which beloved uncle of the Prophet (ﷺ) was martyred at Uhud?',
        options: ['Abbas', 'Hamza ibn Abdul Muttalib (RA)', 'Abu Talib', 'Jafar'],
        correctIndex: 1,
        explanation: 'Hamza (RA), known as the Lion of Allah, fell heroically at Uhud.',
      },
      {
        question: 'What attitude did the Quran urge after Uhud’s setback?',
        options: ['Give up entirely', 'Do not weaken or grieve; rise and learn', 'Never consult again', 'Leave Madinah'],
        correctIndex: 1,
        explanation: 'Surah Al-Imran (3:139) reassured the believers to stay resolute after failure.',
      },
    ],
  },
  {
    id: 'khandaq',
    order: 8,
    title: 'Battle of the Trench (Khandaq)',
    hijriDate: 'Shawwal, 5 AH',
    gregorianDate: '627 CE',
    period: 'Madinan',
    summary:
      'When a 10,000-strong confederation marched on Madinah, Salman al-Farsi (RA) suggested digging a defensive trench—a strategy unseen in Arabia.',
    details: [
      'The Prophet (ﷺ) dug dirt alongside his companions, sharing hunger, fatigue, and songs of hope.',
      'The trench halted the coalition cavalry for weeks until Allah sent a fierce wind that scattered their camp.',
    ],
    lessons: [
      'Openness to new ideas from every background brings breakthrough solutions.',
    ],
    quiz: [
      {
        question: 'Who proposed digging the defensive trench around Madinah?',
        options: ['Khalid ibn al-Walid', 'Salman al-Farsi (RA)', 'Abu Ubaydah', 'Amr ibn al-As'],
        correctIndex: 1,
        explanation: 'Salman al-Farsi drew on Persian defensive engineering knowledge.',
      },
      {
        question: 'How did the Prophet (ﷺ) participate in digging the trench?',
        options: ['He watched from home', 'He dug side-by-side with the companions', 'He arrived only at the end', 'He stayed in Quba'],
        correctIndex: 1,
        explanation: 'True leadership meant sharing the physical labor and hardship with everyone.',
      },
      {
        question: 'What finally dispersed the confederate armies?',
        options: ['A fierce wind sent by Allah', 'A volcanic eruption', 'Heavy snow', 'An eclipse'],
        correctIndex: 0,
        explanation: 'Surah Al-Ahzab (33:9) mentions Allah sending wind and unseen forces.',
      },
    ],
  },
  {
    id: 'hudaybiyyah',
    order: 9,
    title: 'Treaty of Hudaybiyyah',
    hijriDate: 'Dhul Qi‘dah, 6 AH',
    gregorianDate: '628 CE',
    period: 'Madinan',
    summary:
      'A ten-year peace treaty that initially felt like a compromise to some companions—yet the Quran revealed it was a “Clear Victory” (Fathun Mubin).',
    details: [
      'Over the next two years of peace, people spoke openly and freely, and more people entered Islam than in all previous years combined.',
      'Showed long-term strategic vision and honored written agreements strictly.',
    ],
    lessons: [
      'What feels like a short-term setback often opens the door to a far greater victory.',
    ],
    quiz: [
      {
        question: 'How did the Quran describe the Treaty of Hudaybiyyah?',
        options: ['A temporary defeat', 'A Clear Victory (Fathun Mubin)', 'A mistake', 'A final battle'],
        correctIndex: 1,
        explanation: 'Surah Al-Fath (48:1) declared the treaty a manifest victory.',
      },
      {
        question: 'What major fruit followed the two years of peace after Hudaybiyyah?',
        options: ['Trade stopped', 'A massive wave of people openly embraced Islam', 'Madinah was abandoned', 'No more travel occurred'],
        correctIndex: 1,
        explanation: 'Peace allowed hearts to hear the message without fear or warfare.',
      },
      {
        question: 'How long was the agreed truce supposed to last?',
        options: ['1 year', '3 years', '10 years', '25 years'],
        correctIndex: 2,
        explanation: 'Both parties agreed to a 10-year ceasefire until Quraysh allies broke it.',
      },
    ],
  },
  {
    id: 'conquest',
    order: 10,
    title: 'Conquest of Makkah',
    hijriDate: 'Ramadan, 8 AH',
    gregorianDate: '630 CE',
    period: 'Madinan',
    summary:
      'After the truce was broken, 10,000 Muslims entered Makkah peacefully with bowed heads, cleared the Ka‘bah of idols, and forgave the entire city.',
    details: [
      'The Prophet (ﷺ) bowed so low on his mount in humility that his beard nearly touched the saddle.',
      'Bilal (RA) climbed atop the Ka‘bah to give the historic Adhan of monotheism.',
    ],
    lessons: [
      'Respond to victory with humility toward Allah and mercy toward people.',
    ],
    quiz: [
      {
        question: 'Who was honored with calling the Adhan atop the Ka‘bah?',
        options: ['Umar (RA)', 'Bilal ibn Rabah (RA)', 'Uthman (RA)', 'Ali (RA)'],
        correctIndex: 1,
        explanation: 'Once tortured on Makkah’s hot sand, Bilal proclaimed Tawhid from the roof of the Ka‘bah.',
      },
      {
        question: 'What was the Prophet’s posture entering victorious Makkah?',
        options: ['Proud and boasting', 'Deeply humble, head bowed in gratitude to Allah', 'Angry and shouting', 'Driving a chariot'],
        correctIndex: 1,
        explanation: 'His humility reflected pure gratitude rather than worldly arrogance.',
      },
      {
        question: 'What happened to the former enemies of Makkah?',
        options: ['General amnesty and forgiveness', 'Forced exile', 'Heavy imprisonment', 'Tribal war'],
        correctIndex: 0,
        explanation: 'He echoed Yusuf (AS): no reproach upon you today; go, you are free.',
      },
    ],
  },
  {
    id: 'farewell',
    order: 11,
    title: 'The Farewell Sermon',
    hijriDate: '9 Dhul Hijjah, 10 AH',
    gregorianDate: '632 CE',
    period: 'Madinan',
    summary:
      'Delivered on the plain of Arafat before over 100,000 companions, summarizing human dignity, sanctity of life, women’s rights, and holding fast to guidance.',
    details: [
      'Declared the sanctity of every person’s life, property, and honor.',
      'Proclaimed universal human equality regardless of race, ethnicity, or language.',
      'Passed away peacefully in Madinah months later in 11 AH, leaving behind the Quran and Sunnah.',
    ],
    lessons: [
      'A life well-lived ends with clarity, gratitude, and leaving people better than you found them.',
    ],
    quiz: [
      {
        question: 'Where was the Farewell Sermon delivered?',
        options: ['Cave Hira', 'The plain of Arafat', 'Tabuk', 'Badr'],
        correctIndex: 1,
        explanation: 'It was delivered during Hajjat al-Wada on the plain of Arafat.',
      },
      {
        question: 'Which right/principle was emphasized in the Farewell Sermon?',
        options: ['Superiority by tribe', 'Sanctity of life, property, honor, and kind treatment of women', 'Ending charity', 'Hoarding interest'],
        correctIndex: 1,
        explanation: 'He stressed human equality, honoring trusts, abolishing usury, and caring kindly for spouses.',
      },
      {
        question: 'In which Hijri year did the Prophet (ﷺ) pass away?',
        options: ['8 AH', '10 AH', '11 AH', '13 AH'],
        correctIndex: 2,
        explanation: 'He passed away peacefully in Rabi‘ al-Awwal, 11 AH.',
      },
    ],
  },
];
