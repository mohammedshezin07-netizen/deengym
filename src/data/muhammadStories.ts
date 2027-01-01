import type { StoryScene } from '../components/StoryIllustration';
import type { StoryQuizQuestion } from './prophetStories';

export interface MuhammadStoryItem {
  id: string;
  title: string;
  stage: string;
  scene: StoryScene;
  body: string[];
  lesson: string;
  quiz: StoryQuizQuestion[];
}

/**
 * Dedicated 12-story simple-English storybook collection for Prophet Muhammad (ﷺ).
 */
export const MUHAMMAD_STORIES: MuhammadStoryItem[] = [
  {
    id: 'm01-childhood',
    title: 'An Orphan Who Became a Blessing',
    stage: 'Early Childhood · Makkah',
    scene: 'moon_stars',
    body: [
      'Muhammad (ﷺ) came into the world in the Year of the Elephant. His father Abdullah had passed away before his birth, and his loving mother Aminah passed when he was just six.',
      'Even though he grew up without parents, his heart never turned bitter. Instead, remembering what it felt like to be an orphan made him the gentlest protector of orphans, widows, and vulnerable children for the rest of his life.',
    ],
    lesson: 'Your early hardships can shape you into someone who brings comfort to others.',
    quiz: [
      {
        question: 'How did growing up orphaned shape the Prophet’s heart?',
        options: ['He grew harsh', 'He became deeply gentle toward orphans and the weak', 'He left Makkah forever', 'He avoided children'],
        correctIndex: 1,
        explanation: 'His own experience deepened his mercy and compassion.',
      },
      {
        question: 'At what age did his mother Aminah pass away?',
        options: ['Six', 'Twelve', 'Twenty', 'Forty'],
        correctIndex: 0,
        explanation: 'He was lovingly cared for by his grandfather and then Abu Talib afterward.',
      },
    ],
  },
  {
    id: 'm02-al-amin',
    title: 'The Most Trusted Man in Makkah',
    stage: 'Youth · Al-Amin',
    scene: 'desert_sunset',
    body: [
      'Long before receiving revelation, Muhammad (ﷺ) was admired by every tribe in Makkah as Al-Sadiq Al-Amin — the Truthful, the Trustworthy.',
      'When clans nearly went to war over who should place the sacred Black Stone back into the rebuilt Ka‘bah, he calmly placed it on a cloak and invited every clan chief to hold an edge and lift it together. Conflict turned into unity in seconds.',
    ],
    lesson: 'Wise humility solves fights that pride tries to turn into war.',
    quiz: [
      {
        question: 'How did he settle the dispute over placing the Black Stone?',
        options: ['He chose his own clan only', 'He let every tribe hold an edge of a cloak together', 'He locked the Ka‘bah', 'He tossed a coin'],
        correctIndex: 1,
        explanation: 'Every leader shared the honor equally, ending the tension peacefully.',
      },
      {
        question: 'What does “Al-Amin” mean?',
        options: ['The Wealthy', 'The Trustworthy', 'The Traveler', 'The Builder'],
        correctIndex: 1,
        explanation: 'Even opponents trusted him with their valuables.',
      },
    ],
  },
  {
    id: 'm03-hira',
    title: 'The Quiet Glow in Cave Hira',
    stage: 'Age 40 · First Revelation',
    scene: 'lantern_cave',
    body: [
      'Every year, Muhammad (ﷺ) climbed to a quiet cave overlooking Makkah to reflect away from noise and greed. One night in Ramadan, Angel Jibril (AS) appeared and brought the very first words of the Quran: “Read in the name of your Lord who created.”',
      'Shaking with awe, he hurried home to Khadijah (RA). She wrapped him gently and said: “Never! Allah would never humiliate you—you keep family ties, speak truth, help the needy, and honor guests.”',
    ],
    lesson: 'Good character is a comfort to your soul when life suddenly feels overwhelming.',
    quiz: [
      {
        question: 'What was the very first word revealed in Cave Hira?',
        options: ['Run', 'Read (Iqra)', 'Build', 'Wait'],
        correctIndex: 1,
        explanation: 'Surah Al-‘Alaq opened with “Read in the name of your Lord…”',
      },
      {
        question: 'How did Khadijah (RA) calm his worried heart?',
        options: ['Told him to ignore it', 'Reminded him of his constant kindness and honesty', 'Sent him to Egypt', 'Closed the door'],
        correctIndex: 1,
        explanation: 'Her loving reassurance gave him immediate peace.',
      },
    ],
  },
  {
    id: 'm04-animals',
    title: 'Kindness to Every Creature',
    stage: 'Daily Mercy',
    scene: 'olive_tree',
    body: [
      'Prophet Muhammad (ﷺ) noticed things others walked past. Once he saw a mother bird fluttering anxiously because someone had taken her chicks from her nest—he immediately told them to return the chicks gently to their mother.',
      'Another time, a thirsty, exhausted camel groaned softly and tears ran down its face. He gently wiped behind its ears and reminded its owner that Allah watches how we treat even animals.',
    ],
    lesson: 'Real mercy does not stop at people—it reaches every living creature.',
    quiz: [
      {
        question: 'What did the Prophet (ﷺ) tell the person who took chicks from a bird’s nest?',
        options: ['Keep them in a cage', 'Return them gently to their distressed mother', 'Give them to neighbors', 'Release them in the desert'],
        correctIndex: 1,
        explanation: 'He honored even the feelings of a worried mother bird.',
      },
      {
        question: 'What did he teach about caring for animals?',
        options: ['Animals have no rights', 'Allah questions how we treat and feed them', 'Only horses matter', 'Never give them water'],
        correctIndex: 1,
        explanation: 'Mercy to animals is a source of reward and forgiveness in Islam.',
      },
    ],
  },
  {
    id: 'm05-children',
    title: 'The Prophet Who Played with Children',
    stage: 'Family & Community',
    scene: 'olive_tree',
    body: [
      'No matter how busy he was leading a community, Muhammad (ﷺ) always greeted children with a warm Salaam. He shortened his prayer slightly if he heard a baby crying so the mother would not feel stressed.',
      'Once, while he was in Sujood, his little grandson climbed on his back. Instead of scolding or pushing him away, the Prophet simply stayed in prostration peacefully until the child climbed off on his own.',
    ],
    lesson: 'Being gentle with children and busy parents is part of living the Sunnah.',
    quiz: [
      {
        question: 'Why did the Prophet (ﷺ) sometimes shorten a congregational prayer?',
        options: ['He was tired', 'He heard a baby crying and cared for the mother’s heart', 'It was raining', 'He forgot a verse'],
        correctIndex: 1,
        explanation: 'His empathy reached both the child and the worried parent.',
      },
      {
        question: 'How did he react when a child climbed on his back during Sujood?',
        options: ['Scolded him loudly', 'Pushed him off', 'Remained patiently in Sujood until the child finished', 'Stopped praying'],
        correctIndex: 2,
        explanation: 'He treated children with warmth, patience, and dignity.',
      },
    ],
  },
  {
    id: 'm06-neighbor',
    title: 'Visiting the Unkind Neighbor',
    stage: 'Makkan Character',
    scene: 'makkah_hills',
    body: [
      'In stories remembered across generations for his gentleness, when those who habitually troubled the Prophet (ﷺ) fell silent or ill—like a neighbor who used to leave harm in his path—his heart noticed their absence rather than celebrating it.',
      'He checked on people with genuine care, never returning cruelty with cruelty. That quiet dignity melted hearts far faster than anger ever could.',
    ],
    lesson: 'Repel unkindness with calm goodness—you never know whose heart you might soften.',
    quiz: [
      {
        question: 'How does prophetic wisdom teach us to respond to unkind neighbors?',
        options: ['Return the exact same harm', 'Respond with patience, checking in, and good manners', 'Gossip about them', 'Block every road'],
        correctIndex: 1,
        explanation: 'Good character softens hearts and honors Allah’s command to be kind to neighbors.',
      },
      {
        question: 'What did the Prophet (ﷺ) constantly remind companions about neighbors?',
        options: ['Ignore them', 'Always honor and treat neighbors well', 'Only greet rich neighbors', 'Never share food'],
        correctIndex: 1,
        explanation: 'He said Jibril advised him about neighbors so often he thought they might inherit.',
      },
    ],
  },
  {
    id: 'm07-taif',
    title: 'Mercy in the Valley of Ta’if',
    stage: 'Year of Sorrow',
    scene: 'desert_sunset',
    body: [
      'After losing Khadijah (RA) and Abu Talib, the Prophet (ﷺ) walked miles to Ta’if hoping for kindness. Instead, crowds mocked him and stoned him until his sandals soaked with blood.',
      'When the Angel of the Mountains asked permission to crush the valley between two mountains, the Prophet (ﷺ) said gently: “No—I hope Allah brings forth from their children people who worship Allah alone.”',
    ],
    lesson: 'Forgiving when you are hurting deepest is one of the rarest forms of courage.',
    quiz: [
      {
        question: 'What did the Prophet (ﷺ) pray when offered the chance to destroy Ta’if?',
        options: ['“Destroy them today.”', '“I hope their descendants worship Allah alone.”', '“Never rain on them.”', '“Send an army.”'],
        correctIndex: 1,
        explanation: 'Even bleeding and exhausted, he chose hope and mercy over revenge.',
      },
      {
        question: 'Which heartfelt realization did he hold onto at Ta’if?',
        options: ['“As long as Allah is pleased with me, I do not mind.”', '“I give up calling people.”', '“Only Makkah matters.”', '“No one will ever listen.”'],
        correctIndex: 0,
        explanation: 'Seeking Allah’s pleasure kept his spirit unbreakable.',
      },
    ],
  },
  {
    id: 'm08-miraj',
    title: 'The Night of Comfort & Salah',
    stage: 'Al-Isra & Al-Mi‘raj',
    scene: 'moon_stars',
    body: [
      'After seasons of grief and rejection, Allah honored His Prophet (ﷺ) with the miraculous Night Journey to Al-Aqsa and ascension through the heavens. Every prophet welcomed him with love.',
      'From that night, Allah gifted us our five daily prayers—so no matter how hard life feels on earth, a believer can step into private conversation with Allah five times every single day.',
    ],
    lesson: 'Salah is a gift of comfort, not a heavy burden—step into it to breathe.',
    quiz: [
      {
        question: 'What daily gift came from Al-Mi‘raj?',
        options: ['Five daily prayers (Salah)', 'Eid clothes', 'Trading routes', 'Gold coins'],
        correctIndex: 0,
        explanation: 'Allah gifted Salah directly as a mercy for the Ummah.',
      },
      {
        question: 'Where did the Night Journey take him before ascending?',
        options: ['Cairo', 'Masjid Al-Aqsa in Jerusalem', 'Damascus', 'Ta’if'],
        correctIndex: 1,
        explanation: 'He led all previous prophets in prayer at Al-Aqsa.',
      },
    ],
  },
  {
    id: 'm09-cave-thawr',
    title: '“Do Not Be Sad — Allah Is With Us”',
    stage: 'The Hijrah · Cave Thawr',
    scene: 'lantern_cave',
    body: [
      'During the migration to Madinah, the Prophet (ﷺ) and Abu Bakr (RA) hid in Cave Thawr while searchers walked right up to the cave’s entrance—close enough to see their own feet if they looked down.',
      'Abu Bakr whispered worriedly, and the Prophet (ﷺ) calmed his friend with immortal certainty: “What do you think of two, when Allah is the third? Do not grieve; indeed, Allah is with us.”',
    ],
    lesson: 'When panic whispers “we are trapped,” remember who is always beside you.',
    quiz: [
      {
        question: 'What did the Prophet (ﷺ) say to reassure Abu Bakr in Cave Thawr?',
        options: ['“Run out the back.”', '“Do not grieve; indeed, Allah is with us.”', '“Hide behind rocks.”', '“Surrender now.”'],
        correctIndex: 1,
        explanation: 'Recorded in Surah At-Tawbah (9:40).',
      },
      {
        question: 'Who traveled beside the Prophet (ﷺ) during the Hijrah?',
        options: ['Abu Bakr (RA)', 'Khalid (RA)', 'Salman (RA)', 'Bilal (RA)'],
        correctIndex: 0,
        explanation: 'Their friendship exemplified pure loyalty and trust in Allah.',
      },
    ],
  },
  {
    id: 'm10-brotherhood',
    title: 'Sharing Half a Home in Madinah',
    stage: 'Early Madinah',
    scene: 'makkah_hills',
    body: [
      'When poor migrants arrived in Madinah having left behind their homes and shops, the Prophet (ﷺ) paired each migrant (Muhajir) with a local helper (Ansari) as brothers.',
      'The Ansar gladly shared half their homes, orchards, and dates—showing that faith builds communities where nobody has to carry loneliness or hunger alone.',
    ],
    lesson: 'Sharing openly with someone in need multiplies love and barakah.',
    quiz: [
      {
        question: 'Who were the local hosts of Madinah who welcomed the migrants?',
        options: ['The Ansar (Helpers)', 'The Quraysh', 'The Romans', 'The Persians'],
        correctIndex: 0,
        explanation: 'The Ansar warmly opened their homes and hearts to the Muhajirun.',
      },
      {
        question: 'What was built first upon arriving near Madinah?',
        options: ['A palace', 'Masjid Quba', 'A fortress wall', 'A market gate'],
        correctIndex: 1,
        explanation: 'Masjid Quba anchored community life around worship.',
      },
    ],
  },
  {
    id: 'm11-conquest',
    title: 'The Quiet Victory at Makkah',
    stage: '8 AH · Conquest of Makkah',
    scene: 'makkah_hills',
    body: [
      'After twenty years of hurt, exile, and loss, 10,000 believers finally returned to Makkah peacefully. The Prophet (ﷺ) rode in with his head bowed so low in humility that he nearly touched his mount.',
      'Standing before the very people who had driven him out, he echoed Prophet Yusuf (AS): “No blame upon you today. Go, for you are free.”',
    ],
    lesson: 'Forgiving someone when you finally hold the upper hand reflects pure prophetic strength.',
    quiz: [
      {
        question: 'How did the Prophet (ﷺ) look entering victorious Makkah?',
        options: ['Proud and fierce', 'Deeply humble with head bowed in thanks', 'Shouting orders', 'Avoiding the Ka‘bah'],
        correctIndex: 1,
        explanation: 'He thanked Allah humbly instead of boasting.',
      },
      {
        question: 'What decision did he make about his former enemies?',
        options: ['General forgiveness and freedom', 'Heavy taxes only', 'Exile to the desert', 'Imprisonment'],
        correctIndex: 0,
        explanation: 'Mercy won hearts across the entire Arabian peninsula.',
      },
    ],
  },
  {
    id: 'm12-farewell',
    title: 'A Final Reminder of Dignity',
    stage: '10 AH · Farewell Sermon',
    scene: 'desert_sunset',
    body: [
      'Before over 100,000 listeners on the plain of Arafat, Prophet Muhammad (ﷺ) left humanity a crystal-clear parting gift: protect every person’s life, property, and honor; treat spouses with kindness; and remember no race or lineage makes one human better than another.',
      'Only Taqwa (love and mindfulness of Allah) and good character raise a soul.',
    ],
    lesson: 'Live gently, honor people’s dignity, and leave behind a legacy of goodness.',
    quiz: [
      {
        question: 'What alone makes one person more honored than another before Allah?',
        options: ['Skin color', 'Wealth', 'Taqwa (piety) and good deeds', 'Language'],
        correctIndex: 2,
        explanation: 'The Farewell Sermon proclaimed universal human equality.',
      },
      {
        question: 'What two guides did the Prophet (ﷺ) leave behind for us?',
        options: ['Silver and land', 'The Quran and his Sunnah', 'Poetry and maps', 'Castles and towers'],
        correctIndex: 1,
        explanation: 'Holding fast to the Book of Allah and the Sunnah keeps us guided.',
      },
    ],
  },
];
