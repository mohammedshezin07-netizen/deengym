import type { StoryScene } from '../components/StoryIllustration';

export interface StoryQuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ProphetChapter {
  heading: string;
  body: string;
}

export interface ProphetStory {
  id: string;
  name: string;
  title: string;
  era: string;
  quranRef: string;
  scene: StoryScene;
  chapters: ProphetChapter[];
  lessons: string[];
  quiz: StoryQuizQuestion[];
}

export const PROPHET_STORIES: ProphetStory[] = [
  {
    id: 'adam',
    name: 'Adam (AS)',
    title: 'The First Human & The Door of Tawbah',
    era: 'Beginning of Humanity',
    quranRef: 'Surah Al-Baqarah (2), Surah Al-A‘raf (7)',
    scene: 'moon_stars',
    chapters: [
      {
        heading: 'Creation & Honor',
        body: 'Allah created Adam (AS) from clay and breathed life into him as the first human being and a steward on earth. Allah taught Adam the names of all things—honoring people with the gift of learning—and asked the angels to bow in respect.',
      },
      {
        heading: 'The Mistake & Humble Return',
        body: 'Every angel obeyed except Iblis, who let pride blind him. Later, when Iblis tricked Adam and Hawwa into tasting from the one forbidden tree, they did not make excuses or blame others. They turned straight back to Allah with humble hearts and asked for mercy.',
      },
      {
        heading: 'A Fresh Start on Earth',
        body: 'Allah forgave them and sent their family to earth with a loving promise: whoever follows His guidance will have no fear and no grief. Humanity’s very first mistake became our very first lesson in sincere Tawbah.',
      },
    ],
    lessons: [
      'Pride turns a mistake into ruin; humility turns a mistake into mercy.',
      'Own your mistake quickly and ask Allah for forgiveness without blaming others.',
    ],
    quiz: [
      {
        question: 'Why did Iblis refuse to bow to Adam (AS)?',
        options: ['He did not hear', 'Pride and feeling superior', 'He forgot', 'He was afraid'],
        correctIndex: 1,
        explanation: 'Iblis proudly claimed fire was better than clay.',
      },
      {
        question: 'What did Adam and Hawwa do after slipping?',
        options: ['Blamed each other', 'Hid forever', 'Asked Allah for forgiveness sincerely', 'Gave up hope'],
        correctIndex: 2,
        explanation: 'They immediately admitted their wrong and begged for Allah’s mercy.',
      },
      {
        question: 'What promise did Allah give Adam’s family on earth?',
        options: ['Whoever follows His guidance has no fear or grief', 'No more prophets would come', 'Life would have zero tests', 'Only kings are forgiven'],
        correctIndex: 0,
        explanation: 'Surah Al-Baqarah (2:38) promises peace for those who follow guidance.',
      },
    ],
  },
  {
    id: 'idris',
    name: 'Idris (AS)',
    title: 'Truthful, Patient & First to Write',
    era: 'Early Generations',
    quranRef: 'Surah Maryam (19:56-57), Surah Al-Anbiya (21:85)',
    scene: 'open_book',
    chapters: [
      {
        heading: 'A Man of Truth',
        body: 'Idris (AS) was one of the earliest prophets after Adam (AS). The Quran honors him directly with two simple, powerful descriptions: he was deeply truthful (siddiq) and steadfast in patience.',
      },
      {
        heading: 'A Teacher of Wisdom',
        body: 'Idris (AS) encouraged people to worship Allah alone, keep their promises, and live fairly. Early Islamic history remembers him as a teacher who used the pen to share knowledge, reminding us that learning and honesty always walk together.',
      },
      {
        heading: 'Raised to a High Place',
        body: 'Because of his sincere devotion and truthfulness, Allah honored Idris (AS) and raised him to a high station—a gentle reminder that quiet faithfulness never goes unnoticed by Allah.',
      },
    ],
    lessons: [
      'Honesty and patience are among the highest marks of character.',
      'Good knowledge shared with others lasts long after we are gone.',
    ],
    quiz: [
      {
        question: 'Which qualities does the Quran highlight about Idris (AS)?',
        options: ['Wealth and fame', 'Truthfulness and patience', 'Speed in battle', 'Building palaces'],
        correctIndex: 1,
        explanation: 'Surah Maryam (19:56) calls him truthful and a prophet; Surah Al-Anbiya praises his patience.',
      },
      {
        question: 'What did Allah do to honor Idris (AS)?',
        options: ['Raised him to a high station', 'Made him rule Rome', 'Gave him a talking bird', 'Built a dam for him'],
        correctIndex: 0,
        explanation: 'Surah Maryam (19:57) says Allah raised him to a high place.',
      },
      {
        question: 'What daily habit matches Idris’s example?',
        options: ['Seeking knowledge and speaking the truth', 'Ignoring promises', 'Showing off', 'Avoiding learning'],
        correctIndex: 0,
        explanation: 'Truthfulness, patience, and sharing beneficial knowledge honor Allah.',
      },
    ],
  },
  {
    id: 'nuh',
    name: 'Nuh (AS)',
    title: '950 Years of Unshaken Patience',
    era: 'Early Generations',
    quranRef: 'Surah Nuh (71), Surah Hud (11)',
    scene: 'ark_waves',
    chapters: [
      {
        heading: 'Calling Day and Night',
        body: 'When people drifted into idol worship, Allah sent Nuh (AS) to gently bring them back. For 950 years, Nuh spoke to them day and night, publicly and privately. Most mocked him, yet he never stopped caring or obeying Allah.',
      },
      {
        heading: 'Building the Ark',
        body: 'Allah told Nuh to build a giant wooden ark far from the ocean. Crowds laughed as he hammered each plank, but Nuh trusted Allah’s plan completely.',
      },
      {
        heading: 'The Flood & Mercy',
        body: 'When rain poured and water rose from the earth, Nuh brought the believers and pairs of animals safely aboard. Even then, he begged his son with love to join them—teaching us that faith is every person’s own choice.',
      },
    ],
    lessons: [
      'Success in doing good is about staying sincere, not counting how many applaud you.',
      'Keep working calmly even when people laugh at your obedience.',
    ],
    quiz: [
      {
        question: 'How long did Nuh (AS) call his people?',
        options: ['40 years', '120 years', '500 years', '950 years'],
        correctIndex: 3,
        explanation: 'Surah Al-‘Ankabut (29:14) mentions 950 years.',
      },
      {
        question: 'Why did people laugh while Nuh built the Ark?',
        options: ['It was painted blue', 'It was built on dry land far from water', 'It had no door', 'It was tiny'],
        correctIndex: 1,
        explanation: 'They could not imagine a flood reaching dry land.',
      },
      {
        question: 'What did Nuh’s son teach us?',
        options: ['Faith comes from personal choice, not just family name', 'Wood cannot float', 'Prayers never matter', 'Animals cannot swim'],
        correctIndex: 0,
        explanation: 'Even inside a prophet’s home, each soul must choose belief.',
      },
    ],
  },
  {
    id: 'hud',
    name: 'Hud (AS)',
    title: 'Humility Against Giant Pride',
    era: 'Ancient Southern Arabia (‘Ad)',
    quranRef: 'Surah Hud (11:50-60), Surah Ash-Shu‘ara (26)',
    scene: 'desert_sunset',
    chapters: [
      {
        heading: 'The Powerful People of ‘Ad',
        body: 'The people of ‘Ad were tall, strong, and famous for building towering pillars and grand palaces across the desert. Because of their wealth and power, they grew arrogant and asked, “Who is stronger than us?”',
      },
      {
        heading: 'Hud’s Simple Message',
        body: 'Allah sent Hud (AS), one of their own brothers, to remind them that every ounce of strength came from Allah alone. He asked for no money or praise—only that they be grateful and ask forgiveness.',
      },
      {
        heading: 'The Wind of Warning',
        body: 'They rejected him stubbornly, so Allah sent a fierce roaring wind that humbled their mighty city while saving Hud (AS) and the small band of believers in complete safety.',
      },
    ],
    lessons: [
      'Strength, talent, and success are gifts from Allah—never reasons to look down on others.',
      'True security comes from humility and gratitude, not concrete and status.',
    ],
    quiz: [
      {
        question: 'What weakness trapped the people of ‘Ad?',
        options: ['Laziness', 'Extreme pride in their strength and palaces', 'Shyness', 'Poverty'],
        correctIndex: 1,
        explanation: 'They boasted no one was stronger than them.',
      },
      {
        question: 'What did Hud (AS) ask in payment for teaching them?',
        options: ['Half their gold', 'A palace', 'Nothing—his reward was from Allah', '100 camels'],
        correctIndex: 2,
        explanation: 'All prophets taught solely for Allah’s sake without charging wealth.',
      },
      {
        question: 'How did Allah humble the arrogant city of ‘Ad?',
        options: ['A fierce screaming wind', 'An icy winter', 'A swarm of bees', 'A drought only'],
        correctIndex: 0,
        explanation: 'Surah Al-Haqqah describes a roaring violent wind while saving the believers.',
      },
    ],
  },
  {
    id: 'salih',
    name: 'Salih (AS)',
    title: 'The Sign of the Camel',
    era: 'Al-Hijr (Thamud)',
    quranRef: 'Surah Al-A‘raf (7:73-79), Surah Ash-Shu‘ara (26)',
    scene: 'desert_sunset',
    chapters: [
      {
        heading: 'Homes Carved into Mountains',
        body: 'After ‘Ad came Thamud—skilled builders who carved stunning homes right into rocky mountainsides. Yet like before, comfort made them forget their Creator and oppress the weak.',
      },
      {
        heading: 'A Clear Miracle',
        body: 'Salih (AS) called them to worship Allah and be kind. They demanded a miracle, so Allah brought forth a unique she-camel as a test: share the water fairly—one day for the camel, one day for the town—and never harm her.',
      },
      {
        heading: 'Cruelty & Consequence',
        body: 'Instead of honoring the sign, a reckless group harmed the camel out of arrogance. Allah saved Salih (AS) and those who believed, while a mighty blast silenced the stubborn town.',
      },
    ],
    lessons: [
      'Kindness to animals and fairness in sharing resources are part of faith.',
      'Never ask Allah for proof unless you are humble enough to obey it.',
    ],
    quiz: [
      {
        question: 'What were the people of Thamud famous for building?',
        options: ['Wooden bridges', 'Homes carved into mountains', 'Glass towers', 'Floating rafts'],
        correctIndex: 1,
        explanation: 'Thamud carved grand dwellings directly into solid rock hills.',
      },
      {
        question: 'What fair rule came with the miraculous she-camel?',
        options: ['She drank all water forever', 'Sharing water days fairly and never harming her', 'Hiding her in a cave', 'Trading her for gold'],
        correctIndex: 1,
        explanation: 'She was a clear test of justice, obedience, and mercy toward animals.',
      },
      {
        question: 'Who did Allah save when punishment struck Thamud?',
        options: ['Only the richest builders', 'Salih (AS) and the believers', 'The group who harmed the camel', 'Nobody'],
        correctIndex: 1,
        explanation: 'Allah always rescues His prophets and faithful followers.',
      },
    ],
  },
  {
    id: 'ibrahim',
    name: 'Ibrahim (AS)',
    title: 'Friend of Allah & Father of Tawhid',
    era: 'Babylon, Palestine & Makkah',
    quranRef: 'Surah Ibrahim (14), Surah Al-Anbiya (21)',
    scene: 'makkah_hills',
    chapters: [
      {
        heading: 'The Fire Turned Cool',
        body: 'Young Ibrahim (AS) noticed stars, moon, and sun all fade away—so only the eternal Creator deserves worship. When leaders threw him into a roaring fire, he trusted Allah fully, and Allah commanded the fire to become coolness and peace.',
      },
      {
        heading: 'Building the Ka‘bah',
        body: 'After passing mighty tests with calm surrender, Ibrahim and his son Ismail (AS) raised the foundations of the Ka‘bah in Makkah, praying sincerely that Allah accept their work and bless their descendants with guidance.',
      },
    ],
    lessons: [
      'When Allah is with you, even a blazing fire cannot harm you.',
      'Work humbly and keep making dua for the generations after you.',
    ],
    quiz: [
      {
        question: 'What happened inside the fire prepared for Ibrahim (AS)?',
        options: ['He jumped out fast', 'Allah made it cool and peaceful', 'Snow fell immediately', 'Birds put it out'],
        correctIndex: 1,
        explanation: 'Surah Al-Anbiya (21:69) confirms Allah made the fire coolness and safety.',
      },
      {
        question: 'Who helped Ibrahim (AS) raise the Ka‘bah?',
        options: ['Ismail (AS)', 'Yusuf (AS)', 'Musa (AS)', 'Harun (AS)'],
        correctIndex: 0,
        explanation: 'Ibrahim and Ismail (AS) raised its foundations together.',
      },
      {
        question: 'What special title did Allah honor Ibrahim (AS) with?',
        options: ['Khalilullah (Close Friend of Allah)', 'Sayfullah', 'Al-Faruq', 'As-Siddiq'],
        correctIndex: 0,
        explanation: 'Surah An-Nisa (4:125) mentions Allah took Ibrahim as an intimate friend.',
      },
    ],
  },
  {
    id: 'ismail',
    name: 'Ismail (AS)',
    title: 'Trust, Sacrifice & Zamzam',
    era: 'Ancient Makkah',
    quranRef: 'Surah As-Saffat (37:102-107), Surah Ibrahim (14:37)',
    scene: 'desert_sunset',
    chapters: [
      {
        heading: 'The Miracle of Zamzam',
        body: 'As a baby in the dry valley of Makkah with his mother Hajar, Ismail (AS) cried from thirst. Hajar ran with hope between Safa and Marwah seven times—and Allah caused the spring of Zamzam to burst forth right beneath baby Ismail’s heels, sustaining Makkah to this very day.',
      },
      {
        heading: 'Young Boy of Extraordinary Trust',
        body: 'When Ibrahim (AS) told teenage Ismail of his dream commanding a sacrifice, Ismail answered calmly, “Father, do as you are commanded; you will find me patient.” Seeing their total sincerity, Allah sent a ram to replace the sacrifice.',
      },
      {
        heading: 'Keeping Promises',
        body: 'Ismail (AS) helped rebuild the Ka‘bah and is praised in Surah Maryam for always keeping his promises and caring deeply about prayer and charity in his home.',
      },
    ],
    lessons: [
      'Do your effort honestly—like Hajar running between Safa and Marwah—and Allah sends Zamzam.',
      'Keeping promises builds unshakeable trust in your character.',
    ],
    quiz: [
      {
        question: 'Which blessed spring appeared near baby Ismail (AS)?',
        options: ['Zamzam', 'Nile', 'Euphrates', 'Kawthar'],
        correctIndex: 0,
        explanation: 'Allah answered Hajar’s trust and effort with the spring of Zamzam.',
      },
      {
        question: 'How did Ismail (AS) reply when told of Ibrahim’s dream?',
        options: ['He ran away', 'He said “Do as you are commanded; you will find me patient”', 'He argued angrily', 'He refused to speak'],
        correctIndex: 1,
        explanation: 'His calm faith in Surah As-Saffat (37:102) became timeless.',
      },
      {
        question: 'Which trait does Surah Maryam praise Ismail (AS) for?',
        options: ['Being true to his promises', 'Winning chess games', 'Trading spices', 'Carving stone'],
        correctIndex: 0,
        explanation: 'Surah Maryam (19:54) calls him true to his promise.',
      },
    ],
  },
  {
    id: 'yaqub',
    name: 'Yaqub (AS)',
    title: 'Sabr Jamil — Beautiful Patience',
    era: 'Canaan & Egypt',
    quranRef: 'Surah Yusuf (12)',
    scene: 'lantern_cave',
    chapters: [
      {
        heading: 'A Father’s Heavy Loss',
        body: 'Yaqub (AS) loved his son Yusuf deeply. When his older sons returned claiming a wolf had taken Yusuf, Yaqub felt deep grief—yet refused to spiral into despair or bitterness. He chose Sabr Jamil: beautiful patience.',
      },
      {
        heading: 'Complaining Only to Allah',
        body: 'Years later, when he also lost Binyamin and wept until his eyes turned white, he reminded his family: “I only complain of my suffering and grief to Allah.” He never stopped hoping for Allah’s relief.',
      },
      {
        heading: 'Reunion Filled with Mercy',
        body: 'At long last, Yusuf’s shirt restored Yaqub’s sight and the entire family reunited peacefully in Egypt—and Yaqub forgave his sons, praying to Allah for their pardon.',
      },
    ],
    lessons: [
      'Beautiful patience does not mean hiding tears; it means never losing hope in Allah.',
      'Pour your heaviest complaints directly to Allah in private.',
    ],
    quiz: [
      {
        question: 'What does “Sabr Jamil” mean?',
        options: ['Never feeling sad', 'Beautiful patience—grieving honestly while trusting Allah', 'Ignoring family', 'Pretending nothing happened'],
        correctIndex: 1,
        explanation: 'Yaqub cried openly yet never complained bitterly against Allah.',
      },
      {
        question: 'To whom did Yaqub (AS) say he directed his grief?',
        options: ['His neighbors', 'The king', 'Only to Allah', 'Travelers'],
        correctIndex: 2,
        explanation: 'Surah Yusuf (12:86): “I only complain of my suffering and grief to Allah.”',
      },
      {
        question: 'What reminded Yaqub never to despair?',
        options: ['His sons’ advice', 'Certainty in Allah’s relief and mercy', 'Wealth in Canaan', 'A dream about rain'],
        correctIndex: 1,
        explanation: 'He told his sons never to despair of Allah’s mercy.',
      },
    ],
  },
  {
    id: 'yusuf',
    name: 'Yusuf (AS)',
    title: 'From Dark Well to Forgiving Leader',
    era: 'Ancient Canaan & Egypt',
    quranRef: 'Surah Yusuf (12)',
    scene: 'olive_tree',
    chapters: [
      {
        heading: 'Integrity Behind Closed Doors',
        body: 'Betrayed by jealous brothers and thrown into a dark well, young Yusuf (AS) ended up in Egypt. When tempted privately behind locked doors, he refused out of loyalty to Allah and accepted prison rather than sin.',
      },
      {
        heading: 'Excellence & Forgiveness',
        body: 'Known for kindness inside prison, Yusuf was later cleared and appointed leader to save Egypt through seven years of famine. When his repentant brothers stood helpless before him, he forgave them instantly without a single taunt.',
      },
    ],
    lessons: [
      'Guarding your character in private builds a strength nothing can break.',
      'Forgiving when you have the power to punish is true greatness.',
    ],
    quiz: [
      {
        question: 'What did Yusuf choose instead of sinning behind locked doors?',
        options: ['Wealth', 'Prison', 'Running to Babylon', 'Hiding gold'],
        correctIndex: 1,
        explanation: 'He protected his conscience above comfort and freedom.',
      },
      {
        question: 'How did Yusuf treat his brothers when they repented?',
        options: ['Forgave them completely', 'Jailed them', 'Sent them away hungry', 'Fined them'],
        correctIndex: 0,
        explanation: 'He said there was no blame upon them that day.',
      },
      {
        question: 'What role did Yusuf hold in Egypt?',
        options: ['Treasurer & protector of grain supplies', 'Ship captain', 'Mason', 'Poet'],
        correctIndex: 0,
        explanation: 'His wise planning saved nations during seven years of drought.',
      },
    ],
  },
  {
    id: 'ayyub',
    name: 'Ayyub (AS)',
    title: 'Gratitude Through Long Illness',
    era: 'Ancient Levant',
    quranRef: 'Surah Al-Anbiya (21:83-84), Surah Sad (38:41-44)',
    scene: 'olive_tree',
    chapters: [
      {
        heading: 'From Abundance to Deep Test',
        body: 'Ayyub (AS) was blessed with health, family, and wealth—and stayed deeply grateful. Then, over many long years, he lost his wealth, his children, and suffered a severe illness until almost everyone drifted away except his loyal wife.',
      },
      {
        heading: 'The Gentlest Dua',
        body: 'Even after years of pain, Ayyub never spoke harshly about Allah. His dua was breathtaking in its humility: “Indeed, harm has touched me, and You are the Most Merciful of the merciful.”',
      },
      {
        heading: 'Cool Healing Water',
        body: 'Allah answered immediately—commanding him to strike the earth for a cool spring to wash and drink from. His health was restored, his family renewed, and his patience honored forever.',
      },
    ],
    lessons: [
      'A painful season does not mean Allah has forgotten you.',
      'Gentle humility in dua carries immense weight.',
    ],
    quiz: [
      {
        question: 'How did Ayyub (AS) word his famous dua during illness?',
        options: ['He demanded an apology', '“Harm has touched me, and You are the Most Merciful of the merciful.”', 'He refused to pray', 'He asked for revenge'],
        correctIndex: 1,
        explanation: 'Surah Al-Anbiya (21:83) captures his unmatched politeness toward Allah.',
      },
      {
        question: 'How did Allah begin healing Ayyub (AS)?',
        options: ['With a cool spring to wash and drink from', 'With a golden ring', 'With a palace', 'With a long sea trip'],
        correctIndex: 0,
        explanation: 'Surah Sad (38:42) mentions the cool spring for bathing and drinking.',
      },
      {
        question: 'Who stayed loyally by Ayyub’s side through his trial?',
        options: ['His rich neighbors', 'His faithful wife', 'The king', 'Strangers'],
        correctIndex: 1,
        explanation: 'His wife cared for him patiently throughout the long hardship.',
      },
    ],
  },
  {
    id: 'musa',
    name: 'Musa (AS)',
    title: 'Deliverance & The Sea Split',
    era: 'Ancient Egypt & Sinai',
    quranRef: 'Surah Taha (20), Surah Ash-Shu‘ara (26)',
    scene: 'ark_waves',
    chapters: [
      {
        heading: 'Safe in the River',
        body: 'Placed in a small basket on the Nile to escape Pharaoh’s cruelty, infant Musa (AS) was raised safely inside Pharaoh’s own palace. Later, Allah spoke directly to Musa and sent him with his brother Harun (AS) to speak gently to the tyrant.',
      },
      {
        heading: 'A Path Through the Sea',
        body: 'When trapped between the crashing sea and Pharaoh’s army, Musa proclaimed with calm certainty: “My Lord is with me; He will guide me.” Allah parted the sea into dry paths, rescuing the believers.',
      },
    ],
    lessons: [
      'When no door seems open, Allah creates a path straight through the sea.',
      'Speak gently even when standing firm for justice.',
    ],
    quiz: [
      {
        question: 'Who helped Musa (AS) deliver the message to Pharaoh?',
        options: ['Harun (AS)', 'Dawud (AS)', 'Yunus (AS)', 'Lut (AS)'],
        correctIndex: 0,
        explanation: 'His brother Harun (AS) stood right beside him.',
      },
      {
        question: 'How did Allah tell Musa to speak to Pharaoh?',
        options: ['With gentle speech', 'By shouting', 'Through riddles', 'In anger'],
        correctIndex: 0,
        explanation: 'Gentle words leave space for a heart to reflect.',
      },
      {
        question: 'What saved the believers at the edge of the sea?',
        options: ['Ships appeared', 'Allah parted the sea into dry paths', 'Pharaoh turned back early', 'A bridge fell'],
        correctIndex: 1,
        explanation: 'Musa struck the water by Allah’s command and the sea split.',
      },
    ],
  },
  {
    id: 'dawud',
    name: 'Dawud (AS)',
    title: 'Sweet Remembrance & Fair Justice',
    era: 'Ancient Palestine',
    quranRef: 'Surah Sad (38:17-26), Surah Saba (34:10)',
    scene: 'makkah_hills',
    chapters: [
      {
        heading: 'Courage & Wisdom',
        body: 'Young Dawud (AS) defeated the giant Goliath by Allah’s help, showing courage does not depend on size. Later Allah blessed him with prophethood, kingship, and the Psalms (Zabur).',
      },
      {
        heading: 'Mountains Joining in Praise',
        body: 'Dawud’s voice praising Allah was so pure that mountains and birds echoed glorification alongside him. Allah softened iron in his hands so he earned his own living honestly making protective armor.',
      },
    ],
    lessons: [
      'Even a king should stay humble, earn honestly, and judge fairly.',
      'Sincere remembrance (dhikr) fills the whole world around you with peace.',
    ],
    quiz: [
      {
        question: 'Which scripture was revealed to Dawud (AS)?',
        options: ['Torah', 'Zabur (Psalms)', 'Injil', 'Quran'],
        correctIndex: 1,
        explanation: 'Allah revealed the Zabur to Prophet Dawud (AS).',
      },
      {
        question: 'What echoed praise of Allah together with Dawud (AS)?',
        options: ['Mountains and birds', 'Fish only', 'Clouds only', 'Desert stones'],
        correctIndex: 0,
        explanation: 'Surah Sad (38:18-19) describes mountains and birds joining his glorification.',
      },
      {
        question: 'What skill did Allah grant Dawud (AS) for honest work?',
        options: ['Softening iron to make coats of mail', 'Glass blowing', 'Sailing', 'Painting'],
        correctIndex: 0,
        explanation: 'Iron became malleable in his hands (Surah Saba 34:10).',
      },
    ],
  },
  {
    id: 'sulayman',
    name: 'Sulayman (AS)',
    title: 'Gratitude in Great Power',
    era: 'Ancient Jerusalem',
    quranRef: 'Surah An-Naml (27), Surah Saba (34)',
    scene: 'olive_tree',
    chapters: [
      {
        heading: 'An Unmatched Kingdom',
        body: 'Son of Dawud (AS), Sulayman (AS) was granted a kingdom unlike any other—command over wind, understanding the language of birds and ants, and deep judicial wisdom.',
      },
      {
        heading: 'Smiling at a Tiny Ant',
        body: 'When marching with a massive army, Sulayman overheard one tiny ant warning her colony to enter their homes so they would not be crushed. Instead of feeling grand, he smiled warmly and thanked Allah for His blessings.',
      },
    ],
    lessons: [
      'True greatness pays attention even to the smallest creatures.',
      'Every blessing is a test of gratitude: “This is from the favor of my Lord.”',
    ],
    quiz: [
      {
        question: 'Which small creature’s voice made Sulayman (AS) smile and make dua?',
        options: ['A beetle', 'An ant', 'A frog', 'A butterfly'],
        correctIndex: 1,
        explanation: 'Surah An-Naml (27:18-19) records him smiling at the ant and thanking Allah.',
      },
      {
        question: 'What did Sulayman say when given marvelous blessings?',
        options: ['“I earned this alone”', '“This is from the favor of my Lord to test whether I am grateful”', '“Give me more gold”', '“No one compares to me”'],
        correctIndex: 1,
        explanation: 'He immediately credited Allah with humble gratitude (27:40).',
      },
      {
        question: 'Who was Sulayman’s father?',
        options: ['Musa (AS)', 'Dawud (AS)', 'Zakariyya (AS)', 'Ibrahim (AS)'],
        correctIndex: 1,
        explanation: 'Sulayman (AS) inherited prophethood and wisdom from Dawud (AS).',
      },
    ],
  },
  {
    id: 'yunus',
    name: 'Yunus (AS)',
    title: 'Hope in the Deepest Darkness',
    era: 'Nineveh (Ancient Iraq)',
    quranRef: 'Surah Al-Anbiya (21:87-88)',
    scene: 'ark_waves',
    chapters: [
      {
        heading: 'Inside the Three Darknesses',
        body: 'After leaving Nineveh prematurely, Yunus (AS) was cast from a storm-tossed ship and swallowed alive by a great whale—surrounded by the darkness of night, ocean, and the whale.',
      },
      {
        heading: 'The Call That Saved Him',
        body: 'He never gave up hope. Glorifying Allah and humbly admitting his mistake, he cried out—and Allah brought him safely ashore while forgiving the entire repentant city he had left behind.',
      },
    ],
    lessons: [
      'No darkness is too deep for a sincere cry to Allah to be heard.',
      'Never give up on Allah’s mercy for yourself or others.',
    ],
    quiz: [
      {
        question: 'Where did Yunus (AS) call out his famous dua?',
        options: ['A mountain peak', 'The belly of a whale beneath the sea at night', 'A desert well', 'A cave'],
        correctIndex: 1,
        explanation: 'Surah Al-Anbiya (21:87) describes the three layers of darkness.',
      },
      {
        question: 'What happened to the people of Nineveh?',
        options: ['They repented and were forgiven', 'They vanished', 'They built a ship', 'They moved south'],
        correctIndex: 0,
        explanation: 'Their sincere repentance saved over 100,000 people.',
      },
      {
        question: 'What did Yunus (AS) combine inside his dua?',
        options: ['Glorifying Allah and humbly admitting his wrong', 'Complaints', 'Silence', 'Blaming sailors'],
        correctIndex: 0,
        explanation: 'That combination opens doors of relief.',
      },
    ],
  },
  {
    id: 'zakariyya',
    name: 'Zakariyya (AS)',
    title: 'Never Too Late for Dua',
    era: '1st Century Palestine',
    quranRef: 'Surah Maryam (19:2-15), Surah Al-Imran (3)',
    scene: 'lantern_cave',
    chapters: [
      {
        heading: 'A Quiet Whisper in Old Age',
        body: 'Zakariyya (AS) had grown old with gray hair and weak bones, and he and his wife had never had a child. Seeing how Allah provided fresh fruit out of season to Maryam (AS) whom he cared for, hope blossomed in his heart.',
      },
      {
        heading: 'The Gift of Yahya (AS)',
        body: 'He prayed softly in secret: “My Lord, I have never been unblessed in my prayers to You.” Allah answered warmly and blessed them with Yahya (AS)—a tender, wise, dutiful son.',
      },
    ],
    lessons: [
      'No dream is too late or too impossible when you ask the Creator of miracles.',
      'Seeing goodness in others should spark hope and dua, never jealousy.',
    ],
    quiz: [
      {
        question: 'What inspired Zakariyya (AS) to make dua for a child in old age?',
        options: ['A friend’s dare', 'Seeing Allah provide miraculous food to Maryam (AS)', 'Finding gold', 'A royal decree'],
        correctIndex: 1,
        explanation: 'He realized the One who provides out of season can grant a child anytime.',
      },
      {
        question: 'What son did Allah bless Zakariyya (AS) with?',
        options: ['Isa (AS)', 'Yahya (AS)', 'Ismail (AS)', 'Yusuf (AS)'],
        correctIndex: 1,
        explanation: 'Allah gave him Yahya (AS) as an answer to his secret prayer.',
      },
      {
        question: 'How did Zakariyya (AS) call upon Allah?',
        options: ['Softly and sincerely in secret', 'Shouting in markets', 'Writing complaints', 'Only on Sundays'],
        correctIndex: 0,
        explanation: 'Surah Maryam (19:3) describes his quiet, secret call.',
      },
    ],
  },
  {
    id: 'isa',
    name: 'Isa (AS)',
    title: 'Miracle of Mercy & Pure Devotion',
    era: '1st Century Palestine',
    quranRef: 'Surah Maryam (19), Surah Al-Ma’idah (5)',
    scene: 'olive_tree',
    chapters: [
      {
        heading: 'Words from the Cradle',
        body: 'Born miraculously without a father to the pure and devoted Maryam (AS), baby Isa spoke from the cradle to defend his mother’s honor, declaring clearly: “Indeed, I am the servant of Allah.”',
      },
      {
        heading: 'Healing with Humility',
        body: 'By Allah’s permission, Isa healed the blind and lepers and gave life to the dead—always reminding people every blessing comes from Allah alone. When enemies plotted against him, Allah protected him and raised him up.',
      },
    ],
    lessons: [
      'Humility and kindness toward the weak reflect true closeness to Allah.',
      'Every gift or talent we carry exists only by Allah’s permission.',
    ],
    quiz: [
      {
        question: 'What did baby Isa (AS) first say from the cradle?',
        options: ['“I am the servant of Allah.”', '“Bring me a throne.”', '“Build a wall.”', '“I am a trader.”'],
        correctIndex: 0,
        explanation: 'Surah Maryam (19:30) records his humble declaration.',
      },
      {
        question: 'By whose leave did Isa (AS) perform miracles?',
        options: ['His own alone', 'By Allah’s permission', 'By stars', 'By medicine'],
        correctIndex: 1,
        explanation: 'Every miracle was strictly by Allah’s permission.',
      },
      {
        question: 'How did Allah protect Isa (AS) from plots against his life?',
        options: ['Raised him up to Himself', 'Sent him to Egypt', 'Built a castle', 'Froze the sea'],
        correctIndex: 0,
        explanation: 'Surah An-Nisa (4:158) affirms Allah raised him up.',
      },
    ],
  },
  {
    id: 'muhammad',
    name: 'Muhammad (ﷺ)',
    title: 'Mercy to the Worlds (Overview)',
    era: '570 – 632 CE',
    quranRef: 'Surah Al-Anbiya (21:107)',
    scene: 'makkah_hills',
    chapters: [
      {
        heading: 'A Light in Makkah & Madinah',
        body: 'Known before prophethood as Al-Sadiq Al-Amin (the Truthful and Trustworthy), Prophet Muhammad (ﷺ) spent 23 years teaching mercy, honesty, worship of One God, and dignity for every human being.',
      },
      {
        heading: 'Explore the Full Collection',
        body: 'Tap into the dedicated Prophet Muhammad (ﷺ) Storybook Collection right inside this tab to read 12 heartwarming, detailed stories covering his childhood, kindness, patience in Ta’if, Cave Thawr, brotherhood, Badr, Conquest of Makkah, and Farewell Sermon.',
      },
    ],
    lessons: [
      'Good character wins hearts long before big speeches do.',
      'Hold fast to mercy when tested and forgiveness when victorious.',
    ],
    quiz: [
      {
        question: 'What was Muhammad (ﷺ) known as even before prophethood?',
        options: ['Al-Sadiq Al-Amin', 'Al-Faruq', 'Sayfullah', 'Al-Mansur'],
        correctIndex: 0,
        explanation: 'Everyone in Makkah trusted his honesty and character.',
      },
      {
        question: 'How many years did the Quran descend upon him?',
        options: ['5 years', '10 years', '23 years', '40 years'],
        correctIndex: 2,
        explanation: 'Over 13 years in Makkah and 10 years in Madinah.',
      },
      {
        question: 'How does the Quran describe his mission to all worlds?',
        options: ['A mercy to the worlds', 'A strict king', 'Only for traders', 'Only for one tribe'],
        correctIndex: 0,
        explanation: 'Surah Al-Anbiya (21:107): “We sent you only as a mercy to the worlds.”',
      },
    ],
  },
];
