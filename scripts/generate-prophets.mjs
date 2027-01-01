import fs from 'node:fs';
import path from 'node:path';
import {
  MIN_EPISODE_WORDS,
  PROPHETS_DIR,
  VALID_SCENES,
  countEpisodeWords,
  validateEpisode,
  validateProphet,
} from './validate-prophets.mjs';

const API_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODELS = ['gemini-3.1-flash-lite', 'gemini-3-flash-preview', 'gemini-4-hydrogen'];
const REQUEST_TIMEOUT_MS = 120_000;
const INTER_CALL_DELAY_MS = 2000;
const MAX_EPISODE_RETRIES = 5;
const MAX_HTTP_RETRIES = 3;
const INDEX_PATH = path.join(PROPHETS_DIR, 'index.json');
const SCENES_ARRAY = Array.from(VALID_SCENES);

const PROPHETS_SPECS = [
  {
    number: 1,
    slug: 'adam',
    name: 'Adam (AS)',
    arabicName: 'آدَمُ',
    title: 'Father of Humanity',
    era: 'The Beginning',
    isUluAlAzm: false,
    coverScene: 'olive_tree',
    summary: 'From the honoring of humanity above the angels to repentance, mercy, and the first family on earth.',
    episodes: [
      { title: 'Creation & Honoring Above the Angels', scene: 'olive_tree', refs: ['2:30-34', '15:28-33', '38:71-76'], focus: 'Allah announcing the khalifah, angels asking with curiosity, teaching Adam all the names, honoring Adam, the command to prostrate, and Iblis refusing out of arrogance.' },
      { title: "Life in Jannah & Iblis's Deception", scene: 'moon_stars', refs: ['2:35-36', '7:19-22', '20:115-121'], focus: 'Creation of Hawwa, peaceful dwelling in Paradise, the single boundary of the forbidden tree, Iblis whispering false promises as a sincere advisor, human forgetfulness, and realizing their mistake.' },
      { title: 'Descent to Earth & The Words of Repentance', scene: 'desert_sunset', refs: ['2:37-39', '7:23-25', '20:122-123'], focus: 'The key contrast between Iblis and Adam: arrogance vs humility; Allah teaching Adam the words of tawbah (7:23), acceptance of forgiveness, and beginning life on earth with promise of guidance.' },
      { title: 'Habil & Qabil and the Legacy of Humanity', scene: 'makkah_hills', refs: ['5:27-32', '7:26-27'], focus: 'The two sons, the accepted and rejected sacrifices, jealousy turning into tragedy, the crow teaching Qabil how to bury his brother, the sanctity of a single human life, and Adam’s enduring legacy.' },
    ],
  },
  {
    number: 2,
    slug: 'idris',
    name: 'Idris (AS)',
    arabicName: 'إِدْرِيسُ',
    title: 'Man of Truth & Devotion',
    era: 'Early Generations',
    isUluAlAzm: false,
    coverScene: 'open_book',
    summary: 'A truthful Prophet honored with an exalted station for his quiet sincerity, wisdom, and worship.',
    episodes: [
      { title: 'Wisdom, Devotion & Calling His People', scene: 'open_book', refs: ['19:56-57', '21:85-86'], focus: 'Early humanity drifting from monotheism, authentic Tafsir context of Idris (AS) as Siddiq (man of truth) and Nabi, calling people with gentle steadfastness, discipline in worship, and devotion to learning.' },
      { title: 'The Exalted Station & Lessons from Authentic Tafsir', scene: 'moon_stars', refs: ['19:56-57', '21:85-86'], focus: 'Understanding "We raised him to a high station" in mainstream Tafsir (Ibn Kathir), being included among the patient and righteous, brief mentions in Sahih al-Bukhari (Mi’raj greeting), and how quiet truthfulness elevates a believer.' },
    ],
  },
  {
    number: 3,
    slug: 'nuh',
    name: 'Nuh (AS)',
    arabicName: 'نُوحٌ',
    title: 'The Patient Caller',
    era: 'Ancient Mesopotamia',
    isUluAlAzm: true,
    coverScene: 'ark_waves',
    summary: 'Nine hundred and fifty years of tireless invitation, building the Ark on dry land, and trusting Allah through rising waves.',
    episodes: [
      { title: "950 Years of Tireless Da'wah", scene: 'desert_sunset', refs: ['29:14', '71:1-14', '11:25-31'], focus: 'How righteous ancestors were gradually turned into idols (Wadd, Suwa, Yaghuth, Ya’uq, Nasr), Nuh calling day and night, secretly and openly, using mercy, logic, and signs in creation.' },
      { title: 'Mockery & Building the Ark', scene: 'olive_tree', refs: ['11:36-40', '23:26-29', '54:9-15'], focus: 'Rejection by the arrogant elite, Allah’s command to build the Ark under His watchful eyes, leaders passing by and mocking Nuh, his calm reply, and gathering believers and pairs of animals.' },
      { title: 'The Great Flood & The Painful Call to His Son', scene: 'ark_waves', refs: ['11:41-43', '54:11-14'], focus: 'Heavens opening and springs gushing, boarding in the name of Allah, waves like mountains, Nuh’s heartbreaking cry to his son ("O my son, embark with us"), and the tragic choice of clinging to a mountain.' },
      { title: 'Resting on Mount Judi', scene: 'ark_waves', refs: ['11:44-48', '23:29'], focus: 'The iconic command "O earth, swallow your water, and O sky, withhold," the Ark settling safely on Mount Judi, Nuh pleading for his son, Allah’s gentle correction about true spiritual family, and Nuh’s instant repentance.' },
      { title: 'A New Beginning & Gratitude', scene: 'olive_tree', refs: ['11:48', '17:3', '37:75-82'], focus: 'Stepping onto peaceful land blessed by Allah, Nuh remembered as "a grateful servant" (17:3), greeting of peace across generations, and lessons on never measuring success by applause.' },
    ],
  },
  {
    number: 4,
    slug: 'hud',
    name: 'Hud (AS)',
    arabicName: 'هُودٌ',
    title: "Warner to 'Ad",
    era: 'Ancient Arabia (Al-Ahqaf)',
    isUluAlAzm: false,
    coverScene: 'desert_sunset',
    summary: 'Standing fearless before the mighty giants of ‘Ad who boasted, “Who is stronger than us in power?”',
    episodes: [
      { title: "The Mighty Civilization of 'Ad & Their Arrogance", scene: 'desert_sunset', refs: ['89:6-8', '26:123-135', '41:15'], focus: 'The monumental architecture of Iram with lofty pillars, unmatched physical strength and wealth after Nuh, pride blinding their hearts, and building monuments purely for vanity.' },
      { title: "Hud's Fearless Warning & Rejection", scene: 'makkah_hills', refs: ['7:65-71', '11:50-57'], focus: 'Hud calling his own kinsmen with dignity, asking zero worldly wage, reminding them of Allah’s blessings, their insult calling him foolish, and his iconic trust in Allah against all their plots.' },
      { title: 'The Furious Wind & Deliverance of the Believers', scene: 'desert_sunset', refs: ['46:21-25', '69:6-8', '11:58-60'], focus: 'The drought and approaching dark cloud they mistook for rain, the howling barren wind lasting seven nights and eight days, hollow palm trunks left behind, and Allah’s mercy rescuing Hud and the believers.' },
    ],
  },
  {
    number: 5,
    slug: 'salih',
    name: 'Salih (AS)',
    arabicName: 'صَالِحٌ',
    title: 'Prophet of Thamud',
    era: 'Al-Hijr (Northern Arabia)',
    isUluAlAzm: false,
    coverScene: 'makkah_hills',
    summary: 'A miraculous she-camel sent as a living test of mercy and justice to the stone-carvers of Thamud.',
    episodes: [
      { title: 'The Rock-Carvers of Thamud', scene: 'makkah_hills', refs: ['7:73-75', '26:141-152', '89:9'], focus: 'Thamud succeeding ‘Ad, carving breathtaking homes inside mountains, lush gardens and springs, forgetting gratitude and following reckless leaders instead of wise counsel.' },
      { title: 'The Miracle of the She-Camel & The Test', scene: 'desert_sunset', refs: ['7:73', '11:64', '26:154-156', '91:11-14'], focus: 'The people demanding a concrete sign, the miraculous she-camel emerging as Allah’s sign, the clear sharing arrangement of water days, and warning not to harm her.' },
      { title: 'The Conspiracy, The Three-Day Warning & The Blast', scene: 'lantern_cave', refs: ['11:65-68', '27:45-53', '91:12-15'], focus: 'The nine plotters ham-stringing the camel out of arrogance and plotting against Salih’s family, the chilling three-day countdown, Salih’s sorrowful farewell to his people, and the thunderous blast leaving Thamud silent.' },
    ],
  },
  {
    number: 6,
    slug: 'ibrahim',
    name: 'Ibrahim (AS)',
    arabicName: 'إِبْرَاهِيمُ',
    title: 'Khalilullah — Friend of Allah',
    era: 'Ur, Babylon, Canaan & Makkah',
    isUluAlAzm: true,
    coverScene: 'moon_stars',
    summary: 'A seeker of truth who stood as an entire nation alone, walked through fire unharmed, and raised the Sacred House.',
    episodes: [
      { title: 'Searching for the Truth & Questioning Idols', scene: 'moon_stars', refs: ['6:74-83', '19:41-48'], focus: 'Growing up in an idol-making household, deep reflection under star, moon, and sun ("I do not love those that set"), turning completely to the Creator, and speaking gently with his father Azar.' },
      { title: 'Breaking the Idols & Facing Nimrod', scene: 'desert_sunset', refs: ['21:51-67', '2:258'], focus: 'Smashing the silent statues leaving the largest intact to expose hypocrisy, the logical triumph ("Ask them if they can speak"), and silencing the tyrant Nimrod with the rising sun argument.' },
      { title: 'The Cool and Peaceful Fire', scene: 'lantern_cave', refs: ['21:68-71', '29:24'], focus: 'Fueling the massive blaze, Ibrahim’s total trust ("Hasbunallahu wa ni’mal wakeel"), Allah’s miraculous decree ("O fire, be coolness and safety"), and walking out unharmed.' },
      { title: 'Hijrah, Hajar & The Miracle of Zamzam', scene: 'makkah_hills', refs: ['14:35-37', '37:99-101'], focus: 'Migrating for Allah’s sake, leaving Hajar and infant Ismail in the barren valley of Bakkah, Hajar’s fearless question ("Did Allah command you?"), running between Safa and Marwah, and Zamzam gushing forth.' },
      { title: 'The Great Test of Sacrificing Ismail', scene: 'desert_sunset', refs: ['37:102-111'], focus: 'The clear dream of sacrifice, father consulting son with respect, Ismail’s breathtaking submission ("You will find me patient"), total surrender of both hearts, and Allah’s merciful ransom.' },
      { title: "Raising the Foundations of the Ka'bah", scene: 'makkah_hills', refs: ['2:125-129', '22:26-27'], focus: 'Father and son lifting stones side by side, their humble du’a for acceptance ("Rabbana taqabbal minna"), praying for a Messenger from their descendants (Muhammad ﷺ), and announcing the Hajj.' },
      { title: 'The Angelic Guests & Eternal Legacy of Khalilullah', scene: 'olive_tree', refs: ['11:69-76', '51:24-30', '16:120-123'], focus: 'Hospitality toward unknown guests with a roasted calf, glad tidings of Ishaq and Ya’qub to Sarah (AS), Ibrahim called an "Ummah" in himself, and his eternal legacy across every Salah.' },
    ],
  },
  {
    number: 7,
    slug: 'lut',
    name: 'Lut (AS)',
    arabicName: 'لُوطٌ',
    title: 'Voice of Moral Courage',
    era: 'Sodom (Dead Sea Region)',
    isUluAlAzm: false,
    coverScene: 'makkah_hills',
    summary: 'Standing with pure dignity and moral courage in a city engulfed by corruption and shamelessness.',
    episodes: [
      { title: 'Standing Alone Against Corruption in Sodom', scene: 'desert_sunset', refs: ['7:80-82', '26:160-169', '29:28-30'], focus: 'Nephew of Ibrahim (AS) sent to Sodom, widespread open immorality, highway robbery, mocking Lut for wanting purity ("Expel them, they are people who keep themselves pure"), and his loneliness in truth.' },
      { title: 'The Angelic Guests & The Night of Tension', scene: 'lantern_cave', refs: ['11:77-81', '15:61-71'], focus: 'Handsome angelic guests arriving, Lut’s acute distress trying to shield them with honor, the townspeople rushing to his door, Lut wishing for strong support, and the angels revealing their true mission.' },
      { title: 'The Dawn Punishment & Lessons in Moral Courage', scene: 'makkah_hills', refs: ['11:81-83', '15:72-77', '54:33-39'], focus: 'Leaving before dawn without looking back, the tragic choice of Lut’s wife siding with disbelief, the city turned upside down and rained with stones, and standing firm even when everyone else normalizes wrong.' },
    ],
  },
  {
    number: 8,
    slug: 'ismail',
    name: 'Ismail (AS)',
    arabicName: 'إِسْمَاعِيلُ',
    title: 'True to His Promise',
    era: 'Makkah',
    isUluAlAzm: false,
    coverScene: 'makkah_hills',
    summary: 'Raised in the desert valley of Makkah, remembered by Allah as deeply truthful, obedient, and devoted to prayer.',
    episodes: [
      { title: 'Childhood in the Barren Valley & Zamzam', scene: 'desert_sunset', refs: ['14:37', '2:125'], focus: 'Miraculous survival by Zamzam water, tribe of Jurhum settling in Makkah with Hajar’s permission, learning fluent Arabic, growing up honest and loved, and honoring his resilient mother.' },
      { title: 'Ultimate Submission in the Great Sacrifice', scene: 'makkah_hills', refs: ['37:102-107'], focus: 'Seeing the sacrifice test through Ismail’s young eyes: utter trust in Allah, comforting his father rather than complaining, teaching humanity the meaning of Islam (surrender).' },
      { title: "Raising the Ka'bah & Being True to His Promise", scene: 'open_book', refs: ['19:54-55', '2:127', '21:85'], focus: 'Building the Ka’bah with Ibrahim (AS), Quranic praise "Sadiq al-Wa’d" (true to his promise), instructing his household in Salah and Zakah, and being the blessed forefather of Prophet Muhammad (ﷺ).' },
    ],
  },
  {
    number: 9,
    slug: 'ishaq',
    name: 'Ishaq (AS)',
    arabicName: 'إِسْحَاقُ',
    title: 'The Blessed Glad Tidings',
    era: 'Canaan (Palestine)',
    isUluAlAzm: false,
    coverScene: 'olive_tree',
    summary: 'Born as a joyful miracle to Ibrahim and Sarah in their old age, anchoring a blessed line of Prophets.',
    episodes: [
      { title: 'The Miraculous Glad Tidings in Old Age', scene: 'olive_tree', refs: ['11:71-73', '37:112-113', '51:28-30'], focus: 'The angels bringing news of Ishaq and beyond him Ya’qub, Sarah’s astonished laughter and gentle humility, recognizing that nothing is difficult for Allah’s decree.' },
      { title: 'Character, Prophethood & The Blessed Lineage in Authentic Tafsir', scene: 'open_book', refs: ['21:72-73', '38:45-47', '6:84'], focus: 'Authentic Tafsir picture of Ishaq as a Prophet of righteous action, strength in worship, deep insight, and gratitude — guiding people by Allah’s command and raising Ya’qub (AS) in faith.' },
    ],
  },
  {
    number: 10,
    slug: 'yaqub',
    name: "Ya'qub (AS)",
    arabicName: 'يَعْقُوبُ',
    title: 'Master of Beautiful Patience',
    era: 'Canaan & Egypt',
    isUluAlAzm: false,
    coverScene: 'moon_stars',
    summary: 'Through decades of silence, sorrow, and fading eyesight, he never once stopped expecting mercy from Allah.',
    episodes: [
      { title: "A Father's Wisdom & Yusuf's Dream", scene: 'moon_stars', refs: ['12:4-10', '2:132-133'], focus: 'Ya’qub (Israel) listening attentively to young Yusuf’s dream, warning wisely against jealousy rather than shaming his sons, and his lifelong counsel to die as believers.' },
      { title: 'The Bloodstained Shirt & Sabr Jamil', scene: 'desert_sunset', refs: ['12:11-18'], focus: 'The brothers’ reluctant plea to take Yusuf, returning at night weeping with a false-stained untorn shirt, Ya’qub’s famous cry "Sabrun Jamil" (beautiful patience without complaining to creation).' },
      { title: 'Years of Silent Grief & Unbroken Hope in Allah', scene: 'lantern_cave', refs: ['12:63-68', '12:80-87'], focus: 'Sending the brothers to Egypt for grain, losing Binyamin too, turning white-eyed with grief yet never losing hope: "I only complain of my suffering and grief to Allah — never despair of Allah’s mercy."' },
      { title: 'The Scent of the Shirt & Emotional Reunion in Egypt', scene: 'olive_tree', refs: ['12:93-100'], focus: 'Sensing Yusuf’s scent miles away, sight miraculously restored when the shirt touched his face, forgiving his remorseful sons ("I will ask forgiveness for you from my Lord"), and embracing Yusuf in Egypt.' },
    ],
  },
  {
    number: 11,
    slug: 'yusuf',
    name: 'Yusuf (AS)',
    arabicName: 'يُوسُفُ',
    title: 'The Best of Stories',
    era: 'Canaan & Ancient Egypt',
    isUluAlAzm: false,
    coverScene: 'moon_stars',
    summary: 'From the bottom of a dark well to a prison cell and finally the treasury of Egypt — a timeless epic of purity and forgiveness.',
    episodes: [
      { title: 'The Dream & The Betrayal at the Well', scene: 'moon_stars', refs: ['12:1-18'], focus: 'Eleven stars, the sun, and moon bowing in a dream, brothers plotting out of envy, tossing Yusuf into a dark well, and Allah reassuring his terrified young heart that he would one day tell them of this.' },
      { title: 'Sold in Egypt & Growing in Integrity', scene: 'desert_sunset', refs: ['12:19-22'], focus: 'Found by a water-drawer of a caravan, sold cheaply in Egypt’s market, bought by the Aziz who ordered his wife to honor him, and growing into wisdom, beauty, and noble character.' },
      { title: 'The Severe Test & Choosing Prison Over Sin', scene: 'lantern_cave', refs: ['12:23-35'], focus: 'Locked doors and temptation from a powerful woman, Yusuf’s instant refuge ("Ma’adhAllah"), running toward the door, the shirt torn from behind proving innocence, and choosing prison over compromise.' },
      { title: "Prison Da'wah & Interpreting the Two Dreams", scene: 'lantern_cave', refs: ['12:36-42'], focus: 'Kindness and reputation for goodness (Muhsinin) behind bars, answering the cupbearer and baker’s dreams while gently inviting them to Tawhid first, and the years waiting patiently after being forgotten.' },
      { title: "The King's Dream & Rising to Leadership", scene: 'open_book', refs: ['12:43-57'], focus: 'Seven fat and seven lean cows, Yusuf interpreting with brilliant foresight for Egypt’s famine, refusing freedom until his innocence is publicly cleared, and requesting responsibility over the storehouses.' },
      { title: "The Brothers' Return & The Strategy of the Cup", scene: 'desert_sunset', refs: ['12:58-82'], focus: 'Famine bringing the brothers unrecognized before Yusuf, hosting them honorably, returning for Binyamin, the gentle secret revealed to Binyamin, and placing the royal measure cup in his bag.' },
      { title: 'Forgiveness, Reunion & Gratitude', scene: 'olive_tree', refs: ['12:88-101'], focus: 'The dramatic reveal ("Do you know what you did to Yusuf?"), breathtaking mercy ("No blame upon you today"), sending his shirt to Ya’qub, prostration of respect, and Yusuf’s moving closing du’a.' },
    ],
  },
  {
    number: 12,
    slug: 'shuayb',
    name: "Shu'ayb (AS)",
    arabicName: 'شُعَيْبٌ',
    title: 'The Orator of the Prophets',
    era: 'Madyan (North-West Arabia)',
    isUluAlAzm: false,
    coverScene: 'desert_sunset',
    summary: 'Known for eloquent, compassionate speech, defending honesty in every scale and marketplace.',
    episodes: [
      { title: 'The Orator of the Prophets in Madyan', scene: 'olive_tree', refs: ['7:85', '11:84', '26:176-180'], focus: 'The fertile trade crossroads of Madyan, Shu’ayb’s warm persuasive eloquence calling his people to worship Allah alone while linking faith directly to everyday fairness.' },
      { title: 'Calling for Honest Trade & Economic Justice', scene: 'open_book', refs: ['11:84-93', '7:85-89'], focus: 'Exposing cheating in weights and measures, highway intimidation, leaders mocking his Salah ("Does your prayer command you to leave our money practices?"), and his gentle reply: "I only intend reform as much as I am able."' },
      { title: 'Rejection & The Day of the Shadow', scene: 'desert_sunset', refs: ['7:90-93', '11:94-95', '26:189'], focus: 'Threatening to expel Shu’ayb, his calm plea to Allah to judge in truth, intense heat followed by a deceptive dark cloud (Yawm al-Zullah), the trembling roar, and deliverance of the faithful.' },
    ],
  },
  {
    number: 13,
    slug: 'ayyub',
    name: 'Ayyub (AS)',
    arabicName: 'أَيُّوبُ',
    title: 'Beacon of Steadfast Patience',
    era: 'Levant (Hauran)',
    isUluAlAzm: false,
    coverScene: 'olive_tree',
    summary: 'Losing wealth, health, and children — yet holding onto gratitude and gentle humility until complete healing arrived.',
    episodes: [
      { title: 'Gratitude in Abundance & The Beginning of the Trial', scene: 'olive_tree', refs: ['21:83', '38:41'], focus: 'Ayyub’s abundant blessings, generosity to orphans and travelers, then sudden consecutive tests stripping away wealth, livelihood, family, and health.' },
      { title: 'Years of Patience, Loss & Unshakable Faith', scene: 'lantern_cave', refs: ['38:41-44', '21:83'], focus: 'Years enduring illness without bitterness, his devoted wife’s unwavering loyalty (authentic Sahih context without weak folklore), refusing to complain against Allah’s wisdom.' },
      { title: 'The Humble Dua & Complete Restoration', scene: 'ark_waves', refs: ['21:83-84', '38:42-44'], focus: 'His extraordinarily polite du’a ("Adversity has touched me, and You are the Most Merciful"), striking the ground for cool healing water, restoring family doubled in mercy, and keeping his oath gently with a bundle of grass.' },
    ],
  },
  {
    number: 14,
    slug: 'dhulkifl',
    name: 'Dhul-Kifl (AS)',
    arabicName: 'ذُو الْكِفْلِ',
    title: 'Keeper of Sacred Promises',
    era: 'Ancient Levant',
    isUluAlAzm: false,
    coverScene: 'open_book',
    summary: 'Honored alongside Ismail and Idris among the steadfast righteous who ruled by fairness and kept their word.',
    episodes: [
      { title: 'Steadfastness, Keeping Promises & Controlling Anger', scene: 'open_book', refs: ['21:85-86', '38:48'], focus: 'The meaning of "Dhul-Kifl" in mainstream Tafsir (the one who took on a heavy responsibility and fulfilled it faithfully), fasting by day, praying by night, judging fairly, and mastering anger.' },
      { title: 'His Station Among the Patient & Lessons from Authentic Tafsir', scene: 'olive_tree', refs: ['21:85-86', '38:48'], focus: 'Why Allah groups Dhul-Kifl among "the chosen" and "the patient," staying cautious against unverified stories while drawing deeply grounded lessons on keeping promises and self-control in daily life.' },
    ],
  },
  {
    number: 15,
    slug: 'musa',
    name: 'Musa (AS)',
    arabicName: 'مُوسَىٰ',
    title: 'Kalimullah — Who Spoke with Allah',
    era: 'Egypt, Madyan & Sinai',
    isUluAlAzm: true,
    coverScene: 'ark_waves',
    summary: 'The most frequently mentioned Prophet in the Quran — raised in Pharaoh’s palace, freeing a nation, and speaking directly with Allah.',
    episodes: [
      { title: "Birth Under Tyranny & The Basket in the Nile", scene: 'ark_waves', refs: ['28:1-13', '20:37-40'], focus: 'Pharaoh oppressing Bani Israel and slaughtering newborn sons, Allah inspiring Musa’s mother to place him in the river with promise of return, Asiyah’s merciful heart adopting him, and his sister tracing him safely back to his mother’s arms.' },
      { title: "Growing Up in Pharaoh's Palace & Exile to Madyan", scene: 'desert_sunset', refs: ['28:14-28'], focus: 'Growing strong and wise, the accidental fatal blow defending an oppressed man, instant sincere repentance, warning from a believing man to flee, traveling barefoot in du’a to Madyan, helping the two sisters at the well, and the honorable contract.' },
      { title: 'Years in Madyan & The Fire at Mount Tur', scene: 'lantern_cave', refs: ['20:9-36', '28:29-35'], focus: 'Ten calm years learning shepherding and patience, walking through a cold night seeing fire on Mount Tur, hearing Allah’s direct voice ("Indeed, I am Allah"), the miracles of the staff and glowing white hand, and Musa’s timeless du’a (Rabbi ishrah li sadri).' },
      { title: 'Returning to Confront Pharaoh', scene: 'makkah_hills', refs: ['20:42-56', '26:16-31'], focus: 'Entering the grand court with Harun (AS), Allah’s command to speak gently (Qawlan Layyinan), asking freedom for Bani Israel, Pharaoh asking "Who is the Lord of the worlds?", and Musa’s clear unforgettable answer.' },
      { title: 'The Contest with the Magicians', scene: 'desert_sunset', refs: ['7:109-126', '20:57-73', '26:38-51'], focus: 'Festival day showdown before all Egypt, ropes and staffs appearing to move, Musa comforted ("Do not fear"), his staff swallowing their illusions, the magicians falling instantly in prostration, and their fearless faith facing Pharaoh’s threats.' },
      { title: 'The Nine Signs & Plagues of Egypt', scene: 'ark_waves', refs: ['7:130-136', '17:101'], focus: 'Years of drought and floods, locusts, lice, frogs, and blood — Pharaoh repeatedly begging Musa to pray for relief, only to break every promise the moment ease returned, teaching the danger of stubborn hearts.' },
      { title: 'The Night Exodus & Parting of the Red Sea', scene: 'ark_waves', refs: ['26:52-68', '10:90-92', '20:77-80'], focus: 'Marching quietly at night, cornered between raging sea and charging army, people panicking ("We are caught!"), Musa’s unwavering cry ("No! My Lord is with me"), striking the sea into towering walls, crossing safely, and Pharaoh’s late repentance.' },
      { title: 'Mount Sinai, The Tablets & The Golden Calf', scene: 'makkah_hills', refs: ['7:142-154', '20:83-98'], focus: 'Forty nights fasting on Mount Sinai, asking to see Allah and the mountain crumbling into dust, receiving the Tablets of Torah, returning to find Al-Samiri’s golden calf test, confrontation with Harun, and seeking forgiveness for his people.' },
      { title: 'The Journey with Al-Khidr & Humility in Knowledge', scene: 'ark_waves', refs: ['18:60-82'], focus: 'Setting out to the junction of two seas with Joshua, meeting Al-Khidr, the three mysterious events (scuttling the boat, the boy, rebuilding the wall), patience tested, and learning that Allah’s hidden wisdom reaches far beyond what eyes see.' },
      { title: 'Wandering in the Desert & Final Legacy', scene: 'desert_sunset', refs: ['5:20-26', '2:53-61', '2:67-71'], focus: 'Reluctance to enter the Sacred Land, forty years in the wilderness nourished by manna, quail, and twelve springs, Musa’s deep loyalty to Bani Israel, and his honored final meeting with Prophet Muhammad (ﷺ) during the Mi’raj.' },
    ],
  },
  {
    number: 16,
    slug: 'harun',
    name: 'Harun (AS)',
    arabicName: 'هَارُونُ',
    title: 'The Eloquent Partner',
    era: 'Egypt & Sinai',
    isUluAlAzm: false,
    coverScene: 'open_book',
    summary: 'Gifted with gentle, clear speech and appointed by Allah as a prophet directly alongside his brother Musa (AS).',
    episodes: [
      { title: "Chosen as Musa's Eloquent Partner", scene: 'open_book', refs: ['20:29-36', '19:53', '28:34-35'], focus: 'Musa praying for his brother Harun out of love without jealousy, Allah granting Prophethood to Harun as a pure gift of mercy, and the beauty of loyal brotherhood in serving Allah.' },
      { title: 'Standing Before Pharaoh', scene: 'desert_sunset', refs: ['20:42-48', '26:13-16'], focus: 'Walking side by side into tyranny without flinching, embodying quiet strength, supporting Musa with gentle clarity, and sharing every trial of the Exodus.' },
      { title: 'Peacemaker & Protector During the Golden Calf Trial', scene: 'makkah_hills', refs: ['7:150-151', '20:90-94'], focus: 'Harun warning the people kindly not to be misled, choosing unity over civil war until Musa returned, Musa apologizing and praying for both of them ("Forgive me and my brother"), and honoring Harun’s dignified patience.' },
    ],
  },
  {
    number: 17,
    slug: 'dawud',
    name: 'Dawud (AS)',
    arabicName: 'دَاوُودُ',
    title: 'The Prophet-King',
    era: 'Ancient Jerusalem',
    isUluAlAzm: false,
    coverScene: 'makkah_hills',
    summary: 'A young believer who toppled Goliath, received the Psalms (Zabur), and sang praises echoed by mountains and birds.',
    episodes: [
      { title: 'Facing Jalut/Goliath as a Young Believer', scene: 'makkah_hills', refs: ['2:249-251'], focus: 'The river test dividing the committed from the hesitant, Talut’s army standing firm with patience, young Dawud stepping out and defeating Jalut by Allah’s will, proving faith outweighs armor.' },
      { title: 'The Zabur & The Miracles of Mountains and Iron', scene: 'olive_tree', refs: ['21:79-80', '34:10-11', '38:17-20'], focus: 'Receiving the Zabur with a breathtaking voice, mountains and birds echoing Allah’s praise in chorus with him, and iron softening in his hands to craft protective armor with his own labor.' },
      { title: 'Just Kingship, Worship & Fasting', scene: 'open_book', refs: ['38:26', '2:251'], focus: 'Eating only from the work of his own hands despite ruling a kingdom, the Sunnah praise of Dawud’s fasting (every other day) and night prayer, and governing purely by truth rather than personal desire.' },
      { title: 'Wisdom in Judgment & Repentance', scene: 'lantern_cave', refs: ['38:21-25', '21:78'], focus: 'The sheep-and-field judgment taught alongside young Sulayman, the test of the two disputants climbing the chamber wall, Dawud instantly realizing the lesson and falling in humble prostration and repentance (Awwab).' },
    ],
  },
  {
    number: 18,
    slug: 'sulayman',
    name: 'Sulayman (AS)',
    arabicName: 'سُلَيْمَانُ',
    title: 'King of Wisdom & Gratitude',
    era: 'Ancient Jerusalem',
    isUluAlAzm: false,
    coverScene: 'olive_tree',
    summary: 'Commanding wind, birds, and jinn — yet smiling softly at a tiny ant and attributing every blessing solely to Allah.',
    episodes: [
      { title: 'Inheriting Wisdom & The Kingdom of Wind and Jinn', scene: 'open_book', refs: ['27:15-16', '38:30-40', '21:81-82'], focus: 'Praying for an unmatched kingdom used solely in gratitude, taught the speech of birds, commanding gentle winds and jinn, and staying humble with "This is from the favor of my Lord."' },
      { title: 'The Valley of the Ants & Humility', scene: 'olive_tree', refs: ['27:17-19'], focus: 'Marching armies of humans, jinn, and birds halting to spare tiny ants, Sulayman smiling at the ant’s warning and instantly turning in du’a asking Allah to keep him grateful.' },
      { title: 'The Hoopoe & The Letter to Queen Bilqis', scene: 'desert_sunset', refs: ['27:20-35'], focus: 'Noticing even one absent small bird (Al-Hudhud), its stunning report of Saba worshiping the sun, dispatching the dignified letter ("In the name of Allah, the Most Merciful"), and Bilqis’s wise council.' },
      { title: "The Throne of Saba & Bilqis's Acceptance of Islam", scene: 'makkah_hills', refs: ['27:36-44'], focus: 'Rejecting bribes with honor, the throne brought in the blink of an eye ("This is to test whether I am grateful"), the crystal palace floor illusion, and Queen Bilqis humbly submitting to Allah.' },
      { title: 'Gratitude, The Trial & His Passing', scene: 'lantern_cave', refs: ['34:12-14', '38:31-35'], focus: 'The incident of the fine horses distracted briefly past prayer and choosing Allah over worldly beauty, his peaceful passing leaning on his staff showing that only Allah knows the unseen.' },
    ],
  },
  {
    number: 19,
    slug: 'ilyas',
    name: 'Ilyas (AS)',
    arabicName: 'إِلْيَاسُ',
    title: 'Defender of Pure Tawhid',
    era: 'Baalbek (Levant)',
    isUluAlAzm: false,
    coverScene: 'makkah_hills',
    summary: 'Calling a stubborn city away from worshiping the false idol Ba’l back to the Best of Creators.',
    episodes: [
      { title: "Calling His People Back from Worshiping Ba'l", scene: 'makkah_hills', refs: ['37:123-126'], focus: 'The people of Baalbek abandoning pure faith for the golden idol Ba’l, Ilyas pleading earnestly ("Will you not fear Allah? Will you call upon Ba’l and leave the Best of Creators?").' },
      { title: 'Persistence Against Stubborn Rejection', scene: 'desert_sunset', refs: ['37:127-128'], focus: 'Rejection, opposition, and loneliness described across mainstream Tafsir, never compromising Tawhid, staying sincere among the "chosen servants" (Al-Mukhlasin).' },
      { title: 'Steadfastness & Remembrance in the Quran', scene: 'open_book', refs: ['37:129-132', '6:85'], focus: 'Allah honoring Ilyas with lasting peace ("Salamun ala Ilyasin"), counted among the righteous alongside Zakariyya, Yahya, and Isa, and lessons in staying pure against cultural pressure.' },
    ],
  },
  {
    number: 20,
    slug: 'alyasa',
    name: 'Al-Yasa (AS)',
    arabicName: 'الْيَسَعُ',
    title: 'Bearer of the Torch',
    era: 'Ancient Levant',
    isUluAlAzm: false,
    coverScene: 'olive_tree',
    summary: 'Faithfully continuing the call of Ilyas (AS) and honored among the very best chosen servants of Allah.',
    episodes: [
      { title: 'Carrying the Torch of Guidance After Ilyas', scene: 'olive_tree', refs: ['6:86', '38:48'], focus: 'Taking up the prophetic mission faithfully after Ilyas (AS), authentic Tafsir insights into guiding Bani Israel patiently with consistency, keeping the flame of Tawhid alive across generations.' },
      { title: 'Standing Among the Chosen & Lessons from Authentic Tafsir', scene: 'open_book', refs: ['6:86', '38:48'], focus: 'Honored alongside Ismail, Yunus, and Lut as "preferred above the worlds" and "among the best" (min al-akhyar), lessons on humble continuation of good work started by others.' },
    ],
  },
  {
    number: 21,
    slug: 'yunus',
    name: 'Yunus (AS)',
    arabicName: 'يُونُسُ',
    title: 'Dhun-Nun — Prophet of Mercy',
    era: 'Nineveh (Ancient Iraq)',
    isUluAlAzm: false,
    coverScene: 'ark_waves',
    summary: 'From the belly of a whale beneath three layers of darkness rose one of the greatest prayers of repentance ever spoken.',
    episodes: [
      { title: 'Calling Nineveh & Leaving in Frustration', scene: 'desert_sunset', refs: ['21:87', '37:139-140', '10:98'], focus: 'Preaching tirelessly to the great city of Nineveh, frustration over stubborn disbelief, departing before receiving Allah’s explicit command, and rushing toward a loaded ship.' },
      { title: 'The Stormy Ship & Casting Lots', scene: 'ark_waves', refs: ['37:140-142'], focus: 'The heavy ship struck by a violent storm, casting lots to lighten the load, Yunus’s name drawn repeatedly, leaping bravely into the dark sea, and swallowed alive by a giant fish without harm.' },
      { title: 'Inside the Three Darknesses & The Dua of Repentance', scene: 'moon_stars', refs: ['21:87-88'], focus: 'Darkness of night, darkness of the deep ocean, darkness inside the whale — his breathtaking cry: "La ilaha illa Anta, Subhanaka, inni kuntu minaz-zalimin" — and Allah responding instantly to save him.' },
      { title: 'Deliverance, The Gourd Tree & The Repentant City', scene: 'olive_tree', refs: ['37:145-148', '10:98', '68:48-50'], focus: 'Cast gently onto the shore weak and frail, Allah growing a soothing gourd plant (yaqtin) for shade and nourishment, returning to Nineveh where over 100,000 people miraculously believed and repented together.' },
    ],
  },
  {
    number: 22,
    slug: 'zakariyya',
    name: 'Zakariyya (AS)',
    arabicName: 'زَكَرِيَّا',
    title: 'Voice of Whispered Hope',
    era: 'Jerusalem',
    isUluAlAzm: false,
    coverScene: 'lantern_cave',
    summary: 'An aging, white-haired servant who saw winter fruit in summer and whispered a hopeful prayer no human could answer.',
    episodes: [
      { title: 'Caretaker of Maryam & Witnessing Out-of-Season Provision', scene: 'olive_tree', refs: ['3:35-37'], focus: 'Hanna’s pure vow dedicating her child to Masjid al-Aqsa, casting pens in the river to entrust young Maryam to Zakariyya, entering her sanctuary to find out-of-season fruit, and Maryam’s pure answer: "It is from Allah."' },
      { title: 'The Whispered Dua in Old Age', scene: 'lantern_cave', refs: ['19:2-6', '3:38', '21:89-90'], focus: 'A heart stirred with gentle hope ("My bones have weakened and my head shines gray, yet I have never been unblessed in calling upon You"), whispering in secret without embarrassment for a righteous heir.' },
      { title: 'The Glad Tidings of Yahya & The Sign of Silence', scene: 'moon_stars', refs: ['19:7-11', '3:39-41'], focus: 'Angels announcing a son named Yahya — a name never given before — awe at the miracle, three nights of sacred silence communicating by gestures while glorifying Allah morning and evening.' },
    ],
  },
  {
    number: 23,
    slug: 'yahya',
    name: 'Yahya (AS)',
    arabicName: 'يَحْيَىٰ',
    title: 'The Tender & Pure',
    era: 'Jerusalem & Jordan',
    isUluAlAzm: false,
    coverScene: 'ark_waves',
    summary: 'Given wisdom even as a child, known for compassion, purity, humility, and devotion to his aging parents.',
    episodes: [
      { title: 'Given Wisdom, Tenderness & Purity from Childhood', scene: 'open_book', refs: ['19:12-13'], focus: 'The stirring command "O Yahya, hold fast to the Scripture," growing up wise, joyful in study rather than frivolous games, blessed with hanan (tender compassion) and zakah (pure heart).' },
      { title: 'Devotion, Humility & Calling to Truth', scene: 'olive_tree', refs: ['19:13-15', '3:39'], focus: 'Deeply dutiful to his elderly parents, never arrogant or harsh, weeping out of awe of Allah, preaching sincerity and living with simplicity in the wilderness.' },
      { title: 'Courageous Stand & Honored Legacy', scene: 'lantern_cave', refs: ['19:15', '6:85'], focus: 'Affirming truth without flinching before worldly authority, Allah’s threefold greeting of peace upon the day he was born, the day he dies, and the day he is raised alive, and his timeless purity.' },
    ],
  },
  {
    number: 24,
    slug: 'isa',
    name: 'Isa (AS)',
    arabicName: 'عِيسَىٰ',
    title: 'Spirit & Word from Allah',
    era: 'Palestine (Bethlehem & Nazareth)',
    isUluAlAzm: true,
    coverScene: 'olive_tree',
    summary: 'Born miraculously to the noble Maryam, speaking from the cradle, healing with Allah’s permission, and calling purely to the One God.',
    episodes: [
      { title: "Maryam's Devotion & The Miraculous Birth", scene: 'moon_stars', refs: ['19:16-28', '3:42-47'], focus: 'Maryam (AS) honored above all women of the worlds, Angel Jibril bringing glad tidings of a pure son, her stunned dignity, retreating beneath the dry date palm in pain, Allah calming her with a flowing stream and ripe fresh dates.' },
      { title: 'Speaking from the Cradle & Childhood', scene: 'olive_tree', refs: ['19:29-34', '3:48-49'], focus: 'Returning calmly carrying her newborn, facing suspicion in dignified silence, pointing to the cradle, and infant Isa’s astonishing first speech defending his mother and proclaiming pure servitude to Allah.' },
      { title: 'Miracles of Healing & Calling Bani Israel', scene: 'ark_waves', refs: ['3:49-51', '5:110'], focus: 'Receiving the Injil with guidance and light, shaping clay into a bird, healing the blind and leper, reviving the dead — always reminding everyone it was solely "bi-idhnillah" (by Allah’s permission).' },
      { title: 'The Disciples & The Table Spread from Heaven', scene: 'open_book', refs: ['3:52-53', '5:111-115'], focus: 'Asking "Who are my helpers for Allah?", the Hawariyyun responding boldly, their plea for the heavenly table (Al-Ma’idah) to reassure their hearts, and Isa’s humble prayer for mercy and provision.' },
      { title: 'The Plot & Allah Raising Him', scene: 'moon_stars', refs: ['4:157-159', '3:54-55'], focus: 'Growing hostility and conspiracy against Isa, Allah’s clear clarification of what truly happened ("They did not kill him nor crucify him; rather Allah raised him to Himself"), protecting His Messenger with honor.' },
      { title: 'Mercy, Truth & Clarifying His Message in the Quran', scene: 'lantern_cave', refs: ['5:116-118', '19:35-36'], focus: 'The moving dialogue on Judgment Day where Isa speaks with breathtaking humility and mercy ("If You punish them, they are Your servants; if You forgive them, You are the Almighty, the Wise"), and honoring his true message of Tawhid.' },
    ],
  },
  {
    number: 25,
    slug: 'muhammad',
    name: 'Muhammad (SAW)',
    arabicName: 'مُحَمَّدٌ ﷺ',
    title: 'Seal of the Prophets & Mercy to the Worlds',
    era: '570 – 632 CE · Makkah & Madinah',
    isUluAlAzm: true,
    coverScene: 'makkah_hills',
    summary: 'The complete 16-episode storybook life of Prophet Muhammad ﷺ — from orphanhood in Makkah to mercy at its conquest and the timeless Farewell Sermon.',
    episodes: [
      { title: 'The Year of the Elephant, Blessed Birth & Childhood with Halimah', scene: 'makkah_hills', refs: ['105:1-5', '93:6'], focus: 'Abrahah’s army marching toward the Ka’bah and defeated by flocks of birds, the birth of Muhammad ﷺ in 570 CE, his mother Aminah’s care, and blessed joyful childhood years in the clean desert air with Halimah al-Sa’diyyah.' },
      { title: 'Orphanhood, Care of Abdul-Muttalib & Abu Talib, and Youth as Al-Amin', scene: 'desert_sunset', refs: ['93:6-8', '68:4'], focus: 'Losing Aminah at age six, tender shade of grandfather Abdul-Muttalib, uncle Abu Talib’s lifelong protection, working as a gentle shepherd, joining Hilf al-Fudul defending the oppressed, and earning the rare title Al-Amin (The Trustworthy).' },
      { title: 'Marriage to Khadijah (RA), Family Life & Placing the Black Stone', scene: 'olive_tree', refs: ['93:8', '21:107'], focus: 'Honest trade expedition to Sham, Khadijah’s admiration for his character, their loving marriage and devoted family, and preventing bloodshed among Quraysh tribes by placing the Black Stone on a cloak together.' },
      { title: 'Seclusion in Cave Hira, First Revelation & The Early Secret Call', scene: 'lantern_cave', refs: ['96:1-5', '73:1-5', '74:1-5'], focus: 'Quiet reflection high on Mount Nur, Angel Jibril’s embrace and "Iqra!", returning trembling to Khadijah’s unforgettable comfort, meeting Waraqah ibn Nawfal, and the first loyal believers (Khadijah, Ali, Zayd, Abu Bakr).' },
      { title: "Public Da'wah at Mount Safa, Quraysh Opposition & Persecution of the Weak", scene: 'makkah_hills', refs: ['26:214', '15:94', '111:1-5'], focus: 'Calling Quraysh aloud from Mount Safa, Abu Lahab’s harsh hostility, torture endured by Bilal ("Ahad, Ahad!"), Sumayyah and Yasir as the first martyrs, and the Prophet’s ﷺ unbroken gentleness.' },
      { title: "Migration to Abyssinia, Ja'far's Speech & Conversion of Umar (RA)", scene: 'ark_waves', refs: ['19:1-34', '8:64'], focus: 'Sending oppressed believers to the just Christian king Negus, Ja’far ibn Abi Talib reciting Surah Maryam bringing tears to the court, and the dramatic turning point when Umar ibn al-Khattab (RA) embraced Islam after hearing Surah Ta-Ha.' },
      { title: "The Three-Year Boycott, The Year of Sorrow & The Journey to Ta'if", scene: 'desert_sunset', refs: ['6:33-34', '46:29-32'], focus: 'Hunger and isolation in Shi’b Abi Talib, losing both Abu Talib and beloved Khadijah in the same year, bleeding footsteps in Ta’if, Addas embracing truth in the orchard, the heartfelt du’a of hope, and sparing the city out of mercy.' },
      { title: "Al-Isra wal-Mi'raj (The Night Journey, Ascension & Gift of Salah)", scene: 'moon_stars', refs: ['17:1', '53:1-18'], focus: 'From Masjid al-Haram to Masjid al-Aqsa leading all Prophets in prayer, ascending through the seven heavens, greeting the noble Prophets, Sidrat al-Muntaha, receiving the mercy of five daily prayers, and Abu Bakr earning the title As-Siddiq.' },
      { title: 'The Pledges of Aqabah & The Great Hijrah to Madinah', scene: 'lantern_cave', refs: ['9:40', '8:30'], focus: 'Hope rising from Yathrib via Mus’ab ibn Umayr, the Pledges of Aqabah, Ali risking his life in the Prophet’s bed, three nights in Cave of Thawr ("Do not grieve; Allah is with us"), Suraqah’s pursuit, and joyous welcome in Quba and Madinah.' },
      { title: "Building Masjid an-Nabawi, Brotherhood (Mu'akhat) & The Constitution of Madinah", scene: 'olive_tree', refs: ['9:108', '59:9', '49:10'], focus: 'His camel resting naturally, building the humble mud-brick masjid together, pairing Muhajirun and Ansar in unforgettable brotherhood, the pluralistic Charter of Madinah, and Bilal’s first Adhan echoing through the city.' },
      { title: 'The Battle of Badr — Faith Over Numbers', scene: 'desert_sunset', refs: ['3:123', '8:9-19', '8:42'], focus: '313 believers facing 1,000 heavily armed warriors, the Prophet’s ﷺ tearful midnight du’a, calming rain and angelic aid, dignified treatment of captives (freedom through teaching literacy), and humility in victory.' },
      { title: 'The Battle of Uhud — Discipline, Loss & Recovery', scene: 'makkah_hills', refs: ['3:121', '3:139-159'], focus: 'The turning point when archers left Mount Rumat, severe wounds and sorrow over noble Hamzah (RA), Mus’ab ibn Umayr’s sacrifice, rumors of loss, and Allah’s tender praise of the Prophet’s gentleness (3:159).' },
      { title: 'The Battle of the Trench (Khandaq) & The Siege of Madinah', scene: 'desert_sunset', refs: ['33:9-25'], focus: '10,000 allied warriors besieging Madinah, Salman al-Farsi’s brilliant trench strategy, digging hungry yet hopeful, fear tested from within and without, and Allah sending biting cold winds scattering the alliance without bloodshed.' },
      { title: 'The Treaty of Hudaybiyyah — A Clear Victory Through Wisdom', scene: 'open_book', refs: ['48:1-29'], focus: 'Marching peacefully for Umrah, the Pledge of Ridwan under the tree, swallowing difficult terms for lasting peace, Surah Al-Fath declaring it a manifest victory, and thousands entering Islam during the calm truce.' },
      { title: "The Conquest of Makkah — Ultimate Mercy & Cleansing the Ka'bah", scene: 'makkah_hills', refs: ['110:1-3', '17:81', '12:92'], focus: 'Ten thousand peaceful believers marching into Makkah, the Prophet ﷺ bowing his head low in humility on his camel, clearing the Ka’bah of idols, Bilal ascending to call the Adhan, and forgiving former enemies: "Go, for you are free."' },
      { title: 'The Farewell Pilgrimage, Final Sermon, Passing & Eternal Legacy', scene: 'olive_tree', refs: ['5:3', '3:144', '21:107', '33:21'], focus: 'Standing at Arafah before 100,000+ believers proclaiming equality, human dignity, and women’s rights, "This day I have perfected your religion," gentle final days in Aisha’s room, Abu Bakr’s steadying words, and keeping the Sunnah alive.' },
    ],
  },
];

const dailyExhaustedModels = new Set();

function parseCliArgs(argv) {
  let start = 1;
  let end = 25;
  let force = false;
  let model = DEFAULT_MODEL;
  for (const arg of argv) {
    if (arg.startsWith('--start=')) start = Number(arg.slice(8)) || 1;
    else if (arg.startsWith('--end=')) end = Number(arg.slice(6)) || 25;
    else if (arg.startsWith('--model=')) model = arg.slice(8).trim() || DEFAULT_MODEL;
    else if (arg === '--force') force = true;
  }
  return {
    start: Math.max(1, Math.min(25, start)),
    end: Math.max(1, Math.min(25, end)),
    force,
    model,
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function getLocalDateKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function extractTextFromResponse(data) {
  if (!data || typeof data !== 'object') return '';
  if (Array.isArray(data.steps)) {
    const stepTexts = [];
    for (const step of data.steps) {
      if (step?.type === 'thought') continue;
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        for (const c of step.content) {
          if (c?.type === 'text' && typeof c.text === 'string') stepTexts.push(c.text);
        }
      } else if (typeof step?.text === 'string') {
        stepTexts.push(step.text);
      }
    }
    if (stepTexts.length > 0) return stepTexts.join('\n');
  }
  if (typeof data.output_text === 'string' && data.output_text.trim()) return data.output_text;
  if (Array.isArray(data.outputs)) {
    const chunks = [];
    for (const out of data.outputs) {
      if (out?.type === 'thought') continue;
      if (typeof out?.text === 'string') chunks.push(out.text);
      else if (Array.isArray(out?.content)) {
        for (const c of out.content) {
          if (c?.type === 'thought') continue;
          if (typeof c?.text === 'string') chunks.push(c.text);
        }
      }
    }
    if (chunks.length > 0) return chunks.join('\n');
  }
  return '';
}

function sanitizeJsonString(raw) {
  let txt = String(raw ?? '').replace(/^\uFEFF/, '').trim();
  txt = txt.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  const firstBrace = txt.indexOf('{');
  const lastBrace = txt.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    txt = txt.slice(firstBrace, lastBrace + 1);
  }
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < txt.length; i += 1) {
    const ch = txt[i];
    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
      } else if (ch === '\\') {
        out += ch;
        escaped = true;
      } else if (ch === '"') {
        out += ch;
        inString = false;
      } else if (ch === '\n') {
        out += '\\n';
      } else if (ch === '\r') {
        out += '\\r';
      } else if (ch === '\t') {
        out += '\\t';
      } else {
        out += ch;
      }
    } else {
      out += ch;
      if (ch === '"') inString = true;
    }
  }
  return out.replace(/,\s*([}\]])/g, '$1');
}

async function callGeminiInteractions(apiKey, prompt, primaryModel) {
  const modelChain = Array.from(new Set([primaryModel, ...FALLBACK_MODELS])).filter(
    (m) => !dailyExhaustedModels.has(m),
  );
  let lastError = null;

  for (const model of modelChain) {
    let attempt = 0;
    while (attempt < MAX_HTTP_RETRIES) {
      attempt += 1;
      try {
        const res = await fetch(API_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify({ model, store: false, input: prompt }),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });

        if (res.ok) {
          const data = await res.json();
          const text = extractTextFromResponse(data);
          if (!text.trim()) throw new Error(`Interactions API (${model}) returned empty text.`);
          return { text, modelUsed: model };
        }

        const bodyText = await res.text().catch(() => '');
        const isDailyQuota = res.status === 429 && /per day/i.test(bodyText);
        lastError = new Error(`HTTP ${res.status} (${model}): ${bodyText.slice(0, 240)}`);
        if (isDailyQuota) {
          dailyExhaustedModels.add(model);
          console.warn(`  [Daily quota exhausted on ${model}] skipping for rest of run...`);
          break;
        }
        if ((res.status === 429 || res.status >= 500) && attempt < MAX_HTTP_RETRIES) {
          const delayMs = 4000 * Math.pow(2, attempt - 1);
          console.warn(`  [HTTP ${res.status} on ${model}] backing off ${delayMs / 1000}s...`);
          await sleep(delayMs);
          continue;
        }
        console.warn(`  [Switch model] ${model} failed (${res.status}), trying next fallback...`);
        break;
      } catch (err) {
        lastError = err;
        if (attempt < MAX_HTTP_RETRIES) {
          const delayMs = 3000 * Math.pow(2, attempt - 1);
          console.warn(`  [Network/Timeout on ${model}] retrying in ${delayMs / 1000}s...`);
          await sleep(delayMs);
          continue;
        }
        break;
      }
    }
  }
  throw lastError ?? new Error('All Gemini models failed or exhausted daily quota.');
}

function buildEpisodePrompt(spec, epSpec, epNum, totalEps, retryFeedback) {
  const feedbackBlock = retryFeedback
    ? `\n\nIMPORTANT FIX REQUIRED FROM PREVIOUS ATTEMPT:\n${retryFeedback}\nExpand richly, write at least 11–12 vivid narrative paragraphs, and guarantee >= 1,350 total readable words.`
    : '';

  const isMuhammad = spec.slug === 'muhammad';
  const targetRange = isMuhammad ? '1,400–1,750 words' : '1,300–1,600 words';

  return `You are a master Islamic storyteller and Tafsir educator writing a deeply moving, full-length storybook series on all **25 Prophets mentioned in the Quran** for the offline app "Deen & Discipline".

Write **Episode ${epNum} of ${totalEps}** for **Prophet ${spec.name} (${spec.arabicName}) — ${spec.title}**:
- Episode Title: ${epSpec.title}
- Verified Quran Refs: ${epSpec.refs.join(', ')}
- Scenes & Key Events to Cover Fully: ${epSpec.focus}

STRICT ANTI-SUMMARY & QUALITY RULES:
1. ZERO SHORTCUTS / ZERO SUMMARIES: Walk through EVERY scene step-by-step with warm, vivid, simple modern English — sensory setting details, faithful paraphrases of Quranic dialogues, emotional depth, trials, miracles, and real-life wisdom. Never rush or cut the ending short.
2. WORD COUNT & PARAGRAPH COUNT (CRITICAL): Total readable prose MUST be **${targetRange}** (hard validator floor: **${MIN_EPISODE_WORDS} words**). You MUST output **EXACTLY 12 separate \`{ "type": "narrative", "text": "..." }\` objects** inside \`"storyBlocks"\` (each ~110–135 words) — count them explicitly (1 through 12) before answering so you never return fewer than 10!
3. TONE: Warm, compassionate, awe-inspiring modern English like a caring mentor reading beside a lantern. NO archaic words ("thou", "verily", "unto").
4. AUTHENTICITY: Ground strictly in the Quran, mainstream Tafsir (Ibn Kathir, Al-Sa'di, Maariful Quran), and Sahih Hadith (Bukhari/Muslim). Never invent miracles, weak folklore, or unauthentic dialogue.
5. INTERACTIVE ARABIC VOCAB: Place \`{{term:KEY}}\` tokens ONLY inside \`"narrative"\` blocks (NEVER inside \`quoteBox\` or \`reflection\`), and define **3–5** Arabic terms inside \`"vocab"\`.
6. QUOTE BOXES: Include **2–3** \`"quoteBox"\` blocks with exact authentic Quran verse meanings (e.g. \`"Surah Al-Baqarah 2:37"\`) or Sahih Hadith references.
7. DUA OF THE PROPHET: If this Prophet or episode has a known authentic Quranic/Sahih Prophetic dua, include \`"duaOfTheProphet"\` with \`arabic\`, \`transliteration\`, \`meaning\`, \`context\`, and \`source\`. Otherwise set \`"duaOfTheProphet": null\`.
8. ILLUSTRATION: Use strictly \`"${epSpec.scene}"\` (symbolic landscape/nature only — NEVER depict Prophets or people).
9. QUIZ: Include **exact 4** multiple-choice reflection quiz questions (4 options each, valid \`correctIndex\` 0–3, warm 1-sentence \`explanation\`).
10. STRICT JSON ESCAPING: NEVER use raw ASCII double quotes (") inside English prose—always use single quotes (') or typographic curly quotes (“ ”). NEVER put literal unescaped newlines inside strings.

RETURN ONLY A SINGLE VALID JSON OBJECT matching this EXACT schema:
{
  "episodeNumber": ${epNum},
  "title": "${epSpec.title}",
  "estimatedReadMinutes": 8,
  "keyQuranRefs": ${JSON.stringify(epSpec.refs)},
  "illustrationId": "${epSpec.scene}",
  "vocab": {
    "Key1": { "term": "Sabr", "arabic": "صَبْر", "meaning": "Simple 1-sentence meaning." },
    "Key2": { "term": "Tawakkul", "arabic": "تَوَكُّل", "meaning": "Simple 1-sentence meaning." },
    "Key3": { "term": "Tawbah", "arabic": "تَوْبَة", "meaning": "Simple 1-sentence meaning." }
  },
  "storyBlocks": [
    { "type": "narrative", "text": "Paragraph 1 (110-135 words)..." },
    { "type": "narrative", "text": "Paragraph 2 (110-135 words)..." },
    { "type": "narrative", "text": "Paragraph 3 (110-135 words)..." },
    { "type": "quoteBox", "source": "Surah Name X:Y", "text": "Accurate Quran or Sahih Hadith meaning.", "note": "Gentle 1-line insight (NO {{term:...}} tokens)." },
    { "type": "narrative", "text": "Paragraph 4 naturally using {{term:Key1}}..." },
    { "type": "narrative", "text": "Paragraph 5 (110-135 words)..." },
    { "type": "narrative", "text": "Paragraph 6 (110-135 words)..." },
    { "type": "quoteBox", "source": "Surah Name X:Y or Sahih al-Bukhari", "text": "Second authentic quote meaning.", "note": "Gentle 1-line insight." },
    { "type": "narrative", "text": "Paragraph 7 naturally using {{term:Key2}}..." },
    { "type": "narrative", "text": "Paragraph 8 (110-135 words)..." },
    { "type": "narrative", "text": "Paragraph 9 (110-135 words)..." },
    { "type": "narrative", "text": "Paragraph 10 naturally using {{term:Key3}}..." },
    { "type": "narrative", "text": "Paragraph 11 (110-135 words)..." },
    { "type": "narrative", "text": "Paragraph 12 concluding scene (110-135 words)..." },
    { "type": "reflection", "title": "Reflection & Life Lesson", "prompt": "Heart-level question for daily life?", "lesson": "Warm 2-sentence takeaway." }
  ],
  "duaOfTheProphet": {
    "arabic": "Arabic text or null object",
    "transliteration": "Clear transliteration",
    "meaning": "Accurate English meaning",
    "context": "When and why this dua was recited",
    "source": "Surah:Ayah or Sahih collection"
  },
  "quiz": [
    {
      "question": "Thoughtful question?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Warm 1-sentence explanation."
    }
  ]
}
Allowed \`illustrationId\` values: ${SCENES_ARRAY.join(', ')}.${feedbackBlock}`;
}

function normalizeEpisode(parsed, epSpec, epNum) {
  parsed.episodeNumber = epNum;
  if (!parsed.title?.trim()) parsed.title = epSpec.title;
  if (!VALID_SCENES.has(parsed.illustrationId)) parsed.illustrationId = epSpec.scene;
  if (!Array.isArray(parsed.keyQuranRefs) || parsed.keyQuranRefs.length === 0) {
    parsed.keyQuranRefs = [...epSpec.refs];
  }

  const vocab = parsed.vocab && typeof parsed.vocab === 'object' ? parsed.vocab : {};
  const vocabKeysLower = new Map(Object.keys(vocab).map((k) => [k.toLowerCase(), k]));
  if (Array.isArray(parsed.storyBlocks)) {
    for (const block of parsed.storyBlocks) {
      if (!block || typeof block !== 'object') continue;
      if (block.type === 'narrative' && typeof block.text === 'string' && block.text.includes('{{term:')) {
        block.text = block.text.replace(/\{\{term:([^}]+)\}\}/g, (_, key) => {
          const cleaned = String(key).trim();
          if (vocab[cleaned]) return `{{term:${cleaned}}}`;
          const matched = vocabKeysLower.get(cleaned.toLowerCase());
          if (matched) return `{{term:${matched}}}`;
          return Object.keys(vocab).length >= 3 ? cleaned : `{{term:${cleaned}}}`;
        });
      } else if (block.type !== 'narrative') {
        for (const k of ['title', 'text', 'note', 'prompt', 'lesson']) {
          if (typeof block[k] === 'string' && block[k].includes('{{term:')) {
            block[k] = block[k].replace(/\{\{term:([^}]+)\}\}/g, (_, key) => {
              const cleaned = String(key).trim();
              return vocab[cleaned]?.term ?? cleaned;
            });
          }
        }
      }
      if (block.type === 'reflection' && (!block.title || !String(block.title).trim())) {
        block.title = 'Reflection & Life Lesson';
      }
    }
  }

  if (parsed.duaOfTheProphet) {
    const d = parsed.duaOfTheProphet;
    if (!d.arabic?.trim() || !d.transliteration?.trim() || !d.meaning?.trim()) {
      parsed.duaOfTheProphet = null;
    }
  }
  parsed.estimatedReadMinutes = Math.max(6, Math.round(countEpisodeWords(parsed) / 170));
  return parsed;
}

function filenameFor(spec) {
  return `prophet_${pad2(spec.number)}_${spec.slug}.json`;
}

function rebuildIndex() {
  const entries = [];
  let completedCount = 0;
  let totalEpisodes = 0;
  let totalWords = 0;

  for (const spec of PROPHETS_SPECS) {
    const filename = filenameFor(spec);
    const filePath = path.join(PROPHETS_DIR, filename);
    if (!fs.existsSync(filePath)) continue;
    try {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      const errors = validateProphet(data, {
        number: spec.number,
        slug: spec.slug,
        name: spec.name,
        filename,
        episodes: spec.episodes.length,
      });
      if (errors.length === 0) completedCount += 1;
      const pEps = Array.isArray(data.episodes) ? data.episodes.length : 0;
      const pWords = Number(data.totalWords) || 0;
      const pMins = Number(data.totalMinutes) || pEps * 8;
      totalEpisodes += pEps;
      totalWords += pWords;
      entries.push({
        number: spec.number,
        id: spec.slug,
        slug: spec.slug,
        filename,
        name: spec.name,
        arabicName: spec.arabicName,
        title: spec.title,
        era: spec.era,
        isUluAlAzm: spec.isUluAlAzm,
        summary: spec.summary,
        coverScene: spec.coverScene,
        episodeCount: pEps,
        totalWords: pWords,
        totalMinutes: pMins,
      });
    } catch {
      // Skip invalid file
    }
  }

  const indexObj = {
    updatedAt: getLocalDateKey(),
    completedCount,
    totalEpisodes,
    totalWords,
    prophets: entries,
  };
  const tmpPath = `${INDEX_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(indexObj, null, 2), 'utf8');
  try {
    fs.renameSync(tmpPath, INDEX_PATH);
  } catch {
    try {
      fs.writeFileSync(INDEX_PATH, JSON.stringify(indexObj, null, 2), 'utf8');
    } finally {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    }
  }
  return indexObj;
}

async function generateEpisode(apiKey, model, spec, epSpec, epNum, totalEps) {
  let retryFeedback = '';
  for (let attempt = 1; attempt <= MAX_EPISODE_RETRIES; attempt += 1) {
    const prompt = buildEpisodePrompt(spec, epSpec, epNum, totalEps, retryFeedback);
    const attemptModel =
      attempt >= 4 && model === 'gemini-3.5-flash-lite' ? 'gemini-3.1-flash-lite' : model;
    const { text: rawText, modelUsed } = await callGeminiInteractions(apiKey, prompt, attemptModel);
    let parsed;
    try {
      parsed = JSON.parse(sanitizeJsonString(rawText));
    } catch (err) {
      retryFeedback = `Invalid JSON (${err.message}). NEVER put raw double quotes inside text; use single quotes or curly quotes.`;
      console.warn(
        `  [Retry ${attempt}/${MAX_EPISODE_RETRIES}] Invalid JSON for #${spec.number} ${spec.slug} Ep ${epNum} (${modelUsed}): ${err.message}`,
      );
      await sleep(INTER_CALL_DELAY_MS);
      continue;
    }

    normalizeEpisode(parsed, epSpec, epNum);
    const errors = validateEpisode(parsed, epNum, spec.name);
    if (errors.length === 0) {
      console.log(
        `  ✓ Ep ${epNum}/${totalEps} "${parsed.title}" — ${countEpisodeWords(parsed)} words [${modelUsed}]`,
      );
      return parsed;
    }

    retryFeedback = errors.join('\n');
    console.warn(
      `  [Retry ${attempt}/${MAX_EPISODE_RETRIES}] #${spec.number} ${spec.slug} Ep ${epNum} failed: ${errors.slice(0, 3).join('; ')}`,
    );
    await sleep(INTER_CALL_DELAY_MS);
  }
  throw new Error(
    `Failed to generate valid Ep ${epNum} for ${spec.name} after ${MAX_EPISODE_RETRIES} retries.`,
  );
}

async function main() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    console.error('ERROR: Missing GEMINI_API_KEY in .env.');
    process.exit(1);
  }
  const { start, end, force, model } = parseCliArgs(process.argv.slice(2));
  fs.mkdirSync(PROPHETS_DIR, { recursive: true });

  console.log(
    `25 Prophets Stories Generator (Primary: ${model} | Range: #${start}–#${end} | Force: ${force})\n`,
  );

  for (const spec of PROPHETS_SPECS) {
    if (spec.number < start || spec.number > end) continue;
    const filename = filenameFor(spec);
    const outPath = path.join(PROPHETS_DIR, filename);
    const partialPath = path.join(PROPHETS_DIR, `prophet_${pad2(spec.number)}.partial.json`);

    if (fs.existsSync(outPath) && !force) {
      try {
        const existing = JSON.parse(fs.readFileSync(outPath, 'utf8'));
        const errs = validateProphet(existing, {
          number: spec.number,
          slug: spec.slug,
          name: spec.name,
          filename,
          episodes: spec.episodes.length,
        });
        if (errs.length === 0) {
          console.log(`⏭  SKIP #${pad2(spec.number)} ${spec.name} — already passes strict validation`);
          continue;
        }
        console.log(`↻  REBUILD #${pad2(spec.number)} ${spec.name} — failed validation (${errs[0]})`);
      } catch {
        console.log(`↻  REBUILD #${pad2(spec.number)} ${spec.name} — invalid existing JSON`);
      }
    } else {
      console.log(`+  GENERATE #${pad2(spec.number)} ${spec.name} (${spec.episodes.length} episodes)`);
    }

    let episodes = [];
    if (!force && fs.existsSync(partialPath)) {
      try {
        const cached = JSON.parse(fs.readFileSync(partialPath, 'utf8'));
        if (Array.isArray(cached.episodes)) {
          episodes = cached.episodes;
          console.log(
            `  ↺ Resuming ${spec.name} from ${episodes.length}/${spec.episodes.length} saved episodes`,
          );
        }
      } catch {
        episodes = [];
      }
    } else if (force && fs.existsSync(partialPath)) {
      fs.unlinkSync(partialPath);
    }

    for (let i = episodes.length; i < spec.episodes.length; i += 1) {
      const ep = await generateEpisode(
        apiKey,
        model,
        spec,
        spec.episodes[i],
        i + 1,
        spec.episodes.length,
      );
      episodes.push(ep);
      fs.writeFileSync(
        partialPath,
        JSON.stringify({ number: spec.number, slug: spec.slug, episodes }, null, 2),
        'utf8',
      );
      if (i < spec.episodes.length - 1) await sleep(INTER_CALL_DELAY_MS);
    }

    const totalWords = episodes.reduce((s, e) => s + countEpisodeWords(e), 0);
    const totalMinutes = episodes.reduce((s, e) => s + (Number(e.estimatedReadMinutes) || 8), 0);

    const doc = {
      number: spec.number,
      id: spec.slug,
      slug: spec.slug,
      filename,
      name: spec.name,
      arabicName: spec.arabicName,
      title: spec.title,
      era: spec.era,
      isUluAlAzm: spec.isUluAlAzm,
      summary: spec.summary,
      coverScene: spec.coverScene,
      episodeCount: episodes.length,
      totalWords,
      totalMinutes,
      episodes,
    };

    const errs = validateProphet(doc, {
      number: spec.number,
      slug: spec.slug,
      name: spec.name,
      filename,
      episodes: spec.episodes.length,
    });
    if (errs.length > 0) {
      console.error(`  ✗ Final validation failed for ${spec.name}:`, errs);
      process.exit(1);
    }

    const tmpPath = `${outPath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(doc, null, 2), 'utf8');
    fs.renameSync(tmpPath, outPath);
    if (fs.existsSync(partialPath)) fs.unlinkSync(partialPath);

    const idx = rebuildIndex();
    console.log(
      `✓  SAVED ${filename} (${episodes.length} eps, ${totalWords.toLocaleString()} words) | Complete: ${idx.completedCount}/25\n`,
    );
  }

  console.log('Done! Run `npm run validate:prophets` to audit all 25 Prophets.');
}

main().catch((err) => {
  console.error('\nFATAL ERROR:', err.message);
  process.exit(1);
});
