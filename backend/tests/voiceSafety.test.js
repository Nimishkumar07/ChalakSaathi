import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { createSessionState, processConversationTurn } from '../src/voice/conversationEngine.js';
import { parseWithRules } from '../src/voice/providers/rulesProvider.js';
import { routeVoiceTranscript } from '../src/voice/providers/providerRouter.js';
import { parseWithGemini } from '../src/voice/providers/geminiProvider.js';
import { validateProviderOutput } from '../src/voice/schemas/intentSchema.js';

const turn = (s, transcript, requestId = crypto.randomUUID(), deps = {}) =>
  processConversationTurn(s, { transcript, revision: s.revision, requestId }, deps);
const client = output => ({ models: { generateContent: async () => ({ text: JSON.stringify(output) }) } });

describe('M1 safety regressions', () => {
  it.each(['diesel 12.345', 'diesel 999999999', 'diesel 400 450', 'diesel 400 nahi zero', 'diesel 400 nahi unknown', 'diesel 400 xyz', 'डीजल 3000 और अज्ञात 200'])('does not accept a partial or invalid amount: %s', async transcript => {
    const s = createSessionState();
    await turn(s, transcript);
    expect(s.pendingAction).toBeNull();
  });
  it.each([['diesel 12.50', 1250], ['डीजल दो हजार', 200000], ['डीजल में ३००० लगे', 300000]])('preserves supported money: %s', async (text, amount) => {
    const s = createSessionState(); await turn(s, text);
    expect(s.pendingAction.totalPaise).toBe(amount);
  });
  it('recognizes punctuated confirmation without accepting embedded approval', () => {
    expect(parseWithRules('Haan, save kar do.').intent).toBe('CONFIRM');
    expect(parseWithRules('हां डीजल 500').intent).not.toBe('CONFIRM');
  });
  it('keeps a commit ID stable through correction and gives a new clarified draft its own ID', async () => {
    const s = createSessionState(); await turn(s, 'diesel 100'); const first = s.commitId;
    await turn(s, 'diesel 200 tha'); expect(s.commitId).toBe(first);
    await turn(s, 'cancel'); await turn(s, '₹2500'); await turn(s, 'food');
    expect(s.commitId).not.toBe(first);
  });
  it('does not guess an ambiguous category', () => {
    expect(parseWithRules('पर्ची 200').ambiguities[0].type).toBe('AMBIGUOUS_CATEGORY');
  });
  it('rejects incomplete mixed commands atomically and keeps an existing draft', async () => {
    const s = createSessionState(); await turn(s, 'food 200');
    const before = structuredClone(s.pendingAction);
    const r = await turn(s, 'diesel 3000 aur toll');
    expect(r.result.validationError).toBeDefined(); expect(s.pendingAction).toEqual(before);
  });
  it('clarifies missing category and never confirms the incomplete draft', async () => {
    const s = createSessionState(); await turn(s, '₹2500');
    expect((await turn(s, 'हां सेव कर दो')).result.savedBatchId).toBeUndefined();
    await turn(s, 'डीजल'); expect(s.pendingAction.totalPaise).toBe(250000);
  });
  it('recognizes removal, requires an unambiguous target and preserves unique item IDs', async () => {
    const s = createSessionState(); await turn(s, 'diesel 3000 aur food 200');
    await turn(s, 'remove diesel'); await turn(s, 'toll 100');
    expect(new Set(s.pendingAction.expenses.map(i => i.id)).size).toBe(2);
    await turn(s, 'food 50');
    const before = structuredClone(s.pendingAction);
    expect((await turn(s, 'remove food')).result.validationError).toBeDefined();
    expect(s.pendingAction).toEqual(before);
  });
  it('does not trust a model-selected ID to resolve a duplicate-category correction', async () => {
    const s = createSessionState(); await turn(s, 'diesel 100 aur diesel 200');
    const before = structuredClone(s.pendingAction);
    const output = { intent: 'CORRECT_EXPENSE', corrections: [{ targetItemId: s.pendingAction.expenses[0].id, targetCategory: 'fuel', newAmountPaise: 30000 }] };
    const r = await turn(s, 'कृपया खर्च जोड़िए और diesel 300', 'model-target', { routerOptions: { geminiClient: client(output) } });
    expect(r.result.validationError).toBeDefined(); expect(s.pendingAction).toEqual(before);
  });
  it('bounds cumulative batches across turns', async () => {
    const s = createSessionState();
    for (let i = 0; i < 20; i++) await turn(s, 'toll 10');
    expect((await turn(s, 'food 10')).result.validationError).toBeDefined();
    expect(s.pendingAction.expenses).toHaveLength(20);
  });
  it('serializes simultaneous revision zero turns', async () => {
    const s = createSessionState();
    const results = await Promise.all(['diesel 100', 'food 200'].map((transcript, i) => processConversationTurn(s, { transcript, revision: 0, requestId: `race-${i}` })));
    expect(results.filter(r => r.ok)).toHaveLength(1);
    expect(results.find(r => !r.ok).statusCode).toBe(409);
    expect(s.pendingAction.expenses).toHaveLength(1);
  });
  it('replays an earlier request without adding it again or changing the cached draft', async () => {
    const s = createSessionState(); await turn(s, 'diesel 100', 'first');
    await turn(s, 'food 200');
    const replay = await turn(s, 'diesel 100', 'first');
    expect(replay.result.replayed).toBe(true);
    expect(replay.result.pendingAction.expenses).toHaveLength(1);
    expect(s.pendingAction.expenses).toHaveLength(2);
    expect((await turn(s, 'diesel 200', 'first')).error.code).toBe('REQUEST_ID_CONFLICT');
  });
  it('preserves drafts on unknowns and read-only queries; parses date/category filters', async () => {
    const s = createSessionState(); await turn(s, 'diesel 100');
    const before = structuredClone(s.pendingAction);
    await turn(s, 'आज मौसम अच्छा है'); await turn(s, 'कितना पैसा बचा है');
    expect(s.pendingAction).toEqual(before);
    expect(parseWithRules('आज कितना खर्च डीजल').queryFilters).toEqual({ period: 'today', category: 'fuel' });
    expect(parseWithRules('last expense').intent).toBe('QUERY_LAST_EXPENSE');
    await turn(s, 'cancel'); expect(s.pendingAction).toBeNull(); expect(s.state).toBe('cancelled');
  });
  it('expires sessions explicitly', async () => {
    const s = createSessionState(); s.expiresAt = new Date(0).toISOString();
    expect((await turn(s, 'diesel 100')).error.code).toBe('SESSION_EXPIRED');
  });
  it('does not invoke the executor before explicit confirmation; concurrent confirms invoke once', async () => {
    const s = createSessionState();
    const commitExpenses = vi.fn(async () => ({ success: true, batchId: 'test-only-batch' }));
    const deps = { actionExecutor: { commitExpenses } };
    await turn(s, 'diesel 4500 aur puncture 350 aur food 200', 'hero1', deps);
    expect(s.pendingAction.totalPaise).toBe(505000);
    await turn(s, 'diesel 4200 tha', 'hero2', deps);
    expect(s.pendingAction.totalPaise).toBe(475000); expect(commitExpenses).not.toHaveBeenCalled();
    const revision = s.revision;
    await Promise.all(['a', 'b'].map(requestId => processConversationTurn(s, { transcript: 'yes', requestId, revision }, deps)));
    expect(commitExpenses).toHaveBeenCalledTimes(1);
  });
  it('preserves draft on executor exceptions and hides dependency messages', async () => {
    const s = createSessionState(); await turn(s, 'diesel 100');
    const r = await turn(s, 'yes', 'failure', { actionExecutor: { commitExpenses: async () => { throw Error('private credential'); } } });
    expect(r.result.savedBatchId).toBeUndefined(); expect(s.pendingAction.totalPaise).toBe(10000);
    expect(JSON.stringify(r.result)).not.toContain('private credential');
  });
  it('rejects unexpected provider fields, fractional paise and excessive batch sizes', () => {
    for (const raw of [{ intent: 'CONFIRM', totalPaise: 100 }, { intent: 'ADD_EXPENSE', expenses: [{ category: 'fuel', amountPaise: 1.5 }] }, { intent: 'ADD_EXPENSE', expenses: Array(21).fill({ category: 'fuel', amountPaise: 100 }) }]) expect(validateProviderOutput(raw).ok).toBe(false);
  });
  it('handles timeout and provider exceptions without leaking secrets', async () => {
    const timeout = await parseWithGemini('unknown', {}, { client: { models: { generateContent: () => new Promise(() => {}) } }, timeoutMs: 5 });
    expect(timeout.errorCode).toBe('GEMINI_TIMEOUT');
    const failed = await parseWithGemini('unknown', {}, { client: { models: { generateContent: () => { throw Error('API_KEY=secret'); } } } });
    expect(JSON.stringify(failed)).not.toContain('secret');
  });
  it('rejects schema-valid Gemini amounts and categories absent from the transcript', async () => {
    const output = { intent: 'ADD_EXPENSE', expenses: [{ category: 'toll', amountPaise: 15000 }] };
    expect((await parseWithGemini('कुछ खर्च हुआ', {}, { client: client(output) })).errorCode).toBe('GEMINI_UNGROUNDED_OUTPUT');
    expect((await parseWithGemini('food 150', {}, { client: client(output) })).errorCode).toBe('GEMINI_UNGROUNDED_OUTPUT');
  });
  it('does not let Gemini invent confirmation or override deterministic cancel', async () => {
    expect((await routeVoiceTranscript('unknown', {}, { geminiClient: client({ intent: 'CONFIRM' }) })).intentData.intent).toBe('UNKNOWN');
    expect((await routeVoiceTranscript('cancel', {}, { forceGemini: true, geminiClient: client({ intent: 'ADD_EXPENSE' }) })).intentData.intent).toBe('CANCEL');
  });
});

describe('Diagnostic API contract', () => {
  const base = '/api/v1/diagnostics/voice-engine/sessions';
  it('validates required request IDs, revisions, language, length and unknown fields', async () => {
    const sid = (await request(app).post(base)).body.session.id;
    for (const body of [{ transcript: 'diesel 100' }, { transcript: 'x', revision: -1, requestId: 'a' }, { transcript: 'x', revision: 0, requestId: 'a', language: 'fr' }, { transcript: 'x'.repeat(1001), revision: 0, requestId: 'a' }, { transcript: 'x', revision: 0, requestId: 'a', apiKey: 'unexpected' }]) expect((await request(app).post(`${base}/${sid}/turn`).send(body)).status).toBe(400);
  });
  it('runs the complex fixture, confirmation replay and deletion without persistence success', async () => {
    const sid = (await request(app).post(base)).body.session.id;
    const added = await request(app).post(`${base}/${sid}/turn`).send({ transcript: 'डीजल में 3000 पंचर में 400 नहीं 450 और खाने में ₹200 लगे', revision: 0, requestId: 'add' });
    expect(added.body.pendingAction.expenses.map(i => i.amountPaise)).toEqual([300000, 45000, 20000]);
    const confirmation = { transcript: 'हां सेव कर दो', revision: 1, requestId: 'confirm' };
    for (let i = 0; i < 2; i++) {
      const r = await request(app).post(`${base}/${sid}/turn`).send(confirmation);
      expect(r.body.persistenceSkipped).toBe(true); expect(r.body.savedBatchId).toBeUndefined();
      expect(r.body.state).toBe('awaiting_confirmation');
    }
    expect((await request(app).get(`${base}/${sid}`)).body.session.pendingAction.totalPaise).toBe(365000);
    await request(app).delete(`${base}/${sid}`);
    expect((await request(app).get(`${base}/${sid}`)).status).toBe(404);
    expect((await request(app).post(`${base}/${sid}/turn`).send(confirmation)).status).toBe(404);
  });
});
