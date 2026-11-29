import { parseWithRules } from '../providers/rulesProvider.js';
import { normalizeTranscript } from './transcriptNormalizer.js';
import { isMoneyToken, parseHindiMoneyToPaise } from './hindiNumberParser.js';

// Alternatives are evidence of uncertainty, never authority to replace the
// primary transcript or to choose a different category/amount by confidence.
export function alternativesDisagree(transcript, alternatives = [], context = {}) {
  const signature = text => {
    const data = parseWithRules(text, context);
    if (['CONFIRM', 'CANCEL'].includes(data.intent)) return data.intent;
    let uncertainAmounts = [];
    if (!data.expenses.length && !data.corrections.length && !data.missingFields.some(m => m.amountPaise)) {
      let run = [];
      const flush = () => { if (run.length) uncertainAmounts.push(parseHindiMoneyToPaise(run.join(' ')) ?? `invalid:${run.join(' ')}`); run = []; };
      for (const token of normalizeTranscript(text).split(/\s+/).map(t => t.replace(/[,.!?]$/g, ''))) {
        if (isMoneyToken(token)) run.push(token); else flush();
      }
      flush();
    }
    return JSON.stringify({
      expenses: data.expenses.map(e => [e.category, e.amountPaise]),
      corrections: data.corrections.map(c => [c.targetCategory, c.newAmountPaise]),
      missing: data.missingFields.map(m => [m.category, m.amountPaise]),
      uncertainAmounts,
    });
  };
  const original = signature(transcript);
  return alternatives.some(text => signature(text) !== original);
}
