import { normalizeTranscript } from './transcriptNormalizer.js';
import { isMoneyToken, parseHindiMoneyToPaise } from './hindiNumberParser.js';

// Parse complete adjacent number expressions, never a convenient substring of
// malformed speech (430 सौ, 4.500, 400 450). No fuzzy numerical repair.
export function moneyEvidence(text) {
  const normalized = normalizeTranscript(text);
  const amounts = [], invalidRuns = [];
  let run = [];
  const flush = () => {
    if (run.length) {
      const amount = parseHindiMoneyToPaise(run.join(' '));
      if (amount === null) invalidRuns.push(run.join(' ')); else amounts.push(amount);
    }
    run = [];
  };
  for (const token of normalized.split(/\s+/).map(t => t.replace(/[,!?]$/g, '').replace(/\.$/, ''))) {
    if (isMoneyToken(token)) run.push(token); else flush();
  }
  flush();
  return { amounts, invalid: invalidRuns.length > 0 || /(?:^|\s)-\s*\d|\bminus\b|माइनस/i.test(normalized), invalidRuns };
}
