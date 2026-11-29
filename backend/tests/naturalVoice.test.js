import { describe, it, expect, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import { parseWithRules } from '../src/voice/providers/rulesProvider.js';
import { routeVoiceTranscript } from '../src/voice/providers/providerRouter.js';
import { createSessionState, processConversationTurn } from '../src/voice/conversationEngine.js';
import { requestLimit } from '../src/middleware/requestLimits.js';

const turn = (s, transcript, extra = {}) => processConversationTurn(s, { transcript, requestId: crypto.randomUUID(), revision: s.revision, ...extra });
const context = { state: 'awaiting_confirmation', pendingItems: [{ id: 'fuel', category: 'fuel', amountPaise: 450000 }, { id: 'food', category: 'food', amountPaise: 20000 }] };
describe('M5.1 deterministic natural voice and contextual control', () => {
  it.each([
    ['डीजल में तीन हजार लगे', 'fuel', 300000], ['तीन हजार का डीजल भरवाया', 'fuel', 300000],
    ['डीजल डलवाया तीन हजार का', 'fuel', 300000], ['पंचर बनवाने में साढ़े चार सौ लगे', 'maintenance', 45000],
    ['ढाबे पर दो सौ खर्च हुए', 'food', 20000], ['teen hazaar ka diesel bharwaya', 'fuel', 300000],
    ['puncture banwane mein saadhe chaar sau lage', 'maintenance', 45000], ['डीजल में ３０００ लगे', 'fuel', 300000],
  ])('parses natural fixture %s', (text, category, amountPaise) => {
    expect(parseWithRules(text)).toMatchObject({ intent: 'ADD_EXPENSE', expenses: [{ category, amountPaise }], ambiguities: [], missingFields: [] });
  });
  it.each(['मेरे पास कितने पैसे बचे हैं', 'अब कितना बचा है', 'कितना एडवांस बाकी है'])('queries remaining funds: %s', text => {
    const result = parseWithRules(text); expect(result.intent).toBe('QUERY_BALANCE'); expect(result.queryFilters?.metric).not.toBe('advance');
  });
  it('recognizes a natural today query', () => expect(parseWithRules('आज कितना खर्च हुआ')).toMatchObject({ intent: 'QUERY_EXPENSES', queryFilters: { period: 'today' } }));
  it('never interprets an English negative as a nine-rupee expense', () => {
    expect(parseWithRules('no').expenses).toEqual([]); expect(parseWithRules('food no').expenses).toEqual([]);
  });
  it.each(['हाँ', 'हां', 'कर दो', 'ठीक है', 'सेव कर दो', 'yes', 'haan', 'kar do'])('recognizes pending-only approval %s', text => expect(parseWithRules(text, context).intent).toBe('CONFIRM'));
  it.each(['नहीं', 'नही', 'ना', 'nahi', 'nahin', 'no', 'रहने दो', 'छोड़ो', 'अभी नहीं', 'मत लिखो', 'मत सेव करो'])('cancels pending only: %s', async text => {
    const s = createSessionState(); await turn(s, 'food 200'); await turn(s, text);
    expect(s.pendingAction).toBeNull(); expect(s.state).toBe('cancelled');
  });
  it.each(['नहीं, डीजल 4200 था', 'नहीं डीजल में 4200 लगे थे', 'डीजल की रकम बदलकर 4200 कर दो'])('corrects before considering cancellation: %s', text => {
    expect(parseWithRules(text, context)).toMatchObject({ intent: 'CORRECT_EXPENSE', corrections: [{ targetCategory: 'fuel', newAmountPaise: 420000 }] });
  });
  it('uses the last explicitly corrected amount, never the rejected amount', () => expect(parseWithRules('नहीं, खाना 200 नहीं 300 था', context)).toMatchObject({ intent: 'CORRECT_EXPENSE', corrections: [{ newAmountPaise: 30000 }] }));
  it('never commits ambiguous approval or changes a completed record on standalone control', async () => {
    const s = createSessionState(); await turn(s, 'food 200'); const before = structuredClone(s.pendingAction);
    const result = await turn(s, 'हाँ नहीं'); expect(result.result.savedBatchId).toBeUndefined(); expect(s.pendingAction).toEqual(before);
    s.pendingAction = null; s.state = 'completed'; const commitId = s.commitId;
    await turn(s, 'नहीं'); await turn(s, 'कर दो'); expect(s.state).toBe('completed'); expect(s.commitId).toBe(commitId);
  });
  it('recovers an incomplete mixed utterance without changing the existing draft before clarification', async () => {
    const s = createSessionState(); await turn(s, 'food 200'); const before = structuredClone(s.pendingAction);
    await turn(s, 'diesel 3000 aur toll'); expect(s.pendingAction).toEqual(before); expect(s.state).toBe('clarifying');
    expect((await turn(s, 'yes')).result.savedBatchId).toBeUndefined();
    await turn(s, 'toll 100'); expect(s.pendingAction.expenses.map(e => [e.category,e.amountPaise])).toEqual([['food',20000],['fuel',300000],['toll',10000]]);
    expect(s.pendingAction.totalPaise).toBe(330000); expect(s.clarificationContext).toBeNull();
  });
  it('keeps the draft and asks in Hindi for invalid money', async () => {
    const s = createSessionState(); await turn(s, 'food 200'); const before = structuredClone(s.pendingAction);
    const r = await turn(s, 'diesel 400 450'); expect(r.result.responseText).toContain('रकम'); expect(r.result.responseText).not.toContain('Invalid'); expect(s.pendingAction).toEqual(before);
  });
  it('keeps clarification active when correcting an existing item of a partial draft', async () => {
    const s = createSessionState(); await turn(s, 'food 200'); await turn(s, 'diesel 3000 aur toll');
    await turn(s, 'नहीं खाना 300 था'); expect(s.state).toBe('clarifying');
    expect((await turn(s, 'yes')).result.savedBatchId).toBeUndefined();
    await turn(s, '100'); expect(s.pendingAction.totalPaise).toBe(340000); expect(s.state).toBe('awaiting_confirmation');
  });
  it('asks for clarification when alternatives disagree, including a confirm/no disagreement', async () => {
    const s = createSessionState(); await turn(s, 'food 200'); const before = structuredClone(s.pendingAction);
    const r = await turn(s, 'diesel 3000', { alternatives: ['diesel 4000'] });
    expect(r.result.responseText).toContain('विकल्पों'); expect(s.pendingAction).toEqual(before);
    expect((await turn(s, 'yes', { alternatives: ['no'] })).result.savedBatchId).toBeUndefined(); expect(s.pendingAction).toEqual(before);
  });
  it('detects disagreeing money even when both phrasings need semantic fallback', async () => {
    const s = createSessionState();
    const r = await turn(s, 'diesel 3000 bharwaakar', { alternatives: ['diesel 4000 bharwaakar'] });
    expect(r.result.responseText).toContain('विकल्पों'); expect(s.pendingAction).toBeNull();
  });
  it('accepts equivalent spoken and numeric alternatives without changing the primary transcript', async () => {
    const s = createSessionState(); const r = await turn(s, 'डीजल तीन हजार', { alternatives: ['डीजल 3000'] });
    expect(s.pendingAction.totalPaise).toBe(300000); expect(r.result.normalizedTranscript).toContain('तीन हजार');
  });
  it('routes unfamiliar phrasing to configured Gemini while preserving grounding and keyless fallback', async () => {
    const generateContent = vi.fn().mockResolvedValue({ text: JSON.stringify({ intent: 'ADD_EXPENSE', expenses: [{ category: 'fuel', amountPaise: 300000 }] }) });
    const options = { geminiClient: { models: { generateContent } } };
    const text = 'diesel 3000 bharwaakar';
    expect((await routeVoiceTranscript(text, {}, options)).provider).toBe('gemini'); expect(generateContent).toHaveBeenCalledTimes(1);
    expect((await routeVoiceTranscript(text, {}, { ...options, allowGemini: false })).provider).toBe('rules');
    generateContent.mockRejectedValueOnce({ status: 429 });
    const unavailable = await routeVoiceTranscript(text, {}, options); expect(unavailable.provider).toBe('rules'); expect(unavailable.fallbackReason).toBe('GEMINI_ERROR');
  });
});

describe('M5.1 real middleware rate buckets', () => {
  it('separates verified identities behind one IP and returns Retry-After without executing rejected writes', async () => {
    const app = express(), executed = vi.fn();
    app.use((req, _res, next) => { req.auth = { workspaceId: 'test', role: 'driver', userId: req.get('X-Test-User') }; next(); });
    app.post('/turn', requestLimit('test-turns', { max: 2, skip: () => false }), (_req, res) => { executed(); res.json({ success: true }); });
    for (let i = 0; i < 2; i++) expect((await request(app).post('/turn').set('X-Test-User', 'a')).status).toBe(200);
    const rejected = await request(app).post('/turn').set('X-Test-User', 'a');
    expect(rejected.status).toBe(429); expect(Number(rejected.headers['retry-after'])).toBeGreaterThan(0); expect(rejected.body.error.policy).toBe('test-turns');
    expect(rejected.body.error.message).toContain('हिसाब सुरक्षित'); expect(executed).toHaveBeenCalledTimes(2);
    expect((await request(app).post('/turn').set('X-Test-User', 'b')).status).toBe(200);
  });
});
