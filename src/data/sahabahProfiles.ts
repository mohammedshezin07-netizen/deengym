export interface SahabiProfile {
  id: string;
  name: string;
  title: string;
  category: 'khulafa' | 'family' | 'companions';
  summary: string;
  virtues: string[];
  notableMoments: string[];
}

export const SAHABAH_PROFILES: SahabiProfile[] = [
  {
    id: 'abu-bakr',
    name: 'Abu Bakr as-Siddiq (RA)',
    title: 'As-Siddiq · First Caliph',
    category: 'khulafa',
    summary:
      'Closest lifelong friend of the Prophet (ﷺ), first adult male to embrace Islam, and steadfast leader who preserved unity after the Prophet’s passing.',
    virtues: ['Unwavering truth & trust', 'Extraordinary generosity', 'Calm composure in crisis'],
    notableMoments: [
      'Freed enslaved Muslims like Bilal (RA) with his personal wealth.',
      'Accompanied the Prophet (ﷺ) through the Hijrah inside Cave Thawr.',
      'Initiated the formal compilation of the Quran into a single manuscript.',
    ],
  },
  {
    id: 'umar',
    name: 'Umar ibn al-Khattab (RA)',
    title: 'Al-Faruq · Second Caliph',
    category: 'khulafa',
    summary:
      'Distinguisher between truth and falsehood, renowned for fierce justice, personal humility, and building institutions that served the poor.',
    virtues: ['Fearless justice', 'Self-accountability', 'Administrative brilliance'],
    notableMoments: [
      'His conversion gave early Muslims courage to pray openly by the Ka‘bah.',
      'Walked Madinah at night personally checking on hungry families.',
      'Established the Hijri calendar and public treasury welfare programs.',
    ],
  },
  {
    id: 'uthman',
    name: 'Uthman ibn Affan (RA)',
    title: 'Dhul-Nurayn · Third Caliph',
    category: 'khulafa',
    summary:
      'Possessor of Two Lights (having married two daughters of the Prophet ﷺ), celebrated for profound modesty, generosity, and love for the Quran.',
    virtues: ['Deep modesty (haya)', 'Unmatched charity', 'Gentle restraint'],
    notableMoments: [
      'Purchased the Well of Rumah so all citizens of Madinah could drink free water.',
      'Funded the expedition of Tabuk with hundreds of equipped camels.',
      'Standardized and distributed official Mushaf copies across the Muslim world.',
    ],
  },
  {
    id: 'ali',
    name: 'Ali ibn Abi Talib (RA)',
    title: 'Asadullah · Fourth Caliph',
    category: 'khulafa',
    summary:
      'Cousin and son-in-law of the Prophet (ﷺ), first youth to accept Islam, revered for deep wisdom, courage, eloquence, and humility.',
    virtues: ['Bravery & chivalry', 'Profound knowledge', 'Detachment from dunya'],
    notableMoments: [
      'Slept in the Prophet’s bed on the night of Hijrah to return entrusted valuables safely.',
      'Distinguished himself with steadfastness at Badr, Uhud, and Khandaq.',
      'Known across generations for his concise sayings on patience and sincerity.',
    ],
  },
  {
    id: 'khadijah',
    name: 'Khadijah bint Khuwaylid (RA)',
    title: 'Mother of the Believers · First Muslim',
    category: 'family',
    summary:
      'Respected, successful businesswoman of Makkah, beloved wife of 25 years, and the very first human being to believe in the Prophet’s message.',
    virtues: ['Wisdom & dignity', 'Emotional steadfastness', 'Generous loyalty'],
    notableMoments: [
      'Comforted the Prophet (ﷺ) immediately after the first revelation in Cave Hira.',
      'Sacrificed her entire wealth to sustain the persecuted community during the boycott.',
      'Received personal Salaam from Allah and Jibril (AS) with glad tidings of a peaceful home in Paradise.',
    ],
  },
  {
    id: 'aisha',
    name: 'Aisha bint Abi Bakr (RA)',
    title: 'As-Siddiqah · Scholar of the Ummah',
    category: 'family',
    summary:
      'One of the greatest scholars, jurists, and Hadith narrators in Islamic history, preserving over 2,200 narrations of household Sunnah and wisdom.',
    virtues: ['Sharp intellect', 'Deep charity', 'Mastery of Fiqh & Hadith'],
    notableMoments: [
      'Senior companions regularly consulted her on complex legal and family rulings.',
      'Preserved intimate daily guidance of the Prophet’s worship, kindness, and character.',
      'Gave away everything she received, keeping her own life wonderfully simple.',
    ],
  },
  {
    id: 'fatima',
    name: 'Fatima bint Muhammad (RA)',
    title: 'Az-Zahra · Leader of the Women of Paradise',
    category: 'family',
    summary:
      'Beloved daughter of the Prophet (ﷺ) who mirrored his speech, walk, dignity, patience, and gentle generosity throughout hardship.',
    virtues: ['Grace under poverty', 'Filial devotion', 'Quiet strength'],
    notableMoments: [
      'Stood courageously beside her father cleaning dust and debris hurled at him during early persecution.',
      'Received the gift of Tasbih Fatimah (33 SubhanAllah, 33 Alhamdulillah, 34 Allahu Akbar) to ease exhaustion.',
      'Mother of Hasan and Husayn (RA), bridging the Prophetic household.',
    ],
  },
  {
    id: 'bilal',
    name: 'Bilal ibn Rabah (RA)',
    title: 'First Mu’adhin of Islam',
    category: 'companions',
    summary:
      'Formerly enslaved Abyssinian companion who became the immortal voice of Tawhid—proving Islam erases every racial and social hierarchy.',
    virtues: ['Unbreakable endurance', 'Pure devotion', 'Soulful voice'],
    notableMoments: [
      'Whispered “Ahad, Ahad” (One, One) even while crushed beneath a boulder in blazing desert heat.',
      'Handpicked as the very first Mu’adhin calling Madinah to prayer.',
      'Ascended the roof of the Ka‘bah on the day of Makkah’s conquest to call the Adhan.',
    ],
  },
  {
    id: 'salman',
    name: 'Salman al-Farsi (RA)',
    title: 'The Seeker of Truth',
    category: 'companions',
    summary:
      'Persian nobleman who left comfort and crossed empires searching for true faith until discovering the Prophet (ﷺ) in Madinah.',
    virtues: ['Relentless sincerity', 'Strategic ingenuity', 'Profound humility'],
    notableMoments: [
      'Traveled through scholars and endured slavery solely to pursue truth.',
      'Proposed the defensive trench at Khandaq that safeguarded Madinah.',
      'Honored by the Prophet (ﷺ) with the words: “Salman is one of us, from the household.”',
    ],
  },
  {
    id: 'khalid',
    name: 'Khalid ibn al-Walid (RA)',
    title: 'Sayfullah · Sword of Allah',
    category: 'companions',
    summary:
      'Brilliant military strategist who embraced Islam sincerely and remained undefeated across dozens of campaigns while displaying remarkable obedience.',
    virtues: ['Tactical genius', 'Fearlessness', 'Ego-free obedience'],
    notableMoments: [
      'Protected and extracted the Muslim army intact at the Battle of Mu’tah.',
      'Accepted being stepped down from command by Umar (RA) gracefully, saying he fought for Allah—not for title.',
      'Known for declaring his love for jihad and remembrance over any worldly comfort.',
    ],
  },
];
