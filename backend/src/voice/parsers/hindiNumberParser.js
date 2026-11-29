import { MAX_AMOUNT_PAISE } from '../schemas/intentSchema.js';
import { normalizeDevanagariDigits, normalizeIndianNumberCommas } from './transcriptNormalizer.js';

/**
 * Spoken Hindi & Romanized Hindi number dictionaries.
 */
const BASE_NUMBERS = {
  // 0-9
  'शून्य': 0, 'shunya': 0, 'zero': 0,
  'एक': 1, 'ek': 1, 'one': 1,
  'दो': 2, 'do': 2, 'two': 2,
  'तीन': 3, 'teen': 3, 'three': 3,
  'चार': 4, 'chaar': 4, 'char': 4, 'four': 4,
  'पांच': 5, 'पाँच': 5, 'paanch': 5, 'panch': 5, 'five': 5,
  'छह': 6, 'छः': 6, 'chhah': 6, 'chhe': 6, 'che': 6, 'six': 6,
  'सात': 7, 'saat': 7, 'sat': 7, 'seven': 7,
  'आठ': 8, 'aath': 8, 'ath': 8, 'eight': 8,
  'नौ': 9, 'nau': 9, 'nine': 9,
  'दस': 10, 'das': 10, 'ten': 10,
  // 11-20
  'ग्यारह': 11, 'gyarah': 11,
  'बारह': 12, 'barah': 12,
  'तेरह': 13, 'terah': 13,
  'चौदह': 14, 'chaudah': 14,
  'पंद्रह': 15, 'पन्द्रह': 15, 'pandrah': 15,
  'सोलह': 16, 'solah': 16,
  'सत्रह': 17, 'satrah': 17,
  'अठारह': 18, 'atharah': 18,
  'उन्नीस': 19, 'unnees': 19, 'unnis': 19,
  'बीस': 20, 'bees': 20, 'bis': 20,
  // Common 21-99 values used in transport expenses (25, 30, 35, 40, 45, 50, 60, 70, 75, 80, 90)
  'इक्कीस': 21, 'ikkees': 21,
  'बाईस': 22, 'baees': 22,
  'तेईस': 23, 'teees': 23,
  'चौबीस': 24, 'chaubees': 24,
  'पच्चीस': 25, 'pachees': 25, 'pachis': 25,
  'तीस': 30, 'tees': 30,
  'पैंतीस': 35, 'paintees': 35,
  'चालीस': 40, 'chaalis': 40, 'chalis': 40,
  'पैंतालीस': 45, 'paintalis': 45,
  'पचास': 50, 'pachaas': 50, 'pachas': 50,
  'साठ': 60, 'saath': 60, 'sath': 60,
  'सत्तर': 70, 'sattar': 70,
  'पचहत्तर': 75, 'pachhattar': 75,
  'अस्सी': 80, 'assi': 80,
  'नब्बे': 90, 'nabbe': 90,
};

const MULTIPLIERS = {
  'सौ': 100, 'sau': 100, 'so': 100, 'hundred': 100,
  'हजार': 1000, 'hazaar': 1000, 'hajar': 1000, 'thousand': 1000,
  'लाख': 100000, 'lakh': 100000, 'lac': 100000,
};

const FRACTION_PREFIXES = {
  'सवा': { type: 'add', value: 0.25 },
  'sawa': { type: 'add', value: 0.25 },
  'साढ़े': { type: 'add', value: 0.5 },
  'saadhe': { type: 'add', value: 0.5 },
  'sadhe': { type: 'add', value: 0.5 },
  'पौने': { type: 'sub', value: 0.25 },
  'paune': { type: 'sub', value: 0.25 },
};

const STANDALONE_FRACTIONS = {
  'डेढ़': 1.5,
  'dedh': 1.5,
  'ढाई': 2.5,
  'dhai': 2.5,
  'आधा': 0.5,
  'aadha': 0.5,
};

/**
 * Validates rupees and converts to integer paise.
 * Returns null if invalid, <= 0, or exceeds MAX_AMOUNT_PAISE.
 */
export function toValidatedPaise(rupees) {
  if (typeof rupees !== 'number' || !Number.isFinite(rupees) || rupees <= 0) {
    return null;
  }
  const paise = Math.round(rupees * 100);
  if (!Number.isSafeInteger(paise) || paise <= 0 || paise > MAX_AMOUNT_PAISE) {
    return null;
  }
  return paise;
}

/**
 * Parses a monetary expression string (numeric or spoken Hindi/Hinglish) into integer paise.
 * Returns integer paise on success, or null if invalid/ambiguous/out-of-bounds.
 */
export function parseHindiMoneyToPaise(input) {
  if (typeof input !== 'string') return null;

  let text = normalizeDevanagariDigits(input).trim().toLowerCase();
  text = normalizeIndianNumberCommas(text);
  // Strip currency markers if passed directly
  text = text.replace(/₹/g, ' ').replace(/\b(?:rs\.?|inr|rupaye|rupay|rupees|rupee)\b/gi, ' ');
  text = text.replace(/(?:रुपये|रुपए|रुपया|रु\.?)/g, ' ');
  text = text.replace(/\s+/g, ' ').trim();

  if (!text) return null;

  // Reject explicit negative values
  if (/^-\s*\d/.test(text) || /\bminus\b|माइनस/.test(text)) {
    return null;
  }

  // 1. Pure numeric (e.g., "3000", "450.50")
  if (/^\d+(?:\.\d{1,2})?$/.test(text)) {
    const num = Number(text);
    return toValidatedPaise(num);
  }

  // Tokenize for spoken Hindi / Hinglish parsing
  const tokens = text.split(' ').filter(Boolean);
  if (tokens.length === 0) return null;

  // 2. Single token: base number or standalone fraction?
  if (tokens.length === 1) {
    const val = BASE_NUMBERS[tokens[0]];
    if (val !== undefined) return toValidatedPaise(val);
    return null;
  }

  // 3. Compound spoken numbers:
  // Examples:
  // - "तीन हजार" / "teen hazaar" -> 3 * 1000 = 3000
  // - "डेढ़ हजार" / "dedh hazaar" -> 1.5 * 1000 = 1500
  // - "ढाई हजार" / "dhai hazaar" -> 2.5 * 1000 = 2500
  // - "पच्चीस सौ" / "pachees sau" -> 25 * 100 = 2500
  // - "साढ़े चार सौ" / "saadhe chaar sau" -> 4.5 * 100 = 450
  // - "सवा सौ" / "sawa sau" -> 1.25 * 100 = 125
  // - "पौने दो हजार" / "paune do hazaar" -> (2 - 0.25) * 1000 = 1750
  // - "दो लाख" / "do lakh" -> 2 * 100000 = 200000
  // - "2 हजार" / "4.5 हजार" -> numeric + multiplier
  let total = 0;
  let i = 0;
  let lastWasBare = false;
  let previousMultiplier = Infinity;

  while (i < tokens.length) {
    const tok = tokens[i];
    const upcomingMultiplier = MULTIPLIERS[tokens[i + 1]] || MULTIPLIERS[tokens[i + 2]];
    if (upcomingMultiplier) {
      if (lastWasBare || upcomingMultiplier >= previousMultiplier) return null;
      previousMultiplier = upcomingMultiplier;
    }

    // Check fraction prefix: साढ़े, सवा, पौने
    if (FRACTION_PREFIXES[tok]) {
      const frac = FRACTION_PREFIXES[tok];
      const nextTok = tokens[i + 1];
      if (!nextTok) return null;

      // Case A: "सवा सौ" / "सवा हजार" (fraction directly before multiplier => 1 + 0.25)
      if (MULTIPLIERS[nextTok]) {
        const mult = MULTIPLIERS[nextTok];
        const factor = frac.type === 'add' ? 1 + frac.value : 1 - frac.value;
        total += factor * mult;
        i += 2;
        continue;
      }

      // Case B: "साढ़े चार सौ" / "पौने दो हजार"
      const baseVal = parseSingleValue(nextTok);
      const multTok = tokens[i + 2];
      if (baseVal === null || !multTok || !MULTIPLIERS[multTok]) {
        return null;
      }
      const mult = MULTIPLIERS[multTok];
      const factor = frac.type === 'add' ? baseVal + frac.value : baseVal - frac.value;
      if (factor <= 0) return null;
      total += factor * mult;
      i += 3;
      continue;
    }

    // Check standalone fraction: डेढ़, ढाई, आधा
    if (STANDALONE_FRACTIONS[tok] !== undefined) {
      const fracVal = STANDALONE_FRACTIONS[tok];
      const nextTok = tokens[i + 1];
      if (nextTok && MULTIPLIERS[nextTok]) {
        total += fracVal * MULTIPLIERS[nextTok];
        i += 2;
        continue;
      }
      return null;
    }

    // Check base number (word or numeric) followed by multiplier
    const baseVal = parseSingleValue(tok);
    if (baseVal !== null) {
      const nextTok = tokens[i + 1];
      if (nextTok && MULTIPLIERS[nextTok]) {
        // STT can concatenate an already complete amount and "सौ". Reject
        // 430 सौ rather than silently accepting 43000 or guessing 430.
        if (MULTIPLIERS[nextTok] === 100 && baseVal >= 100) return null;
        total += baseVal * MULTIPLIERS[nextTok];
        i += 2;
        continue;
      }
      // Trailing base number (e.g. "तीन हजार दो सौ" or "दो हजार पचास")
      if (lastWasBare || i !== tokens.length - 1) return null;
      lastWasBare = true;
      total += baseVal;
      i += 1;
      continue;
    }

    // Unknown token inside number expression
    return null;
  }

  return toValidatedPaise(total);
}

function parseSingleValue(token) {
  if (/^\d+(?:\.\d{1,2})?$/.test(token)) {
    return Number(token);
  }
  if (BASE_NUMBERS[token] !== undefined) {
    return BASE_NUMBERS[token];
  }
  return null;
}

// Vocabulary check for semantic fallback; this never guesses or edits a number.
export const isMoneyToken = token => /^(?:-?\d+(?:\.\d+)?)$/.test(token) || Object.hasOwn(BASE_NUMBERS, token.toLowerCase()) || Object.hasOwn(MULTIPLIERS, token.toLowerCase()) || Object.hasOwn(FRACTION_PREFIXES, token.toLowerCase()) || Object.hasOwn(STANDALONE_FRACTIONS, token.toLowerCase());
