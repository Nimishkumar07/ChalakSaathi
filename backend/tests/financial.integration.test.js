import crypto from 'node:crypto';
import { beforeAll, afterAll, describe, it, expect, vi } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import config from '../src/config/index.js';
import { reserveSpeechCost } from '../src/services/sarvamSpeech.js';
import { AuthSession, DemoWorkspace, ExpenseBatch, Trip, VoiceSession, ensureFinancialIndexes } from '../src/models/index.js';
import { initializeWorkspace, authenticate, hashToken } from '../src/services/demoAuth.js';
import { canonicalPayload, commitExpenses, financialSummary } from '../src/services/expenses.js';

const uri = process.env.M2_TEST_MONGODB_URI;
const suite = describe.skipIf(!uri);
const dbName = `chalaksaathi_m2_test_${crypto.randomUUID().replaceAll('-', '')}`;
const api = (token, method, path, body) => request(app)[method](`/api/v1${path}`).set('Authorization', `Bearer ${token}`).send(body);
async function demo() {
  const r = await request(app).post('/api/v1/auth/demo').send({ role: 'driver' });
  expect(r.status).toBe(201); return r.body;
}
async function voice(d) {
  const r = await api(d.token, 'post', '/voice/sessions', {}); expect(r.status).toBe(201);
  return { ...r.body.session, token: d.token };
}
async function turn(s, transcript, overrides = {}) {
  const input = { transcript, language: 'hi-IN', requestId: crypto.randomUUID(), revision: s.revision, ...overrides };
  const r = await api(s.token, 'post', `/voice/sessions/${s.id}/turn`, input);
  if (r.body.revision !== undefined) s.revision = r.body.revision;
  return { status: r.status, body: r.body, input };
}
async function save(d, text) {
  const s = await voice(d); expect((await turn(s, text)).status).toBe(200);
  const r = await turn(s, 'Haan, save kar do.'); expect(r.body.savedBatchId).toBeDefined();
  return { s, r };
}

suite('Real isolated MongoDB financial integration', () => {
  beforeAll(async () => {
    // One shared client for a bounded local test suite; fail fast if its dedicated DB is unavailable.
    await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 5000 });
    await ensureFinancialIndexes();
    console.log(`Integration database: ${dbName} (retained; no main DB cleanup)`);
  }, 30000);
  afterAll(async () => { vi.restoreAllMocks(); await mongoose.disconnect(); });

  it('retains maintenance and correction context durably across repeated amount-only conflicts', async () => {
    const d = await demo(), s = await voice(d);
    await turn(s, 'पंचर बनाने में 450 लगे', { alternatives: ['पंचर बनाने में 400 लगे'] });
    await turn(s, 'आरएस 400', { alternatives: ['450'] });
    const held = await api(d.token, 'get', `/voice/sessions/${s.id}`);
    expect(held.body.session.clarificationContext).toMatchObject({ field: 'amount', category: 'maintenance', queue: [] });
    const ready = await turn(s, '400'); expect(ready.body.pendingAction.expenses).toMatchObject([{ category: 'maintenance', amountPaise: 40000 }]); expect(ready.body.clarificationContext).toBeNull();
    expect(await ExpenseBatch.countDocuments({ workspaceId: d.workspaceId })).toBe(0);
    const saved = await turn(s, 'हां सेव कर दो'); expect(saved.body.savedBatchId).toBeDefined();
    await api(d.token, 'post', `/voice/sessions/${s.id}/turn`, saved.input); expect(await ExpenseBatch.countDocuments({ workspaceId: d.workspaceId })).toBe(1);
  });

  it('atomically reserves a deployment-wide speech budget in real MongoDB without resetting it', async () => {
    const attempts = await Promise.allSettled([reserveSpeechCost(10, 12), reserveSpeechCost(10, 12)]);
    expect(attempts.filter(r => r.status === 'fulfilled')).toHaveLength(1);
    expect(attempts.filter(r => r.status === 'rejected')[0].reason.code).toBe('SPEECH_BUDGET_EXHAUSTED');
    await reserveSpeechCost(2, 12); await expect(reserveSpeechCost(1, 12)).rejects.toMatchObject({ code: 'SPEECH_BUDGET_EXHAUSTED' });
    expect((await mongoose.models.SpeechUsage.findById('sarvam-lifetime').lean()).reservedPaise).toBe(12);
  });

  it('synthesizes only current authorized persisted responses without changing financial records', async () => {
    const d = await demo(), foreign = await demo(), s = await voice(d);
    const original = { ...config }; const fetchMock = vi.fn(async () => new Response(JSON.stringify({ audios: [Buffer.from('ID3injected-not-physical').toString('base64')] }), { status: 200 }));
    try {
      Object.assign(config, { ttsProvider: 'sarvam', sarvamApiKey: 'test-only-injected', sarvamAllowedWorkspaces: [d.workspaceId, foreign.workspaceId], sarvamGlobalBudgetPaise: 100000 });
      vi.stubGlobal('fetch', fetchMock);
      const draft = await turn(s, 'पंचर 450'); const ref = { sessionId: s.id, requestId: draft.input.requestId, revision: draft.body.revision };
      expect((await api(d.token, 'post', '/speech/synthesize', { ...ref, text: 'arbitrary' })).status).toBe(400);
      expect((await api(foreign.token, 'post', '/speech/synthesize', ref)).status).toBe(404);
      const audio = await api(d.token, 'post', '/speech/synthesize', ref); expect(audio.status).toBe(200); expect(audio.headers['content-type']).toContain('audio/mpeg');
      expect(fetchMock).toHaveBeenCalledTimes(1); expect(JSON.parse(fetchMock.mock.calls[0][1].body).text).toContain('चार सौ पचास');
      expect(await ExpenseBatch.countDocuments({ workspaceId: d.workspaceId })).toBe(0);
      await turn(s, 'डीजल 3000'); expect((await api(d.token, 'post', '/speech/synthesize', ref)).status).toBe(409); expect(fetchMock).toHaveBeenCalledTimes(1);
      const owner = await api(d.token, 'post', '/auth/demo', { role: 'owner' }); expect((await api(owner.body.token, 'post', '/speech/synthesize', ref)).status).toBe(403);
    } finally { Object.assign(config, original); vi.unstubAllGlobals(); }
  });

  it('has the required real workspace-scoped unique index before writes', async () => {
    expect((await ExpenseBatch.collection.indexes()).find(i => i.name === 'workspace_commit_unique').unique).toBe(true);
  });
  it('persists targeted clarification, independent additions and contextual rejection without losing valid pending items', async () => {
    const d = await demo(), s = await voice(d); await turn(s, '3000 का डीजल भरवारा');
    await turn(s, 'पंचर बनवाने में 430 सौ रुपए लगे'); await turn(s, 'और खाने में दो सौ');
    const persisted = await VoiceSession.findById(s.id).lean(); expect(persisted.pendingAction.totalPaise).toBe(320000); expect(persisted.clarificationContext.category).toBe('maintenance');
    await turn(s, 'नहीं'); expect((await VoiceSession.findById(s.id)).pendingAction.totalPaise).toBe(320000);
    expect(await ExpenseBatch.countDocuments({ workspaceId: d.workspaceId })).toBe(0);
    await turn(s, 'पंचर साढ़े चार सौ'); const saved = await turn(s, 'हाँ कर दो'); expect(saved.body.savedBatchId).toBeDefined();
    const batch = await ExpenseBatch.findById(saved.body.savedBatchId); expect(batch.totalPaise).toBe(365000);
    expect((await api(d.token, 'get', `/trips/${d.tripId}/summary`)).body.balancePaise).toBe(1135000);
  });
  it('preserves drafts on disagreeing alternatives and fingerprints alternatives on durable replay', async () => {
    const d = await demo(), s = await voice(d);
    const initial = await turn(s, 'डीजल तीन हजार', { alternatives: ['डीजल 3000'] });
    expect(initial.body.pendingAction.totalPaise).toBe(300000);
    const rejected = await turn(s, 'हां', { alternatives: ['नहीं'] });
    expect(rejected.body.savedBatchId).toBeUndefined(); expect(rejected.body.pendingAction.totalPaise).toBe(300000);
    expect(await ExpenseBatch.countDocuments({ workspaceId: d.workspaceId })).toBe(0);
    expect((await api(d.token, 'post', `/voice/sessions/${s.id}/turn`, { ...initial.input, alternatives: ['डीजल 4000'] })).status).toBe(409);
    await turn(s, 'नहीं'); expect((await api(d.token, 'get', `/trips/${d.tripId}/summary`)).body.totalPaise).toBe(0);
  });
  it('gives a recovered partial multi-expense draft a fresh commit ID after a previous save', async () => {
    const d = await demo(); const { s } = await save(d, 'food 200');
    const firstCommit = (await VoiceSession.findById(s.id)).commitId;
    await turn(s, 'diesel 3000 aur toll'); const draft = await VoiceSession.findById(s.id);
    expect(draft.commitId).not.toBe(firstCommit); expect(draft.pendingAction).toBeNull();
    await turn(s, '100'); const saved = await turn(s, 'कर दो');
    expect(saved.body.savedBatchId).toBeDefined(); expect(await ExpenseBatch.countDocuments({ workspaceId: d.workspaceId })).toBe(2);
    expect((await api(d.token, 'get', `/trips/${d.tripId}/summary`)).body.totalPaise).toBe(330000);
  });
  it('allows one explicit cancellation to close a full session without permitting unbounded extra turns', async () => {
    const d = await demo(), s = await voice(d); await turn(s, 'food 200');
    const stored = await VoiceSession.findById(s.id);
    const replays = Array.from({ length: 100 }, (_v, i) => ({ requestId: `bounded-${i}`, fingerprint: 'synthetic', response: {} }));
    await VoiceSession.updateOne({ _id: stored._id }, { $set: { replays } });
    const limited = await turn(s, 'yes'); expect(limited.status).toBe(429); expect(limited.body.error.code).toBe('SESSION_TURN_LIMIT');
    const cancelled = await api(d.token, 'delete', `/voice/sessions/${s.id}`, { revision: s.revision, requestId: crypto.randomUUID() });
    expect(cancelled.status).toBe(200); expect(cancelled.body.state).toBe('cancelled');
    expect((await VoiceSession.findById(s.id)).replays).toHaveLength(101);
    expect((await api(d.token, 'delete', `/voice/sessions/${s.id}`, { revision: cancelled.body.revision, requestId: crypto.randomUUID() })).status).toBe(429);
    expect(await ExpenseBatch.countDocuments({ workspaceId: d.workspaceId })).toBe(0);
  });
  it('returns actual scoped vehicle metadata without changing trip identifiers', async () => {
    const d = await demo();
    const active = await api(d.token, 'get', '/trips/active');
    const details = await api(d.token, 'get', `/trips/${d.tripId}`);
    expect(active.body.vehicle.registrationNumber).toBe('DEMO-TRUCK-01');
    expect(String(active.body.vehicle.id)).toBe(String(active.body.trip.vehicleId));
    expect(details.body.vehicle).toEqual(active.body.vehicle);
  });
  it.each([
    ['Hinglish', 'Diesel 4500, puncture 350 aur khana 200.', 'Nahi, diesel 4200 tha.'],
    ['Hindi punctuation', 'डीजल में 4500, पंचर में 350 और खाने में 200 रुपये लगे।', 'नहीं, डीजल में 4200 लगे थे।'],
  ])('persists the %s hero exactly once and exposes identical driver/owner results', async (_label, initial, correction) => {
    const d = await demo(); const s = await voice(d);
    let r = await turn(s, initial);
    expect(r.body.pendingAction.totalPaise).toBe(505000);
    const commitId = (await VoiceSession.findById(s.id)).commitId;
    expect(await ExpenseBatch.countDocuments({ workspaceId: d.workspaceId })).toBe(0);
    r = await turn(s, correction);
    expect(r.body.pendingAction.totalPaise).toBe(475000);
    expect((await VoiceSession.findById(s.id)).commitId).toBe(commitId);
    expect(await ExpenseBatch.countDocuments({ workspaceId: d.workspaceId })).toBe(0);
    const confirmed = await turn(s, 'Haan, save kar do.');
    expect(confirmed.status).toBe(200); expect(confirmed.body.state).toBe('completed');
    expect(confirmed.body.pendingAction).toBeNull();
    const batch = await ExpenseBatch.findById(confirmed.body.savedBatchId).lean();
    expect(batch.items.map(i => i.amountPaise)).toEqual([420000, 35000, 20000]);
    expect(batch.totalPaise).toBe(475000); expect(batch.commitId).toBe(commitId);
    const replay = await api(d.token, 'post', `/voice/sessions/${s.id}/turn`, confirmed.input);
    expect(replay.body.replayed).toBe(true); expect(replay.body.savedBatchId).toBe(String(batch._id));
    expect(await ExpenseBatch.countDocuments({ workspaceId: d.workspaceId })).toBe(1);
    const query = await turn(s, 'Kitna paisa bacha hai?'); expect(query.body.responseText).toContain('10,250');
    const driverSummary = (await api(d.token, 'get', `/trips/${d.tripId}/summary`)).body;
    expect(driverSummary.balancePaise).toBe(1025000);
    const owner = await api(d.token, 'post', '/auth/demo', { role: 'owner' });
    const ownerSummary = (await api(owner.body.token, 'get', `/trips/${d.tripId}/summary`)).body;
    expect(ownerSummary).toEqual(driverSummary);
    expect((await api(owner.body.token, 'get', '/owner/dashboard')).body.totalPaise).toBe(475000);
    expect((await api(owner.body.token, 'get', '/owner/trips')).body.trips[0]._id).toBe(d.tripId);
    const [ownerHistory, driverHistory] = await Promise.all([api(owner.body.token, 'get', `/trips/${d.tripId}/expenses`), api(d.token, 'get', `/trips/${d.tripId}/expenses`)]);
    expect(ownerHistory.body).toEqual(driverHistory.body);
    // Reconnect represents a new DB connection with no in-memory engine/session state.
    await mongoose.disconnect(); await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 5000 });
    expect((await api(d.token, 'get', `/voice/sessions/${s.id}`)).body.session.state).toBe('completed');
    expect((await api(d.token, 'get', `/trips/${d.tripId}/summary`)).body.balancePaise).toBe(1025000);
    expect((await api(d.token, 'post', `/voice/sessions/${s.id}/turn`, confirmed.input)).body.savedBatchId).toBe(String(batch._id));
  });
  it('persists the complex actual transcript in its own workspace', async () => {
    const d = await demo(); const { r } = await save(d, 'डीजल में 3000 पंचर में 400 नहीं 450 और खाने में ₹200 लगे');
    expect((await ExpenseBatch.findById(r.body.savedBatchId)).totalPaise).toBe(365000);
  });
  it('persists decimal integer paise and calculates category totals and overspend', async () => {
    const d = await demo(); await save(d, 'diesel 12.50 aur food 16000');
    const r = await api(d.token, 'get', `/trips/${d.tripId}/summary`);
    expect(r.body.totalPaise).toBe(1601250); expect(r.body.balancePaise).toBe(-101250);
    expect(r.body.categoryTotals.fuel).toBe(1250); expect(r.body.categoryTotals.food).toBe(1600000);
    const s = await voice(d); expect((await turn(s, 'balance')).body.responseText).toContain('अधिक');
  });
  it('excludes pending and cancelled entries from summaries and starts clean after cancel', async () => {
    const d = await demo(); const s = await voice(d);
    await turn(s, 'diesel 100'); const oldRevision = s.revision;
    expect((await api(d.token, 'get', `/trips/${d.tripId}/summary`)).body.totalPaise).toBe(0);
    expect((await turn(s, 'रहने दो')).body.state).toBe('cancelled');
    expect((await turn(s, 'yes', { revision: oldRevision })).status).toBe(409);
    s.revision = (await VoiceSession.findById(s.id)).revision;
    await turn(s, 'food 50'); expect((await turn(s, 'yes')).body.savedBatchId).toBeDefined();
    const batches = await ExpenseBatch.find({ workspaceId: d.workspaceId });
    expect(batches).toHaveLength(1); expect(batches[0].items.map(i => i.category)).toEqual(['food']);
  });
  it('successful save clears prior items and renews commit ID for the next batch', async () => {
    const d = await demo(); const { s, r } = await save(d, 'diesel 100');
    const first = await ExpenseBatch.findById(r.body.savedBatchId);
    const added = await turn(s, 'food 50'); expect(added.body.pendingAction.totalPaise).toBe(5000);
    expect(added.body.pendingAction.expenses).toHaveLength(1);
    expect((await VoiceSession.findById(s.id)).commitId).not.toBe(first.commitId);
    await turn(s, 'yes'); expect(await ExpenseBatch.countDocuments({ workspaceId: d.workspaceId })).toBe(2);
  });
  it('uses database CAS and the unique index under concurrent different confirmation requests', async () => {
    const d = await demo(); const s = await voice(d); await turn(s, 'diesel 100');
    const revision = s.revision;
    const results = await Promise.all(Array.from({ length: 6 }, (_, i) => api(d.token, 'post', `/voice/sessions/${s.id}/turn`, { transcript: 'yes', language: 'hi-IN', revision, requestId: `confirm-${i}` })));
    expect(results.some(r => r.body.savedBatchId)).toBe(true);
    expect(results.every(r => [200, 409].includes(r.status))).toBe(true);
    expect(await ExpenseBatch.countDocuments({ workspaceId: d.workspaceId })).toBe(1);
  });
  it('replays earlier additions durably and rejects conflicting IDs and stale revisions', async () => {
    const d = await demo(); const s = await voice(d); const a = await turn(s, 'diesel 100');
    await turn(s, 'food 50');
    const replay = await api(d.token, 'post', `/voice/sessions/${s.id}/turn`, a.input);
    expect(replay.body.replayed).toBe(true); expect(replay.body.pendingAction.totalPaise).toBe(10000);
    expect((await VoiceSession.findById(s.id)).pendingAction.totalPaise).toBe(15000);
    expect((await api(d.token, 'post', `/voice/sessions/${s.id}/turn`, { ...a.input, transcript: 'food 999' })).body.error.code).toBe('REQUEST_ID_CONFLICT');
    expect((await turn(s, 'yes', { revision: 0 })).body.error.code).toBe('STALE_REVISION');
  });
  it('rejects schema-invalid financial items and real duplicate commit index writes', async () => {
    const d = await demo(); const { r } = await save(d, 'diesel 100');
    const batch = await ExpenseBatch.findById(r.body.savedBatchId).lean(); delete batch._id;
    await expect(ExpenseBatch.create(batch)).rejects.toMatchObject({ code: 11000 });
    await expect(ExpenseBatch.create({ ...batch, commitId: crypto.randomUUID(), items: [{ id: 'bad', category: 'fuel', amountPaise: -1 }] })).rejects.toThrow();
    await expect(ExpenseBatch.create({ ...batch, commitId: crypto.randomUUID(), items: [{ id: 'bad', category: 'fuel', amountPaise: 1.5 }] })).rejects.toThrow();
  });
  it('rejects conflicting financial payloads for a successful stable commit ID', async () => {
    const d = await demo(); const { s } = await save(d, 'diesel 100');
    const auth = await authenticate(`Bearer ${d.token}`);
    const session = await VoiceSession.findById(s.id).lean();
    session.pendingAction = { expenses: [{ id: 'conflict', category: 'fuel', amountPaise: 999, description: '' }] };
    session.operation = { confirmedAt: new Date() };
    await expect(commitExpenses(auth, session, 'rules')).rejects.toMatchObject({ code: 'COMMIT_CONFLICT' });
  });
  it('preserves draft on a known failed insert and permits a new explicit confirmation', async () => {
    const d = await demo(); const s = await voice(d); await turn(s, 'diesel 100');
    const original = ExpenseBatch.create;
    const spy = vi.spyOn(ExpenseBatch, 'create').mockRejectedValueOnce(new mongoose.mongo.MongoServerError({ message: 'injected document rejection', code: 121 }));
    const r = await turn(s, 'yes'); spy.mockRestore();
    expect(r.body.savedBatchId).toBeUndefined(); expect(r.body.pendingAction.totalPaise).toBe(10000);
    expect(r.body.state).toBe('awaiting_confirmation'); expect(await ExpenseBatch.countDocuments({ workspaceId: d.workspaceId })).toBe(0);
    expect(ExpenseBatch.create).toBe(original); expect((await turn(s, 'yes')).body.savedBatchId).toBeDefined();
  });
  it('keeps an ambiguous network outcome immutable until stable-ID recovery', async () => {
    const d = await demo(); const s = await voice(d); await turn(s, 'diesel 100');
    const spy = vi.spyOn(ExpenseBatch, 'create').mockRejectedValueOnce(new mongoose.mongo.MongoNetworkError('injected ambiguous network outcome'));
    const r = await turn(s, 'yes'); spy.mockRestore();
    expect(r.status).toBe(503); expect(r.body.error.code).toBe('COMMIT_OUTCOME_UNKNOWN');
    const pending = await VoiceSession.findById(s.id); expect(pending.state).toBe('committing'); expect(pending.pendingAction.totalPaise).toBe(10000);
    expect((await turn(s, 'cancel')).body.error.code).toBe('COMMIT_IN_PROGRESS');
    await VoiceSession.updateOne({ _id: s.id }, { $set: { 'operation.leaseUntil': new Date(0) } });
    expect((await turn(s, 'रहने दो')).body.error.code).toBe('COMMIT_IN_PROGRESS');
    expect(await ExpenseBatch.countDocuments({ workspaceId: d.workspaceId })).toBe(0);
    const recovered = await api(d.token, 'post', `/voice/sessions/${s.id}/turn`, r.input);
    expect(recovered.body.savedBatchId).toBeDefined(); expect(await ExpenseBatch.countDocuments({ workspaceId: d.workspaceId })).toBe(1);
  });
  it('recovers after a real insertion when session completion is interrupted', async () => {
    const d = await demo(); const s = await voice(d); await turn(s, 'diesel 100');
    const original = VoiceSession.findOneAndUpdate.bind(VoiceSession);
    const spy = vi.spyOn(VoiceSession, 'findOneAndUpdate').mockImplementation((filter, update, options) => {
      if (update.$set?.state === 'completed') return { lean: async () => { throw new mongoose.mongo.MongoNetworkError('injected lost completion'); } };
      return original(filter, update, options);
    });
    const r = await turn(s, 'yes'); spy.mockRestore();
    expect(r.status).toBe(503); expect(await ExpenseBatch.countDocuments({ workspaceId: d.workspaceId })).toBe(1);
    expect((await VoiceSession.findById(s.id)).state).toBe('committing');
    const replay = await api(d.token, 'post', `/voice/sessions/${s.id}/turn`, r.input);
    expect(replay.body.savedBatchId).toBeDefined(); expect(replay.body.state).toBe('completed');
    expect(await ExpenseBatch.countDocuments({ workspaceId: d.workspaceId })).toBe(1);
  });
  it('recovers an expired lease after a crash before inserting the confirmed batch', async () => {
    const d = await demo(); const s = await voice(d); await turn(s, 'diesel 100');
    const input = { transcript: 'yes', language: 'hi-IN', revision: s.revision, requestId: 'interrupted-confirmation' };
    const fp = crypto.createHash('sha256').update(JSON.stringify({ transcript: input.transcript, language: input.language, revision: input.revision })).digest('hex');
    await VoiceSession.updateOne({ _id: s.id }, { $set: { state: 'committing', operation: { requestId: input.requestId, fingerprint: fp, provider: 'rules', confirmedAt: new Date(), leaseUntil: new Date(0), response: { success: true, sessionId: s.id, intent: 'CONFIRM', provider: 'rules' } } }, $inc: { revision: 1 }, $unset: { purgeAt: 1 } });
    const recovered = await api(d.token, 'get', `/voice/sessions/${s.id}`);
    expect(recovered.body.session.state).toBe('completed'); expect(await ExpenseBatch.countDocuments({ workspaceId: d.workspaceId })).toBe(1);
    expect((await api(d.token, 'post', `/voice/sessions/${s.id}/turn`, input)).body.savedBatchId).toBeDefined();
  });
  it('explicitly expires pending sessions while keeping financial data unavailable without auth', async () => {
    const d = await demo(); const s = await voice(d); await turn(s, 'food 100');
    await VoiceSession.updateOne({ _id: s.id }, { $set: { expiresAt: new Date(0) } });
    expect((await api(d.token, 'get', `/voice/sessions/${s.id}`)).body.error.code).toBe('SESSION_EXPIRED');
    expect((await turn(s, 'yes')).body.error.code).toBe('SESSION_EXPIRED');
    expect(await ExpenseBatch.countDocuments({ workspaceId: d.workspaceId })).toBe(0);
  });
  it('rejects unauthenticated and expired tokens', async () => {
    expect((await request(app).get('/api/v1/trips/active')).status).toBe(401);
    const d = await demo(); await AuthSession.updateOne({ tokenHash: hashToken(d.token) }, { $set: { expiresAt: new Date(0) } });
    expect((await api(d.token, 'get', '/trips/active')).status).toBe(401);
    const raw = await AuthSession.findOne({ workspaceId: d.workspaceId }).lean();
    expect(JSON.stringify(raw)).not.toContain(d.token); expect(raw.tokenHash).toHaveLength(64);
  });
  it('isolates both driver and owner from every other workspace', async () => {
    const [a, b] = await Promise.all([demo(), demo()]); const sa = await voice(a);
    for (const path of [`/trips/${a.tripId}`, `/trips/${a.tripId}/summary`, `/trips/${a.tripId}/expenses`, `/voice/sessions/${sa.id}`]) expect((await api(b.token, 'get', path)).status).toBe(404);
    const owner = (await api(b.token, 'post', '/auth/demo', { role: 'owner' })).body;
    expect((await api(owner.token, 'get', `/trips/${a.tripId}/summary`)).status).toBe(404);
    expect((await api(b.token, 'post', '/voice/sessions', { tripId: a.tripId })).status).toBe(404);
    expect((await api(b.token, 'post', '/auth/demo', { role: 'owner', workspaceId: a.workspaceId })).status).toBe(400);
    expect((await api(owner.token, 'post', '/voice/sessions', { tripId: a.tripId, driverId: a.user.id })).status).toBe(400);
    expect((await api(owner.token, 'post', '/voice/sessions', {})).status).toBe(403);
    expect((await api(b.token, 'get', '/owner/dashboard')).status).toBe(403);
  });
  it('rejects unassigned/inactive trips and has no public write shortcut', async () => {
    const d = await demo(); const s = await voice(d); await turn(s, 'diesel 100');
    await Trip.updateOne({ _id: d.tripId }, { $set: { status: 'completed' } });
    expect((await turn(s, 'yes')).body.error.code).toBe('TRIP_INACTIVE');
    expect(await ExpenseBatch.countDocuments({ workspaceId: d.workspaceId })).toBe(0);
    await Trip.updateOne({ _id: d.tripId }, { $set: { status: 'active', driverId: new mongoose.Types.ObjectId() } });
    expect((await turn(s, 'yes')).status).toBe(404);
    expect((await api(d.token, 'post', `/trips/${d.tripId}/expenses`, { amountPaise: 100 })).status).toBe(404);
  });
  it('idempotent initialization preserves existing records and advance', async () => {
    const d = await demo(); await save(d, 'food 100');
    const w = await DemoWorkspace.findById(d.workspaceId);
    await initializeWorkspace(w); await initializeWorkspace(w);
    expect(await ExpenseBatch.countDocuments({ workspaceId: d.workspaceId })).toBe(1);
    expect((await Trip.findById(d.tripId)).advancePaise).toBe(1500000);
  });
  it('uses Kolkata date boundaries and filters category and last confirmed expense', async () => {
    const d = await demo(); const { s, r } = await save(d, 'food 10 aur diesel 20');
    const batchId = r.body.savedBatchId;
    await ExpenseBatch.updateOne({ _id: batchId }, { $set: { confirmedAt: new Date('2026-11-27T18:30:00Z') } });
    expect((await api(d.token, 'get', `/trips/${d.tripId}/summary?from=2026-11-28&to=2026-11-28`)).body.totalPaise).toBe(3000);
    expect((await api(d.token, 'get', `/trips/${d.tripId}/summary?from=2026-11-27&to=2026-11-27`)).body.totalPaise).toBe(0);
    expect((await api(d.token, 'get', `/trips/${d.tripId}/summary?category=food`)).body.totalPaise).toBe(1000);
    expect((await turn(s, 'last expense')).body.responseText).toContain('20');
    await turn(s, 'toll 50'); const before = (await VoiceSession.findById(s.id)).pendingAction.toObject();
    await turn(s, 'आज कितना खर्च'); expect((await VoiceSession.findById(s.id)).pendingAction.toObject()).toEqual(before);
    expect((await api(d.token, 'get', `/trips/${d.tripId}/summary?from=2026-02-30`)).status).toBe(400);
    expect((await api(d.token, 'get', `/trips/${d.tripId}/expenses?limit=101`)).status).toBe(400);
    const auth = await authenticate(`Bearer ${d.token}`);
    expect((await financialSummary(auth, d.tripId, { period: 'today' })).totalPaise).toBeGreaterThanOrEqual(0);
  });
});
