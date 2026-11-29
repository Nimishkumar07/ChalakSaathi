import { describe, it, expect, vi } from 'vitest';
import { createSessionState, processConversationTurn } from '../src/voice/conversationEngine.js';
import { parseHindiMoneyToPaise } from '../src/voice/parsers/hindiNumberParser.js';
import { parseWithRules } from '../src/voice/providers/rulesProvider.js';
import { compareRecognitionAlternatives } from '../src/voice/parsers/recognitionAlternatives.js';
import { parseWithGemini } from '../src/voice/providers/geminiProvider.js';
import { routeVoiceTranscript } from '../src/voice/providers/providerRouter.js';

const turn = (s, transcript, alternatives = [], deps = {}) => processConversationTurn(s, { transcript, alternatives, revision: s.revision, requestId: crypto.randomUUID() }, deps);
const client = data => ({ models: { generateContent: vi.fn().mockResolvedValue({ text: JSON.stringify(data) }) } });
describe('M5.2 developer-observed transcripts as automated fixtures, not physical speech', () => {
  it('accepts 3000 का डीजल भरवारा without changing the recognized text', async () => {
    const s = createSessionState(); const r = await turn(s, '3000 का डीजल भरवारा');
    expect(s.pendingAction.expenses).toMatchObject([{ category: 'fuel', amountPaise: 300000 }]);
    expect(r.result.normalizedTranscript).toBe('3000 का डीजल भरवारा');
  });
  it('accepts common polite and first-person filler without dropping arbitrary unknown words', async () => {
    const s = createSessionState(); await turn(s, 'भाई मैंने तीन हजार का डीजल भरवा लिया है'); expect(s.pendingAction.totalPaise).toBe(300000);
    const unknown = createSessionState(); await turn(unknown, 'diesel 400 xyz'); expect(unknown.pendingAction).toBeNull();
  });
  it('clarifies 4.500 without guessing either the category or amount', async () => {
    const s = createSessionState(); await turn(s, 'पिक्चर बनाने में 4.500 लगे');
    expect(s.pendingAction).toBeNull(); expect(s.clarificationContext.field).toBe('amount'); expect(s.clarificationContext.category).toBeUndefined();
    await turn(s, 'साढ़े चार सौ'); expect(s.pendingAction).toBeNull();
    expect(s.clarificationContext).toMatchObject({ field: 'category', amountPaise: 45000 });
    await turn(s, 'पंचर'); expect(s.pendingAction.expenses).toMatchObject([{ category: 'maintenance', amountPaise: 45000 }]);
  });
  it('retains maintenance and the existing draft for malformed 430 सौ, then accepts amount-only clarification', async () => {
    const s = createSessionState(); await turn(s, 'डीजल तीन हजार'); const original = structuredClone(s.pendingAction);
    await turn(s, 'पंचर बनवाने में 430 सौ रुपए लगे');
    expect(s.pendingAction).toEqual(original); expect(s.clarificationContext).toMatchObject({ field: 'amount', category: 'maintenance' });
    expect((await turn(s, 'हां')).result.savedBatchId).toBeUndefined();
    await turn(s, 'साढ़े चार सौ'); expect(s.pendingAction.totalPaise).toBe(345000);
  });
  it.each([['कुछ अस्पष्ट शब्द'], ['खाने में कुछ अस्पष्ट लगे'], ['खाने में 400 कुछ अस्पष्ट लगे'], ['khana 400'], ['खाने में चार सौ लगे']])('accepts the clear food primary with non-conflicting alternatives %s', async alternatives => {
    const s = createSessionState(); await turn(s, 'खाने में 400 लगे', [alternatives]);
    expect(s.pendingAction.totalPaise).toBe(40000); expect(s.clarificationContext).toBeNull();
  });
});
describe('M5.2 meaningful alternative evidence and natural conversation', () => {
  it.each(['खाने में 500 लगे', '500 अस्पष्ट', 'खाना 4.500'])('asks for the uncertain amount on genuine evidence: %s', async alternative => {
    const s = createSessionState(); await turn(s, 'डीजल 3000'); const before = structuredClone(s.pendingAction);
    const r = await turn(s, 'खाने में 400 लगे', [alternative]);
    expect(s.pendingAction).toEqual(before); expect(s.clarificationContext).toMatchObject({ field: 'amount', category: 'food' });
    expect(r.result.savedBatchId).toBeUndefined(); await turn(s, '450'); expect(s.pendingAction.totalPaise).toBe(345000);
  });
  it('asks only for category when amount agrees but categories differ', async () => {
    const s = createSessionState(); await turn(s, 'खाने में 400 लगे', ['डीजल में 400 लगे']);
    expect(s.pendingAction).toBeNull(); expect(s.clarificationContext).toMatchObject({ field: 'category', amountPaise: 40000 });
    await turn(s, 'खाना'); expect(s.pendingAction.expenses).toMatchObject([{ category: 'food', amountPaise: 40000 }]);
  });
  it('does not turn conflicting yes/no or embedded conflicting controls into save authority', async () => {
    const s = createSessionState(); await turn(s, 'food 200'); const before = structuredClone(s.pendingAction);
    expect((await turn(s, 'yes', ['no'])).result.persistenceSkipped).toBeUndefined();
    expect((await turn(s, 'yes', ['हाँ नहीं'])).result.persistenceSkipped).toBeUndefined(); expect(s.pendingAction).toEqual(before);
  });
  it('accumulates the exact multi-capture example, corrects in place and requires explicit confirmation', async () => {
    const s = createSessionState(); const commit = vi.fn().mockResolvedValue({ success: true, batchId: 'synthetic-executor-test' });
    for (const text of ['तीन हजार का डीजल भरवाया', 'पंचर बनवाने में साढ़े चार सौ लगे', 'और खाने में दो सौ']) await turn(s, text);
    expect(s.pendingAction.totalPaise).toBe(365000); const ids = s.pendingAction.expenses.map(i => i.id);
    await turn(s, 'नहीं खाना तीन सौ का था'); expect(s.pendingAction.totalPaise).toBe(375000); expect(s.pendingAction.expenses.map(i => i.id)).toEqual(ids);
    expect(commit).not.toHaveBeenCalled();
    await turn(s, 'हाँ कर दो', [], { actionExecutor: { commitExpenses: commit } }); expect(commit).toHaveBeenCalledTimes(1);
    expect(commit.mock.calls[0][0].expenses.map(i => i.amountPaise)).toEqual([300000, 45000, 30000]);
  });
  it('keeps an unrelated complete addition and read-only query while clarification remains active', async () => {
    const s = createSessionState(); await turn(s, 'डीजल 3000'); await turn(s, 'पंचर 430 सौ'); await turn(s, 'और खाने में दो सौ');
    expect(s.pendingAction.totalPaise).toBe(320000); expect(s.clarificationContext.category).toBe('maintenance');
    const before = structuredClone({ pending: s.pendingAction, clarification: s.clarificationContext });
    await turn(s, 'कितना पैसा बचा है'); expect({ pending: s.pendingAction, clarification: s.clarificationContext }).toEqual(before);
    await turn(s, 'नहीं'); expect(s.pendingAction.totalPaise).toBe(320000); expect(s.clarificationContext).toBeNull();
    await turn(s, 'पंचर 450 रुपये ही लगे'); expect(s.pendingAction.totalPaise).toBe(365000);
    await turn(s, 'नहीं'); expect(s.pendingAction).toBeNull(); expect(s.state).toBe('cancelled');
  });
  it('queues a new unresolved expense without losing the first clarification', async () => {
    const s = createSessionState(); await turn(s, 'डीजल 3000'); await turn(s, 'पंचर 430 सौ'); await turn(s, 'टोल');
    expect(s.clarificationContext.category).toBe('maintenance'); expect(s.clarificationContext.queue).toHaveLength(1);
    const r = await turn(s, '450'); expect(s.pendingAction.totalPaise).toBe(345000); expect(s.clarificationContext.category).toBe('toll'); expect(r.result.requiresConfirmation).toBe(false); expect(r.result.responseText).not.toContain('सेव कर दूँ');
    await turn(s, '100'); expect(s.pendingAction.totalPaise).toBe(355000); expect(s.clarificationContext).toBeNull();
  });
  it('preserves the unresolved item when an explicit new expense uses the same category', async () => {
    const s = createSessionState(); await turn(s, 'पंचर 430 सौ'); await turn(s, 'और पंचर 200 लगे');
    expect(s.pendingAction.totalPaise).toBe(20000); expect(s.clarificationContext.category).toBe('maintenance');
    await turn(s, '450'); expect(s.pendingAction.expenses.map(i => i.amountPaise)).toEqual([20000,45000]); expect(s.pendingAction.totalPaise).toBe(65000);
  });
  it('resolves a malformed correction by replacing its existing target, not appending', async () => {
    const s = createSessionState(); await turn(s, 'डीजल 3000'); await turn(s, 'नहीं डीजल 430 सौ था');
    expect(s.clarificationContext.operation).toBe('correction'); await turn(s, '450');
    expect(s.pendingAction.expenses).toHaveLength(1); expect(s.pendingAction.totalPaise).toBe(45000);
    const absent = createSessionState(); await turn(absent, 'food 200'); await turn(absent, 'नहीं डीजल 430 सौ था'); await turn(absent, '450');
    expect(absent.pendingAction.expenses).toHaveLength(1); expect(absent.pendingAction.totalPaise).toBe(20000); expect(absent.clarificationContext.operation).toBe('correction');
  });
  it('retains single-utterance multi-expense support', async () => {
    const s = createSessionState(); await turn(s, 'डीजल तीन हजार और पंचर साढ़े चार सौ और खाने में दो सौ'); expect(s.pendingAction.totalPaise).toBe(365000); expect(s.pendingAction.expenses).toHaveLength(3);
  });
  it('treats explicit और as a new expense even when its past-tense category already exists', async () => {
    const s = createSessionState(); await turn(s, 'food 200'); await turn(s, 'और खाना 300 का था');
    expect(s.pendingAction.expenses.map(i => i.amountPaise)).toEqual([20000,30000]); expect(s.pendingAction.totalPaise).toBe(50000);
  });
  it('rejects only the unresolved item and preserves valid deferred items on clarification नहीं', async () => {
    const s = createSessionState(); await turn(s, 'food 200'); await turn(s, 'diesel 3000 aur toll'); await turn(s, 'नहीं');
    expect(s.pendingAction.expenses.map(i => [i.category,i.amountPaise])).toEqual([['food',20000],['fuel',300000]]);
    expect(s.pendingAction.totalPaise).toBe(320000); expect(s.clarificationContext).toBeNull(); expect(s.state).toBe('awaiting_confirmation');
  });
  it('resolves an ambiguous correction at the twenty-item cap without creating item 21', async () => {
    const s = createSessionState(); await turn(s, 'diesel 3000'); for (let i = 0; i < 19; i++) await turn(s, 'food 1');
    await turn(s, 'नहीं डीजल 430 सौ था'); expect(s.clarificationContext.operation).toBe('correction'); await turn(s, '450');
    expect(s.pendingAction.expenses).toHaveLength(20); expect(s.pendingAction.expenses[0].amountPaise).toBe(45000);
  });
  it('does not treat filler-only secondary evidence as a semantic disagreement', () => expect(compareRecognitionAlternatives('खाने में 400 लगे', ['कुछ अस्पष्ट शब्द']).conflict).toBe(false));
  it('retains the clear components when alternatives disagree on one named component of a mixed utterance', async () => {
    const s = createSessionState(); const r = await turn(s, 'डीजल 3000 और खाना 400', ['खाना 500']);
    expect(s.pendingAction).toBeNull(); expect(s.clarificationContext.category).toBe('food'); expect(r.result.responseText).toContain('400 या 500');
    await turn(s, '450'); expect(s.pendingAction.expenses.map(i => [i.category,i.amountPaise])).toEqual([['fuel',300000],['food',45000]]);
  });
  it('asks for a complete restatement when a mixed-utterance disagreement cannot be localized', async () => {
    const s = createSessionState(); await turn(s, 'toll 100'); const before = structuredClone(s.pendingAction);
    const r = await turn(s, 'डीजल 3000 और खाना 400', ['500 लगे']); expect(s.pendingAction).toEqual(before); expect(s.clarificationContext).toBeNull(); expect(r.result.responseText).toContain('पूरी नई सूची');
    const duplicate = createSessionState(); const repeated = await turn(duplicate, 'food 100 and food 200', ['food 300']);
    expect(duplicate.pendingAction).toBeNull(); expect(duplicate.clarificationContext).toBeNull(); expect(repeated.result.responseText).toContain('पूरी नई सूची');
  });
  it('does not silently choose addition over correction of an existing item', async () => {
    const s = createSessionState(); await turn(s, 'food 200'); const before = structuredClone(s.pendingAction);
    const r = await turn(s, 'खाना 400 लगे', ['नहीं खाना 400 था']); expect(s.pendingAction).toEqual(before); expect(r.result.responseText).toContain('नया खर्च');
  });
  it('keeps a clear read-only query read-only despite irrelevant monetary alternatives', async () => {
    const s = createSessionState(); await turn(s, 'food 200'); const before = structuredClone(s.pendingAction);
    const r = await turn(s, 'कितना पैसा बचा है', ['450 बचे हैं']); expect(r.result.intent).toBe('QUERY_BALANCE'); expect(s.pendingAction).toEqual(before); expect(s.clarificationContext).toBeNull();
  });
});
describe('M5.2 provider context and numerical grounding', () => {
  it.each(['430 सौ', '4.500', '400 450'])('never repairs or harvests subamounts of %s', async text => {
    expect(parseHindiMoneyToPaise(text)).toBeNull();
    const result = await parseWithGemini(`पंचर ${text}`, {}, { client: client({ intent: 'ADD_EXPENSE', expenses: [{ category: 'maintenance', amountPaise: 43000 }] }) }); expect(result.ok).toBe(false);
  });
  it('provides bounded pending/alternative/clarification context and validates grounded output', async () => {
    const ai = client({ intent: 'PROVIDE_MISSING_INFO', missingFields: [{ field: 'category', amountPaise: 45000, category: 'maintenance' }] });
    const context = { state: 'clarifying', pendingItems: [{ id: 'fuel', category: 'fuel', amountPaise: 300000 }], alternatives: ['450 रुपये'], clarificationContext: { field: 'amount', category: 'maintenance' } };
    const r = await parseWithGemini('खर्च की रकम 450', context, { client: ai }); expect(r.ok).toBe(true);
    const prompt = ai.models.generateContent.mock.calls[0][0].contents; expect(prompt).toContain('clarification'); expect(prompt).toContain('maintenance'); expect(prompt).toContain('alternatives');
  });
  it('uses a grounded model interpretation to resolve the active field rather than duplicating the expense', async () => {
    const s = createSessionState(); await turn(s, 'पंचर 430 सौ');
    const ai = client({ intent: 'ADD_EXPENSE', expenses: [{ category: 'maintenance', amountPaise: 45000 }] });
    await turn(s, 'पंचर 450 banwaakar', [], { routerOptions: { geminiClient: ai } });
    expect(s.clarificationContext).toBeNull(); expect(s.pendingAction.expenses).toHaveLength(1); expect(s.pendingAction.totalPaise).toBe(45000);
  });
  it('preserves optional configured/keyless/malformed/quota provider paths', async () => {
    const text = 'diesel 3000 bharwaakar';
    const ai = client({ intent: 'ADD_EXPENSE', expenses: [{ category: 'fuel', amountPaise: 300000 }] });
    expect((await routeVoiceTranscript(text, {}, { geminiClient: ai })).provider).toBe('gemini');
    expect((await routeVoiceTranscript(text, {}, { allowGemini: false })).provider).toBe('rules');
    ai.models.generateContent.mockResolvedValueOnce({ text: '{bad' }); expect((await routeVoiceTranscript(text, {}, { geminiClient: ai })).fallbackReason).toBe('GEMINI_INVALID_JSON');
    ai.models.generateContent.mockRejectedValueOnce({ status: 429 }); expect((await routeVoiceTranscript(text, {}, { geminiClient: ai })).fallbackReason).toBe('GEMINI_ERROR');
  });
});
