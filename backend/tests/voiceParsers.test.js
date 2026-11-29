import { describe, it, expect } from 'vitest';
import {
  normalizeTranscript,
  normalizeDevanagariDigits,
  normalizeCurrencySymbols,
} from '../src/voice/parsers/transcriptNormalizer.js';
import { parseHindiMoneyToPaise } from '../src/voice/parsers/hindiNumberParser.js';
import { parseWithRules } from '../src/voice/providers/rulesProvider.js';
import { validateProviderOutput } from '../src/voice/schemas/intentSchema.js';

describe('Transcript Normalizer', () => {
  it('converts Devanagari digits to Arabic digits', () => {
    expect(normalizeDevanagariDigits('डीजल में ३००० और खाना में २५० लगे')).toBe(
      'डीजल में 3000 और खाना में 250 लगे'
    );
  });

  it('normalizes currency symbols and Indian number commas', () => {
    expect(normalizeCurrencySymbols('₹3000 और Rs. 450 रुपये')).toContain('3000');
    expect(normalizeTranscript('डीजल में ₹1,50,000 लगे।')).toBe('डीजल में 150000 लगे');
  });

  it('preserves meaningful correction words (नहीं, nahi, बल्कि, instead)', () => {
    const out = normalizeTranscript('डीजल में 3000 पंचर में 400 नहीं 450 और खाने में ₹200 लगे');
    expect(out).toContain('नहीं');
    expect(normalizeTranscript('Nahi, diesel 4200 tha.')).toContain('nahi');
    expect(normalizeTranscript('400 instead 450')).toContain('instead');
  });
});

describe('Hindi Number Parser', () => {
  it.each([
    ['तीन हजार', 300000],
    ['teen hazaar', 300000],
    ['डेढ़ हजार', 150000],
    ['dedh hazaar', 150000],
    ['ढाई हजार', 250000],
    ['dhai hazaar', 250000],
    ['पच्चीस सौ', 250000],
    ['pachees sau', 250000],
    ['साढ़े चार सौ', 45000],
    ['saadhe chaar sau', 45000],
    ['सवा सौ', 12500],
    ['पौने दो हजार', 175000],
    ['दो लाख', 20000000],
    ['₹2500', 250000],
    ['4,500', 450000],
  ])('parses "%s" -> %d paise', (input, expectedPaise) => {
    expect(parseHindiMoneyToPaise(input)).toBe(expectedPaise);
  });

  it('rejects negative, zero, invalid, and out-of-range amounts', () => {
    expect(parseHindiMoneyToPaise('-500')).toBeNull();
    expect(parseHindiMoneyToPaise('0')).toBeNull();
    expect(parseHindiMoneyToPaise('minus 200')).toBeNull();
    expect(parseHindiMoneyToPaise('999999999')).toBeNull();
    expect(parseHindiMoneyToPaise('kuch nahi')).toBeNull();
  });
});

describe('Rules Provider — 8 Actual Observed Speech Transcripts', () => {
  it('handles the exact punctuated M5 Hindi hero and replaces the named fuel amount', () => {
    const draft = parseWithRules('डीजल में 4500, पंचर में 350 और खाने में 200 रुपये लगे।');
    expect(draft.expenses.reduce((sum, item) => sum + item.amountPaise, 0)).toBe(505000);
    const corrected = parseWithRules('नहीं, डीजल में 4200 लगे थे।', { state: 'awaiting_confirmation', pendingItems: draft.expenses.map((item, i) => ({ ...item, id: `item-${i}` })) });
    expect(corrected.intent).toBe('CORRECT_EXPENSE');
    expect(corrected.corrections).toEqual([{ targetItemId: 'item-0', targetCategory: 'fuel', newAmountPaise: 420000 }]);
    expect(corrected.expenses).toEqual([]); expect(corrected.ambiguities).toEqual([]);
  });
  it('1. डीजल में ₹3000 लगे', () => {
    const res = parseWithRules('डीजल में ₹3000 लगे');
    expect(res.intent).toBe('ADD_EXPENSE');
    expect(res.expenses).toEqual([
      { category: 'fuel', amountPaise: 300000, description: '' },
    ]);
  });

  it('2. डीजल में 4500 और पंचर में 350 लगे', () => {
    const res = parseWithRules('डीजल में 4500 और पंचर में 350 लगे');
    expect(res.intent).toBe('ADD_EXPENSE');
    expect(res.expenses).toEqual([
      { category: 'fuel', amountPaise: 450000, description: '' },
      { category: 'maintenance', amountPaise: 35000, description: '' },
    ]);
  });

  it('3. डीजल में 3000 पंचर में 400 नहीं 450 और खाने में ₹200 लगे (self-correction -> 365000 paise)', () => {
    const res = parseWithRules('डीजल में 3000 पंचर में 400 नहीं 450 और खाने में ₹200 लगे');
    expect(res.intent).toBe('ADD_EXPENSE');
    expect(res.expenses).toEqual([
      { category: 'fuel', amountPaise: 300000, description: '' },
      { category: 'maintenance', amountPaise: 45000, description: '' },
      { category: 'food', amountPaise: 20000, description: '' },
    ]);
    const total = res.expenses.reduce((s, e) => s + e.amountPaise, 0);
    expect(total).toBe(365000);
  });

  it('4. नहीं डीजल 4200 था (contextual correction)', () => {
    const res = parseWithRules('नहीं डीजल 4200 था', {
      state: 'awaiting_confirmation',
      pendingItems: [{ id: 'item-1', category: 'fuel', amountPaise: 450000 }],
    });
    expect(res.intent).toBe('CORRECT_EXPENSE');
    expect(res.corrections).toEqual([
      { targetItemId: 'item-1', targetCategory: 'fuel', newAmountPaise: 420000 },
    ]);
  });

  it('5. हां सेव कर दो', () => {
    const res = parseWithRules('हां सेव कर दो');
    expect(res.intent).toBe('CONFIRM');
  });

  it('6. कितना पैसा बचा है', () => {
    const res = parseWithRules('कितना पैसा बचा है');
    expect(res.intent).toBe('QUERY_BALANCE');
  });

  it('7. डेढ़ हजार रुपए (missing category when idle, clarification when clarifying)', () => {
    const idleRes = parseWithRules('डेढ़ हजार रुपए', { state: 'idle' });
    expect(idleRes.intent).toBe('ADD_EXPENSE');
    expect(idleRes.expenses).toEqual([]);
    expect(idleRes.missingFields).toEqual([{ field: 'category', amountPaise: 150000, fragment: 'डेढ़ हजार' }]);

    const clarifyRes = parseWithRules('डेढ़ हजार रुपए', { state: 'clarifying' });
    expect(clarifyRes.intent).toBe('PROVIDE_MISSING_INFO');
    expect(clarifyRes.missingFields).toEqual([{ field: 'category', amountPaise: 150000 }]);
  });

  it('8. ₹2500 (missing category when idle, clarification when clarifying)', () => {
    const idleRes = parseWithRules('₹2500', { state: 'idle' });
    expect(idleRes.intent).toBe('ADD_EXPENSE');
    expect(idleRes.missingFields[0]).toMatchObject({ field: 'category', amountPaise: 250000 });

    const clarifyRes = parseWithRules('₹2500', { state: 'clarifying' });
    expect(clarifyRes.intent).toBe('PROVIDE_MISSING_INFO');
    expect(clarifyRes.missingFields[0]).toMatchObject({ field: 'category', amountPaise: 250000 });
  });
});

describe('Edge Cases & Schema Validation', () => {
  it('detects missing amount when only category is spoken', () => {
    const res = parseWithRules('डीजल में लगे');
    expect(res.intent).toBe('ADD_EXPENSE');
    expect(res.missingFields).toHaveLength(1);
    expect(res.missingFields[0]).toMatchObject({ field: 'amount', category: 'fuel' });
  });

  it('detects ambiguous correction when multiple items share a category', () => {
    const res = parseWithRules('नहीं डीजल 4200 था', {
      state: 'awaiting_confirmation',
      pendingItems: [
        { id: 'item-1', category: 'fuel', amountPaise: 300000 },
        { id: 'item-2', category: 'fuel', amountPaise: 150000 },
      ],
    });
    expect(res.intent).toBe('CORRECT_EXPENSE');
    expect(res.ambiguities).toHaveLength(1);
    expect(res.ambiguities[0].type).toBe('AMBIGUOUS_CORRECTION_TARGET');
  });

  it('rejects negative and invalid amounts without inventing data', () => {
    const negRes = parseWithRules('डीजल में -500 लगे');
    expect(negRes.intent).toBe('UNKNOWN');
    expect(negRes.expenses).toEqual([]);
    expect(negRes.ambiguities[0].type).toBe('AMBIGUOUS_AMOUNT');
  });

  it('does not treat embedded affirmative words as CONFIRM', () => {
    const res = parseWithRules('हां डीजल में 500 लगे');
    expect(res.intent).not.toBe('CONFIRM');
  });

  it('rejects invalid provider output in Zod schema', () => {
    const invalid = validateProviderOutput({
      intent: 'ADD_EXPENSE',
      expenses: [{ category: 'invalid_cat', amountPaise: -100 }],
    });
    expect(invalid.ok).toBe(false);
  });
});
