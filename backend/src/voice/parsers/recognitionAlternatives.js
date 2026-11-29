import { parseWithRules, transcriptCategories } from '../providers/rulesProvider.js';
import { normalizeTranscript } from './transcriptNormalizer.js';
import { moneyEvidence } from './moneyEvidence.js';

function evidence(text, context) {
  const data = parseWithRules(text, context), money = moneyEvidence(text);
  const amounts = [...data.expenses.map(e => e.amountPaise), ...data.corrections.map(c => c.newAmountPaise), ...data.missingFields.map(m => m.amountPaise)].filter(v => v !== undefined);
  const categories = transcriptCategories(normalizeTranscript(text));
  let control = ['CONFIRM', 'CANCEL'].includes(data.intent) ? data.intent : null;
  if (!amounts.length && !categories.length && !control) {
    const normalized = normalizeTranscript(text);
    const negative = /(?:^|\s)(?:नहीं|ना|no|nahi)(?=\s|$|[,!?])/i.test(normalized);
    const positive = /(?:^|\s)(?:हां|हाँ|yes|haan)(?=\s|$|[,!?])/i.test(normalized);
    if (negative) control = positive ? 'CONFLICT' : 'CANCEL';
  }
  return { data, amounts: amounts.length ? amounts : money.amounts, categories, invalid: money.invalid, control };
}

// Secondary recognition is uncertainty evidence only. Missing information and
// unparseable filler are not contradictions of an independently clear primary.
export function compareRecognitionAlternatives(transcript, alternatives = [], context = {}) {
  const primary = evidence(transcript, context);
  const result = { conflict: false, field: null, candidates: [...new Set(primary.amounts)], categories: [...primary.categories], deferredItems: [] };
  const disputed = new Set();
  if (['QUERY_BALANCE', 'QUERY_EXPENSES', 'QUERY_LAST_EXPENSE', 'HELP', 'REVIEW_PENDING'].includes(primary.data.intent)) return result;
  for (const text of alternatives) {
    const secondary = evidence(text, context);
    const meaningful = secondary.control || secondary.amounts.length || secondary.categories.length || secondary.invalid;
    if (!meaningful) continue;
    if ((primary.control || secondary.control) && primary.control !== secondary.control) {
      result.conflict = true; result.field = 'control'; return result;
    }
    const changesExisting = data => data.intent === 'CORRECT_EXPENSE' && data.corrections.some(c => context.pendingItems?.some(i => c.targetItemId ? i.id === c.targetItemId : i.category === c.targetCategory));
    if ((primary.data.intent === 'ADD_EXPENSE' && changesExisting(secondary.data)) || (secondary.data.intent === 'ADD_EXPENSE' && changesExisting(primary.data))) {
      result.conflict = true; result.field = 'operation'; return result;
    }
    const amountConflict = secondary.invalid || secondary.amounts.some(a => !primary.amounts.includes(a));
    const categoryConflict = secondary.categories.some(c => !primary.categories.includes(c));
    const pairConflict = secondary.data.expenses.some(item => primary.data.expenses.some(p => p.category === item.category) && !primary.data.expenses.some(p => p.category === item.category && p.amountPaise === item.amountPaise));
    if (amountConflict || categoryConflict || pairConflict) {
      result.conflict = true;
      result.field = amountConflict || pairConflict ? 'amount' : 'category';
      result.candidates = [...new Set([...result.candidates, ...secondary.amounts])].slice(0, 20);
      result.categories = [...new Set([...result.categories, ...secondary.categories])];
      if (primary.data.expenses.length > 1) {
        const category = secondary.categories.length === 1 && primary.categories.includes(secondary.categories[0]) ? secondary.categories[0] : null;
        if (category) disputed.add(category);
        if (!category || disputed.size > 1 || categoryConflict || primary.data.expenses.filter(e => e.category === category).length !== 1) result.needsRestatement = true;
        else if (!result.needsRestatement) {
          result.category = category;
          result.deferredItems = primary.data.expenses.filter(e => e.category !== category);
          result.candidates = [...new Set([...primary.data.expenses.filter(e => e.category === category).map(e => e.amountPaise), ...secondary.amounts])];
        }
      }
    }
  }
  return result;
}
export const alternativesDisagree = (transcript, alternatives, context) => compareRecognitionAlternatives(transcript, alternatives, context).conflict;
