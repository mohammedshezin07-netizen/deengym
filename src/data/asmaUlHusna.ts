import { NAMES_OF_ALLAH, type NameOfAllah } from '../data/deenEssentials';

export interface EnrichedNameOfAllah extends NameOfAllah {
  reflection: string;
  dua: string;
}

const SPECIFIC_REFLECTIONS: Record<number, { reflection: string; dua: string }> = {
  1: {
    reflection: 'Show quiet mercy to yourself, your family, and even strangers today.',
    dua: 'Ya Rahman, wrap my heart and my loved ones in Your boundless mercy.',
  },
  2: {
    reflection: 'Stay consistent in small acts of kindness that keep flowing.',
    dua: 'Ya Rahim, grant me lasting mercy in this life and the Hereafter.',
  },
  5: {
    reflection: 'Bring calm into tense moments and be a source of peace for others.',
    dua: 'Ya Salam, fill my home and heart with Your true peace.',
  },
  14: {
    reflection: 'Forgive people quickly when they slip, hoping Allah forgives you too.',
    dua: 'Ya Ghaffar, forgive my repeated mistakes and purify my heart.',
  },
  17: {
    reflection: 'Work diligently with honesty and trust that provision is written for you.',
    dua: 'Ya Razzaq, bless me with pure, halal, and sufficient provision.',
  },
  18: {
    reflection: 'When one door closes, pause patiently and knock gently on the next.',
    dua: 'Ya Fattah, open doors of goodness, wisdom, and ease before me.',
  },
  30: {
    reflection: 'Be gentle in tone and look for Allah’s subtle kindness inside hard days.',
    dua: 'Ya Latif, be gentle with me in everything You have decreed.',
  },
  35: {
    reflection: 'Notice and thank people sincerely for every small favor they offer.',
    dua: 'Ya Shakur, accept my small efforts and make me deeply grateful.',
  },
  42: {
    reflection: 'Give freely with dignity and never remind anyone of your generosity.',
    dua: 'Ya Karim, honor me with noble character and Your endless generosity.',
  },
  44: {
    reflection: 'Listen attentively when others call on you and never stop asking Allah.',
    dua: 'Ya Mujib, answer my hidden duas with what is truly best for me.',
  },
  47: {
    reflection: 'Nurture sincere, unconditional love for the sake of Allah alone.',
    dua: 'Ya Wadud, place Your love in my heart and love among those around me.',
  },
  52: {
    reflection: 'Plan carefully, then release anxiety by trusting the One who never fails.',
    dua: 'Ya Wakil, I entrust my affairs, future, and family entirely to You.',
  },
  80: {
    reflection: 'Never despair after falling—return promptly every single time.',
    dua: 'Ya Tawwab, accept my repentance and keep my heart turned toward You.',
  },
  82: {
    reflection: 'Erase resentment from your chest and let bygones truly be gone.',
    dua: 'Ya Afuww, You love to pardon, so completely pardon me.',
  },
  93: {
    reflection: 'Guard your eyes, mind, and words so light stays inside your heart.',
    dua: 'Ya Nur, illuminate my heart, my choices, and my path with guidance.',
  },
  94: {
    reflection: 'Seek daily guidance in the Quran and share gentle clarity with others.',
    dua: 'Ya Hadi, guide me firmly to the straight path every single day.',
  },
  99: {
    reflection: 'Respond calmly under pressure, knowing every test has a wise timing.',
    dua: 'Ya Sabur, anchor my heart with calm patience and steadfast hope.',
  },
};

export const ASMA_UL_HUSNA_DECK: EnrichedNameOfAllah[] = NAMES_OF_ALLAH.map((item) => {
  const custom = SPECIFIC_REFLECTIONS[item.num];
  if (custom) {
    return { ...item, ...custom };
  }
  const cleanMeaning = item.meaning.toLowerCase();
  return {
    ...item,
    reflection: `Pause and let knowing Allah as ${item.transliteration} (${item.meaning}) deepen your humility, trust, and excellence in character today.`,
    dua: `Ya ${item.transliteration.replace(/^(Al-|Ar-|As-|Ash-|At-|Az-|An-|Ad-)/, '')}, by Your perfection as ${cleanMeaning}, bless my heart and guide my steps.`,
  };
});
