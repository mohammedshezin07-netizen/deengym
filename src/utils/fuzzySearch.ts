/**
 * Dynamic offline fuzzy & phonetic-alias search helper.
 * Handles Islamic spelling variations, typos (bounded Levenshtein distance),
 * and smart "Did you mean...?" suggestions with zero external dependencies.
 */

const ISLAMIC_ALIASES: Record<string, string[]> = {
  qunoot: ['kunooth', 'qunut', 'kunut', 'kunuth', 'qunooth', 'qonoot', 'witr'],
  fatiha: ['faatiha', 'fathiha', 'fatihah', 'opening', 'alhamd'],
  yaseen: ['yasin', 'ya-sin', 'yaseen'],
  kursi: ['ayatul kursi', 'ayat al kursi', 'ayatul-kursi', 'throne', '2:255'],
  iftar: ['ifthar', 'iftaar', 'iftaari', 'breaking fast', 'break fast', 'open fast'],
  suhoor: ['sehri', 'suhur', 'sahur', 'sahr', 'sahri', 'pre-dawn', 'predawn', 'start fast'],
  ramadan: ['ramzan', 'ramadhan', 'roza', 'sawm', 'fasting', 'fast', 'siyam'],
  salah: ['namaz', 'salat', 'salaah', 'prayer', 'prayers', 'nimaz'],
  witr: ['vitr', 'witter', 'odd prayer'],
  qadr: ['laylatul qadr', 'lailatul qadr', 'shab e qadr', 'shab-e-qadr', 'night of power', 'destiny'],
  tarawih: ['taraweeh', 'taraveeh', 'qiyam'],
  tawbah: ['taubah', 'toba', 'repentance', 'forgiveness', 'istighfar', 'istigfar', 'astaghfirullah'],
  durood: ['salawat', 'darood', 'salawaat', 'blessings'],
  dhikr: ['zikr', 'adhkar', 'azkar', 'remembrance', 'tasbih', 'tasbeeh'],
  masjid: ['mosque', 'masjids'],
  wudu: ['wudhu', 'wuzu', 'ablution', 'ghusl'],
  kahf: ['al-kahf', 'cave', 'friday'],
  mulk: ['al-mulk', 'dominion', 'tabarak'],
  rahman: ['ar-rahman', 'merciful'],
  waqiah: ['waqia', 'al-waqiah'],
  baqarah: ['baqara', 'al-baqarah', 'cow'],
  ikhlas: ['ikhlaas', 'qul huwallah', '112'],
  falaq: ['daybreak', '113'],
  nas: ['naas', 'mankind', '114'],
  muhammad: ['nabi', 'rasool', 'rasul', 'prophet', 'seerah', 'sirah', 'seera'],
  musa: ['moses', 'moosa', 'pharaoh', 'firawn'],
  ibrahim: ['abraham', 'ebrahim', 'khalil'],
  yusuf: ['joseph', 'yoosuf'],
  isa: ['jesus', 'eesa', 'maryam', 'mary'],
  nuh: ['noah', 'nooh', 'ark', 'flood'],
  yunus: ['jonah', 'yoonus', 'whale'],
  adam: ['aadam', 'hawwa'],
  ayyub: ['job', 'ayoob'],
  dawud: ['david', 'dawood'],
  sulayman: ['solomon', 'sulaiman'],
  sabr: ['patience', 'steadfast'],
  shukr: ['gratitude', 'thankful', 'thanks'],
  jannah: ['paradise', 'heaven', 'janah'],
  dua: ['duaa', 'supplication', 'prayer'],
  rizq: ['provision', 'sustenance', 'wealth', 'job', 'success'],
  sleep: ['sleeping', 'night', 'bed', 'nightmare', 'dream'],
  travel: ['journey', 'safar', 'vehicle', 'car', 'flight', 'qasr', 'jam'],
  anxiety: ['anxious', 'stress', 'worry', 'worried', 'grief', 'sad', 'depression', 'distress'],
  sick: ['sickness', 'illness', 'healing', 'health', 'pain', 'shifa'],
  parents: ['mother', 'father', 'amma', 'abba', 'mom', 'dad'],
  exam: ['exams', 'study', 'knowledge', 'test', 'memory'],
  rizq_debt: ['debt', 'loan', 'borrow', 'money'],
  sneeze: ['sneezing', 'alhamdulillah'],
  bathroom: ['toilet', 'washroom', 'restroom'],
  rain: ['thunder', 'wind', 'weather', 'storm'],
  adhan: ['azan', 'azaan', 'iqamah', 'iqama'],
  itikaf: ['itikaf', 'seclusion', 'last ten nights'],
};

/** Reverse lookup: variant -> canonical key(s) */
const VARIANT_TO_CANONICAL = new Map<string, string[]>();
for (const [canonical, variants] of Object.entries(ISLAMIC_ALIASES)) {
  const all = [canonical, ...variants];
  for (const term of all) {
    const norm = normalizeSearchText(term);
    const list = VARIANT_TO_CANONICAL.get(norm) ?? [];
    if (!list.includes(canonical)) list.push(canonical);
    VARIANT_TO_CANONICAL.set(norm, list);
  }
}

export function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[`'’‘"“”\-–—_.,:;!?()[\]{}/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Bounded Levenshtein edit distance for fast typo tolerance on short tokens.
 */
export function editDistance(a: string, b: string, maxDist = 3): number {
  if (a === b) return 0;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > maxDist) return maxDist + 1;
  if (la === 0) return lb;
  if (lb === 0) return la;

  let prev = new Array<number>(lb + 1);
  let curr = new Array<number>(lb + 1);
  for (let j = 0; j <= lb; j++) prev[j] = j;

  for (let i = 1; i <= la; i++) {
    curr[0] = i;
    let rowMin = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= lb; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      const val = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost,
      );
      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
    [prev, curr] = [curr, prev];
  }
  return prev[lb];
}

/**
 * Expands a query string into normalized canonical alias terms.
 */
export function expandQueryAliases(rawQuery: string): string[] {
  const norm = normalizeSearchText(rawQuery);
  if (!norm) return [];
  const expanded = new Set<string>([norm]);

  const direct = VARIANT_TO_CANONICAL.get(norm);
  if (direct) {
    for (const c of direct) {
      expanded.add(c);
      for (const v of ISLAMIC_ALIASES[c] ?? []) {
        expanded.add(normalizeSearchText(v));
      }
    }
  }

  // Also check individual tokens & near-typo alias matches
  const tokens = norm.split(' ').filter((t) => t.length >= 2);
  for (const tok of tokens) {
    const hits = VARIANT_TO_CANONICAL.get(tok);
    if (hits) {
      for (const c of hits) {
        expanded.add(c);
      }
    } else if (tok.length >= 4) {
      for (const [variant, canonicals] of VARIANT_TO_CANONICAL.entries()) {
        if (variant.includes(' ') || Math.abs(variant.length - tok.length) > 2) continue;
        const maxD = tok.length >= 6 ? 2 : 1;
        if (editDistance(tok, variant, maxD) <= maxD) {
          for (const c of canonicals) expanded.add(c);
        }
      }
    }
  }

  return Array.from(expanded).filter(Boolean);
}

export interface FuzzyScoreResult {
  score: number;
  matchedViaFuzzy: boolean;
  matchedTokens: string[];
}

/**
 * Scores a searchable item (title + optional extra text) against a raw query.
 * Higher score = better match. `0` = no match.
 */
export function scoreFuzzyMatch(
  rawQuery: string,
  title: string,
  extra = '',
): FuzzyScoreResult {
  const qNorm = normalizeSearchText(rawQuery);
  if (!qNorm) return { score: 1, matchedViaFuzzy: false, matchedTokens: [] };

  const tNorm = normalizeSearchText(title);
  const eNorm = normalizeSearchText(extra);
  const combined = `${tNorm} ${eNorm}`.trim();
  const titleWords = tNorm.split(' ').filter(Boolean);
  const allWords = combined.split(' ').filter(Boolean);

  // 1. Exact phrase matches
  if (tNorm === qNorm) {
    return { score: 1000, matchedViaFuzzy: false, matchedTokens: qNorm.split(' ') };
  }
  if (tNorm.startsWith(qNorm)) {
    return { score: 850, matchedViaFuzzy: false, matchedTokens: qNorm.split(' ') };
  }
  if (tNorm.includes(qNorm)) {
    return { score: 700, matchedViaFuzzy: false, matchedTokens: qNorm.split(' ') };
  }
  if (eNorm.includes(qNorm)) {
    return { score: 480, matchedViaFuzzy: false, matchedTokens: qNorm.split(' ') };
  }

  // 2. Alias expansion matches (e.g., "kunooth" -> "qunoot", "ifthar" -> "iftar", "namaz" -> "salah")
  const aliases = expandQueryAliases(qNorm);
  for (const alias of aliases) {
    if (alias === qNorm) continue;
    if (tNorm.includes(alias)) {
      return { score: 620, matchedViaFuzzy: true, matchedTokens: alias.split(' ') };
    }
    if (eNorm.includes(alias)) {
      return { score: 430, matchedViaFuzzy: true, matchedTokens: alias.split(' ') };
    }
  }

  // 3. Token-by-token prefix & typo-tolerant Levenshtein matching
  const qTokens = qNorm.split(' ').filter((t) => t.length >= 2);
  if (qTokens.length === 0) return { score: 0, matchedViaFuzzy: false, matchedTokens: [] };

  let totalScore = 0;
  let usedFuzzy = false;
  const matchedTokens: string[] = [];

  for (const qt of qTokens) {
    let bestTok = 0;
    let tokFuzzy = false;
    let bestWord = qt;

    // Direct word prefix/contains in title
    if (titleWords.some((w) => w.startsWith(qt))) {
      bestTok = 220;
    } else if (tNorm.includes(qt)) {
      bestTok = 170;
    } else if (allWords.some((w) => w.startsWith(qt))) {
      bestTok = 120;
    } else {
      // Edit distance tolerance against title words first, then body words
      const maxD = qt.length >= 7 ? 2 : qt.length >= 4 ? 2 : 1;
      for (const w of titleWords) {
        if (w.length < 3) continue;
        const d = editDistance(qt, w, maxD);
        if (d <= maxD) {
          const s = d === 1 ? 150 : 105;
          if (s > bestTok) {
            bestTok = s;
            tokFuzzy = true;
            bestWord = w;
          }
        }
      }
      if (bestTok === 0) {
        for (const w of allWords) {
          if (w.length < 4) continue;
          const d = editDistance(qt, w, Math.min(maxD, 1));
          if (d <= 1) {
            bestTok = 85;
            tokFuzzy = true;
            bestWord = w;
            break;
          }
        }
      }
    }

    if (bestTok === 0) return { score: 0, matchedViaFuzzy: false, matchedTokens: [] };
    totalScore += bestTok;
    if (tokFuzzy) usedFuzzy = true;
    matchedTokens.push(bestWord);
  }

  return { score: totalScore, matchedViaFuzzy: usedFuzzy, matchedTokens };
}

/**
 * Computes "Did you mean...?" suggestions from candidate labels when a user
 * types a misspelling or phonetic alias.
 */
export function getDidYouMeanSuggestions(
  rawQuery: string,
  candidates: string[],
  limit = 4,
): string[] {
  const qNorm = normalizeSearchText(rawQuery);
  if (qNorm.length < 3) return [];

  const seen = new Set<string>();
  const scored: { label: string; score: number }[] = [];

  // Suggest canonical Islamic terms first if query matches an alias variant
  const directAliases = VARIANT_TO_CANONICAL.get(qNorm);
  if (directAliases) {
    for (const c of directAliases) {
      const cap = c.charAt(0).toUpperCase() + c.slice(1);
      if (normalizeSearchText(cap) !== qNorm && !seen.has(normalizeSearchText(cap))) {
        seen.add(normalizeSearchText(cap));
        scored.push({ label: cap, score: 500 });
      }
    }
  }

  for (const label of candidates) {
    const lNorm = normalizeSearchText(label);
    if (!lNorm || lNorm === qNorm || seen.has(lNorm)) continue;
    const words = lNorm.split(' ');
    let best = 0;
    const maxD = qNorm.length >= 6 ? 3 : 2;
    for (const w of words) {
      if (w.length < 3) continue;
      const d = editDistance(qNorm, w, maxD);
      if (d <= maxD) {
        best = Math.max(best, 300 - d * 60);
      }
    }
    const wholeDist = editDistance(qNorm, lNorm, maxD);
    if (wholeDist <= maxD) {
      best = Math.max(best, 340 - wholeDist * 60);
    }
    if (best > 0) {
      seen.add(lNorm);
      scored.push({ label, score: best });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.label);
}

/**
 * Splits text into plain & highlighted segments for rendering matched terms cleanly.
 */
export function splitHighlightParts(
  text: string,
  tokens: string[],
): { text: string; hit: boolean }[] {
  const clean = tokens.filter((t) => t.length >= 2);
  if (clean.length === 0) return [{ text, hit: false }];
  const escaped = clean
    .slice(0, 5)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  try {
    const rx = new RegExp(`(${escaped.join('|')})`, 'gi');
    const parts = text.split(rx);
    return parts
      .filter((p) => p.length > 0)
      .map((p) => ({
        text: p,
        hit: clean.some((t) => p.toLowerCase() === t.toLowerCase()),
      }));
  } catch {
    return [{ text, hit: false }];
  }
}
