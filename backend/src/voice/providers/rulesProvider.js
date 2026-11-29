import { normalizeTranscript } from '../parsers/transcriptNormalizer.js';
import { parseHindiMoneyToPaise, isMoneyToken } from '../parsers/hindiNumberParser.js';
import { validateProviderOutput } from '../schemas/intentSchema.js';
import { moneyEvidence } from '../parsers/moneyEvidence.js';

/**
 * Category synonym table mapping Hindi & Hinglish/English keywords to canonical categories.
 */
const CATEGORY_SYNONYMS = {
  fuel: ['डीजल', 'पेट्रोल', 'सीएनजी', 'ईंधन', 'तेल', 'diesel', 'petrol', 'cng', 'fuel'],
  toll: ['टोल', 'नाका', 'फास्टैग', 'पर्ची', 'toll', 'fastag', 'naka'],
  food: ['खाना', 'खाने', 'चाय', 'नाश्ता', 'पानी', 'रोटी', 'भोजन', 'ढाबा', 'ढाबे', 'khana', 'chai', 'nashta', 'food', 'water', 'dhaba', 'meal'],
  maintenance: ['पंचर', 'मरम्मत', 'रिपेयर', 'मैकेनिक', 'सर्विस', 'टायर', 'बैटरी', 'puncture', 'repair', 'mechanic', 'service', 'tyre', 'tire', 'maintenance'],
  loading: ['लोडिंग', 'अनलोडिंग', 'मजदूरी', 'हम्माली', 'मजदूर', 'loading', 'unloading', 'labour', 'labor', 'hammali'],
  parking: ['पार्किंग', 'पर्ची', 'खड़ा', 'parking'],
  other: ['पुलिस', 'चालान', 'अन्य', 'बाकी', 'misc', 'other', 'challan', 'police'],
};

// Build fast lookup regex/map from synonym -> category
const SYNONYM_TO_CATEGORY = new Map();
for (const [category, words] of Object.entries(CATEGORY_SYNONYMS)) {
  for (const w of words) {
    SYNONYM_TO_CATEGORY.set(w.toLowerCase(), category);
  }
}

const CONFIRM_PATTERNS = [
  /^(?:हां|haan|yes|ok|okay|theek hai|thik hai|ठीक है|सही है|sahi hai)(?:\s+(?:(?:सेव|save|confirm|कंफर्म)(?:\s+(?:कर दो|kar do|kardo|करो|karo))?|कर दो|kar do|kardo|करो|karo))?$/i,
  /^(?:सेव|save)\s*(?:कर दो|kar do|kardo|करो|karo)?$/i,
  /^(?:confirm|कंफर्म)(?:\s+(?:कर दो|kar do|kardo))?$/i,
];

const CANCEL_PATTERNS = [
  /^(?:रहने दो|जाने दो|नहीं सेव मत करो|rehne do|jane do|don't save|do not save|cancel|रद्द|रद्द करो|रद्द कर दो|cancel kar do|cancel karo|मत सेव करो|mat save karo|छोड़ो|chhodo|chodo|नहीं चाहिए|nahi chahiye|ruko|रुको)$/i,
];

const HELP_PATTERNS = [
  /^(?:help|मदद|madad|सहायता|kya bol sakta hoon|कैसे बोलूं|क्या बोलूं)$/i,
];

const CORRECTION_MARKERS = /(?:^|\s)(?:नहीं|nahi|बल्कि|balki|instead|गलत|galat|था|tha|थी|thi|कर दो|kar do|kardo|बदल|badal)(?=\s|$)/i;
const INLINE_SELF_CORRECTION = /(?:^|\s)(?:नहीं|nahi|बल्कि|balki|instead)(?=\s|$)/i;

/**
 * Deterministic rules-based NLP provider.
 * Works completely offline without any external API key.
 *
 * @param {string} rawTranscript
 * @param {{ state?: string, pendingItems?: Array<{id: string, category: string, amountPaise: number}>, missingField?: string }} context
 */
export function parseWithRules(rawTranscript, context = {}) {
  let normalized = normalizeTranscript(rawTranscript);

  if (!normalized) {
    return buildValidated({
      intent: 'UNKNOWN',
      unresolvedText: '',
      confidence: 0,
    });
  }

  // Reject explicit negative numbers immediately
  if (/(?:^|\s)-\s*\d/.test(normalized) || /\bminus\b|माइनस/i.test(normalized)) {
    return buildValidated({
      intent: 'UNKNOWN',
      ambiguities: [{
        type: 'AMBIGUOUS_AMOUNT',
        message: 'Negative amounts are not allowed.',
        fragment: normalized,
      }],
      confidence: 0.9,
    });
  }

  normalized = normalized.replace(/[.!?]+$/g, '').trim();

  if (normalized.split(/\s+/).includes('पर्ची')) {
    return buildValidated({ intent: 'UNKNOWN', ambiguities: [{ type: 'AMBIGUOUS_CATEGORY', message: 'पर्ची टोल की है या पार्किंग की? कृपया श्रेणी और रकम बताएं।' }] });
  }

  const controlText = normalized.replace(/[,!?]/g, ' ').replace(/\s+/g, ' ').trim();

  const pending = context.state === 'awaiting_confirmation' || (context.pendingItems?.length > 0 && !context.state);
  const clarifying = context.state === 'clarifying';
  if (/^(?:नहीं|नही|ना|nahi|nahin|no|अभी नहीं|मत लिखो)$/i.test(controlText)) return buildValidated({ intent: pending || clarifying ? 'CANCEL' : 'UNKNOWN', confidence: 1 });
  if (/^(?:कर दो|kar do)$/i.test(controlText)) return buildValidated({ intent: pending || clarifying ? 'CONFIRM' : 'UNKNOWN', confidence: 1 });

  // 1. Exact Confirmation / Cancellation / Help checks (must match whole utterance)
  if (CONFIRM_PATTERNS.some((p) => p.test(controlText))) {
    return buildValidated({ intent: 'CONFIRM', confidence: 1 });
  }

  if (CANCEL_PATTERNS.some((p) => p.test(controlText))) {
    return buildValidated({ intent: 'CANCEL', confidence: 1 });
  }

  if (HELP_PATTERNS.some((p) => p.test(controlText))) {
    return buildValidated({ intent: 'HELP', confidence: 1 });
  }

  if (/^(?:पूरा लंबित हिसाब|पूरा हिसाब|पूरी सूची|pending breakdown|full breakdown|poora hisaab)$/i.test(controlText)) return buildValidated({ intent: 'REVIEW_PENDING', confidence: 1 });

  // 2. Financial Read-Only Queries
  const queryResult = tryParseQuery(normalized);
  if (queryResult) {
    return buildValidated(queryResult);
  }

  // 3. Clarification follow-up (when session is in 'clarifying' state)
  if (context.state === 'clarifying') {
    const clarifyResult = tryParseClarification(normalized, context);
    if (clarifyResult) {
      return buildValidated(clarifyResult);
    }
  }

  // 4. Contextual Correction when awaiting_confirmation and correction markers exist
  // e.g., "नहीं डीजल 4200 था" or "डीजल 4200 कर दो"
  if (
    (context.state === 'awaiting_confirmation' || (context.pendingItems && context.pendingItems.length > 0)) &&
    !/^(?:और|aur|and|फिर|also)\s+/i.test(controlText) &&
    (CORRECTION_MARKERS.test(controlText) || /(?:हटा|hata|remove|delete|निकाल|nikaal)/i.test(controlText)) &&
    !hasMultipleDistinctCategories(controlText)
  ) {
    const correctionResult = tryParseCorrection(controlText, context.pendingItems || []);
    if (correctionResult) {
      return buildValidated(correctionResult);
    }
  }

  // 5. Expense Extraction (single or multi-expense, including inline self-corrections)
  const expenseResult = tryParseExpenses(normalized);
  if (expenseResult) {
    return buildValidated(expenseResult);
  }

  // 6. Fallback: Unknown / Unresolved
  return buildValidated({
    intent: 'UNKNOWN',
    unresolvedText: normalized,
    confidence: 0,
  });
}

function buildValidated(payload) {
  const res = validateProviderOutput(payload);
  if (!res.ok) {
    return {
      intent: 'UNKNOWN',
      expenses: [],
      corrections: [],
      removeTargets: [],
      missingFields: [],
      ambiguities: [{ type: 'UNRESOLVED_FRAGMENT', message: res.error }],
      confidence: 0,
    };
  }
  return res.data;
}

function tryParseQuery(text) {
  const lower = text.toLowerCase();

  // Remaining advance is a balance query, not the original assigned advance.
  if (/(?:कितने?\s+पैसे\s+बचे|कितने\s+पैसे\s+बचे|कितना.*(?:बचा|बाकी)|पैसा.*बाकी|paise.*bache|kitna.*bacha|kitna.*baaki)/i.test(lower)) return { intent: 'QUERY_BALANCE', confidence: 0.95 };

  // Balance / advance query
  if (/(?:kitna\s+paisa\s+bacha|कितना\s+पैसा\s+बचा|balance|बचा\s+है|bacha\s+hai|baki\s+paisa|बाकी\s+पैसा|advance|एडवांस)/i.test(lower)) {
    return { intent: 'QUERY_BALANCE', ...(/advance|एडवांस/i.test(lower) ? { queryFilters: { metric: 'advance' } } : {}), confidence: 0.95 };
  }

  // Last expense query
  if (/(?:last\s+expense|आखिरी\s+खर्च|pichhla\s+kharch|पिछला\s+खर्च|last\s+kharch)/i.test(lower)) {
    return { intent: 'QUERY_LAST_EXPENSE', confidence: 0.95 };
  }

  // General expense query (today / trip / category)
  if (/(?:kitna\s+kharch|कितना\s+खर्च|total\s+kharch|कुल\s+खर्च|aaj\s+ka\s+kharch|आज\s+का\s+खर्च|trip\s+kharch|ट्रिप\s+का\s+खर्च|expenses|खर्चे)/i.test(lower)) {
    const period = /(?:aaj|आज|today)/i.test(lower) ? 'today' : 'trip';
    const cat = findFirstCategory(lower);
    return {
      intent: 'QUERY_EXPENSES',
      queryFilters: { period, ...(cat ? { category: cat } : {}) },
      confidence: 0.9,
    };
  }

  return null;
}

function tryParseClarification(text, context) {
  if (/^(?:और|aur|and|फिर|also)\s+/i.test(text)) return null;
  if (CORRECTION_MARKERS.test(text) && context.pendingItems?.some(i => i.category === findFirstCategory(text))) return null;
  const category = findFirstCategory(text);
  const amountPaise = extractMonetaryAmountWithSelfCorrection(text);
  if (category && amountPaise !== null && (context.missingCategory ? context.missingCategory === category : context.missingAmountPaise === undefined || context.missingAmountPaise === amountPaise)) {
    return { intent: 'PROVIDE_MISSING_INFO', missingFields: [{ field: 'category', category, amountPaise }], confidence: 0.95 };
  }

  if (amountPaise !== null && !category) {
    return {
      intent: 'PROVIDE_MISSING_INFO',
      missingFields: [{ field: 'category', amountPaise }],
      confidence: 0.95,
    };
  }

  if (category && amountPaise === null) {
    if (context.missingField !== 'category') return null;
    return {
      intent: 'PROVIDE_MISSING_INFO',
      missingFields: [{ field: 'amount', category }],
      confidence: 0.95,
    };
  }

  return null;
}

function tryParseCorrection(text, pendingItems) {
  // Check for remove intent: e.g. "खाने वाला हटा दो" / "remove food"
  if (/(?:हटा|hata|remove|delete|निकाल|nikaal)/i.test(text)) {
    const cat = findFirstCategory(text);
    if (cat) {
      return {
        intent: 'REMOVE_PENDING_EXPENSE',
        removeTargets: [{ targetCategory: cat }],
        confidence: 0.9,
      };
    }
  }

  const category = findFirstCategory(text);
  const amountPaise = extractMonetaryAmountWithSelfCorrection(text);

  if (!amountPaise) {
    return null;
  }

  if (category) {
    const matching = pendingItems.filter((item) => item.category === category);
    if (matching.length > 1) {
      return {
        intent: 'CORRECT_EXPENSE',
        ambiguities: [{
          type: 'AMBIGUOUS_CORRECTION_TARGET',
          message: `Multiple pending ${category} expenses found. Please clarify which one to update.`,
          candidateIds: matching.map((m) => m.id),
        }],
        confidence: 0.8,
      };
    }

    return {
      intent: 'CORRECT_EXPENSE',
      corrections: [{
        ...(matching[0] ? { targetItemId: matching[0].id } : {}),
        targetCategory: category,
        newAmountPaise: amountPaise,
      }],
      confidence: 0.95,
    };
  }

  // No category specified — only unambiguous if there is exactly 1 pending item
  if (pendingItems.length === 1) {
    return {
      intent: 'CORRECT_EXPENSE',
      corrections: [{
        targetItemId: pendingItems[0].id,
        targetCategory: pendingItems[0].category,
        newAmountPaise: amountPaise,
      }],
      confidence: 0.85,
    };
  }

  if (pendingItems.length > 1) {
    return {
      intent: 'CORRECT_EXPENSE',
      ambiguities: [{
        type: 'AMBIGUOUS_CORRECTION_TARGET',
        message: 'Multiple expenses are pending. Which expense should be corrected?',
        candidateIds: pendingItems.map((m) => m.id),
      }],
      confidence: 0.75,
    };
  }

  return null;
}

/**
 * Splits a transcript into expense clauses and extracts items,
 * handling inline self-corrections like "पंचर में 400 नहीं 450".
 */
function tryParseExpenses(text) {
  // Split on commas, "और", "aur", "and", "तथा"
  const rawClauses = text
    .split(/(?:,|\b(?:aur|and|tatha)\b|और|तथा)/i)
    .map((c) => c.trim())
    .filter(Boolean);

  // Merge clauses where a category was followed by a separate clause? No, wait:
  // In "डीजल में 3000 पंचर में 400 नहीं 450 और खाने में 200 लगे",
  // splitting on और gives:
  // ["डीजल में 3000 पंचर में 400 नहीं 450", "खाने में 200 लगे"]
  // So we also need to split within a clause whenever a new category keyword appears!
  const clauses = [];
  for (const rc of rawClauses) {
    clauses.push(...splitByCategoryBoundaries(rc));
  }

  const expenses = [];
  const missingFields = [];
  const ambiguities = [];
  const unresolvedFragments = [];

  for (const clause of clauses) {
    const category = findFirstCategory(clause);
    const amountPaise = extractMonetaryAmountWithSelfCorrection(clause);

    if (category && amountPaise !== null) {
      expenses.push({ category, amountPaise, description: '' });
    } else if (category && amountPaise === null) {
      if (monetaryTokens(clause).some(token => !isMoneyToken(token))) unresolvedFragments.push(clause);
      // Check if clause had an invalid/oversized number
      if (/\d/.test(clause)) {
        ambiguities.push({
          type: 'AMBIGUOUS_AMOUNT',
          message: `Invalid or out-of-range amount in "${clause}"`,
          fragment: clause,
        });
      } else {
        missingFields.push({ field: 'amount', category, fragment: clause });
      }
    } else if (!category && amountPaise !== null) {
      missingFields.push({ field: 'category', amountPaise, fragment: clause });
    } else {
      const evidence = moneyEvidence(clause);
      if (evidence.invalid) ambiguities.push({ type: 'AMBIGUOUS_AMOUNT', message: 'रकम ठीक से समझ नहीं आई। रकम फिर बताइए।', fragment: clause });
      else if (evidence.amounts.length === 1) missingFields.push({ field: 'category', amountPaise: evidence.amounts[0], fragment: clause });
      else unresolvedFragments.push(clause);
    }
  }

  // If nothing at all was understood
  if (expenses.length === 0 && missingFields.length === 0 && ambiguities.length === 0) {
    return null;
  }

  // If there are unresolved fragments alongside expenses, do not silently drop them
  if (unresolvedFragments.length > 0 && expenses.length > 0) {
    ambiguities.push({
      type: 'UNRESOLVED_FRAGMENT',
      message: `Could not understand part of the command: "${unresolvedFragments.join(', ')}"`,
      fragment: unresolvedFragments.join(', '),
    });
  }

  return {
    intent: 'ADD_EXPENSE',
    expenses,
    missingFields,
    ambiguities,
    ...(unresolvedFragments.length > 0 ? { unresolvedText: unresolvedFragments.join(', ') } : {}),
    confidence: unresolvedFragments.length === 0 && ambiguities.length === 0 ? 0.95 : 0.6,
  };
}

/**
 * Splits a multi-expense phrase without conjunctions like
 * "डीजल में 3000 पंचर में 400 नहीं 450" into ["डीजल में 3000", "पंचर में 400 नहीं 450"].
 */
function splitByCategoryBoundaries(phrase) {
  const words = phrase.split(/\s+/).filter(Boolean);
  const segments = [];
  let current = [];
  let seenCategoryInCurrent = false;

  for (const word of words) {
    const cleanWord = word.replace(/[.,!?]/g, '').toLowerCase();
    const isCat = SYNONYM_TO_CATEGORY.has(cleanWord);

    if (isCat && seenCategoryInCurrent && current.length > 0) {
      segments.push(current.join(' '));
      current = [word];
      seenCategoryInCurrent = true;
    } else {
      if (isCat) seenCategoryInCurrent = true;
      current.push(word);
    }
  }

  if (current.length > 0) {
    segments.push(current.join(' '));
  }
  return segments;
}

/**
 * Handles inline self-corrections like "पंचर में 400 नहीं 450" -> 45000 paise.
 * Splits on correction markers ("नहीं", "nahi", "बल्कि", "instead") and takes the last valid amount.
 */
function extractMonetaryAmountWithSelfCorrection(clause) {
  if (INLINE_SELF_CORRECTION.test(clause)) {
    const parts = clause.split(/(?:^|\s)(?:nahi|balki|instead|नहीं|बल्कि)(?=\s|$)/i);
    // Never fall back to the amount explicitly rejected by the speaker.
    return extractMonetaryAmountFromClause(parts.at(-1));
  }
  return extractMonetaryAmountFromClause(clause);
}

/**
 * Strips category keywords and filler verbs from a clause and parses the monetary amount.
 */
function monetaryTokens(clause) {
  // Remove known category words and common Hindi/Hinglish filler words
  const fillerWords = new Set([
    'में', 'mein', 'me', 'ka', 'ke', 'ki', 'का', 'के', 'की', 'ही', 'तो', 'बस',
    'भाई', 'भैया', 'जी', 'साहब', 'मैंने', 'हमने', 'आज', 'अभी', 'लिया', 'ली', 'लिए', 'bhai', 'bhaiya', 'ji', 'maine', 'hamne', 'liya',
    'लगे', 'लगा', 'lage', 'laga', 'हुए', 'हुआ', 'hue', 'hua',
    'भरवाया', 'भराया', 'डलवाया', 'बनवाने', 'बनवाया', 'खर्च', 'खर्चा', 'रकम', 'बदलकर',
    'bharwaya', 'dalwaya', 'banwane', 'banwaya', 'kharch', 'kharcha',
    'था', 'थी', 'थे', 'tha', 'thi', 'the',
    'है', 'हैं', 'hai', 'hain',
    'पर', 'par', 'pe', 'पे', 'को', 'ko',
    'नहीं', 'nahi', 'बल्कि', 'balki', 'instead',
    'कर', 'kar', 'kardo', 'wala', 'वाला',
    'for', 'on', 'spent', 'paid', 'rs', 'inr',
  ]);

  const tokens = clause.replace(/(?:^|\s)(?:कर\s+दो|kar\s+do)(?=\s|$)/gi, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/[!?]|[.,]$/g, ''))
    .filter(Boolean)
    .filter((t) => {
      const lower = t.toLowerCase();
      // Bounded Hindi refuelling/repair verb variations, not arbitrary dropped
      // words, category guessing or approximate monetary matching.
      const expenseVerb = /^(?:भरवा|डलवा|बनवा)[\p{L}\p{M}]{0,8}$/u.test(lower);
      return !SYNONYM_TO_CATEGORY.has(lower) && !fillerWords.has(lower) && !expenseVerb;
    });

  return tokens;
}

function extractMonetaryAmountFromClause(clause) {
  const tokens = monetaryTokens(clause);
  if (tokens.length === 0) return null;

  // Try parsing the entire remaining token sequence first (e.g. "साढ़े चार सौ", "डेढ़ हजार", "3000")
  const direct = parseHindiMoneyToPaise(tokens.join(' '));
  if (direct !== null) return direct;

  // Unknown or invalid fragments must not be silently discarded.

  return null;
}

function findFirstCategory(text) {
  const words = text.split(/\s+/);
  for (const w of words) {
    const clean = w.replace(/[.,!?]/g, '').toLowerCase();
    if (SYNONYM_TO_CATEGORY.has(clean)) {
      return SYNONYM_TO_CATEGORY.get(clean);
    }
  }
  return null;
}

function hasMultipleDistinctCategories(text) {
  const found = new Set();
  for (const w of text.split(/\s+/)) {
    const clean = w.replace(/[.,!?]/g, '').toLowerCase();
    if (SYNONYM_TO_CATEGORY.has(clean)) {
      found.add(SYNONYM_TO_CATEGORY.get(clean));
    }
  }
  return found.size > 1;
}

// Shared grounding vocabulary; Gemini may interpret syntax, but cannot invent a category.
export function transcriptCategories(text) {
  return [...new Set(text.split(/\s+/).map(w => SYNONYM_TO_CATEGORY.get(w.replace(/[.,!?]/g, '').toLowerCase())).filter(Boolean))];
}
