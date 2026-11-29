import crypto from 'node:crypto';
import { createServer } from 'node:http';
import { beforeAll, afterAll, afterEach, describe, it, expect, vi } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { io as client } from 'socket.io-client';
import app from '../src/app.js';
import { attachRealtime } from '../src/socket/index.js';
import { financialEvents, notifyExpenseCreated } from '../src/socket/financialEvents.js';
import { AuthSession, ExpenseBatch, ensureFinancialIndexes } from '../src/models/index.js';
import { hashToken } from '../src/services/demoAuth.js';

const suite = describe.skipIf(!process.env.M2_TEST_MONGODB_URI);
const api = (token, method, path, body) => request(app)[method](`/api/v1${path}`).set('Authorization', `Bearer ${token}`).send(body);
const once = (socket, event) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => { socket.off(event, received); reject(new Error(`Timed out waiting for ${event}`)); }, 4000);
  function received(...args) { clearTimeout(timer); resolve(args[0]); }
  socket.once(event, received);
});
const quiet = () => new Promise(resolve => setTimeout(resolve, 120));
let realtime, server, origin;
const clients = [];
function connect(token, options = {}) { const socket = client(origin, { auth: { token }, forceNew: true, reconnection: false, ...options }); clients.push(socket); return socket; }
async function pair() {
  const driver = (await request(app).post('/api/v1/auth/demo').send({ role: 'driver' })).body;
  const owner = (await api(driver.token, 'post', '/auth/demo', { role: 'owner' })).body;
  return { driver, owner };
}
async function session(driver) { return (await api(driver.token, 'post', '/voice/sessions', {})).body.session; }
async function turn(driver, s, transcript) {
  const body = { transcript, language: 'hi-IN', revision: s.revision, requestId: crypto.randomUUID() };
  const result = await api(driver.token, 'post', `/voice/sessions/${s.id}/turn`, body);
  if (result.body.revision !== undefined) s.revision = result.body.revision;
  return { status: result.status, body: result.body, input: body };
}

suite('Real authenticated Socket.IO and MongoDB integration', () => {
  beforeAll(async () => {
    const dbName = `chalaksaathi_m4_test_${crypto.randomUUID().replaceAll('-', '')}`;
    await mongoose.connect(process.env.M2_TEST_MONGODB_URI, { dbName, serverSelectionTimeoutMS: 5000 });
    await ensureFinancialIndexes();
    console.log(`Realtime integration database: ${dbName} (retained)`);
    server = createServer(app); realtime = attachRealtime(server);
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    origin = `http://127.0.0.1:${server.address().port}`;
  }, 30000);
  afterEach(() => { clients.splice(0).forEach(s => s.disconnect()); vi.restoreAllMocks(); });
  afterAll(async () => { await new Promise(resolve => realtime?.close(resolve)); await mongoose.disconnect(); });

  it('authenticates both linked roles over actual websocket and polling transports', async () => {
    const { driver, owner } = await pair();
    for (const [token, transport] of [[driver.token, 'websocket'], [owner.token, 'polling']]) {
      const socket = connect(token, { transports: [transport] }); await once(socket, 'connect');
      expect(socket.io.engine.transport.name).toBe(transport);
    }
  });
  it('persists the multi-capture 3750 example once and notifies the linked owner only after explicit confirmation', async () => {
    const { driver, owner } = await pair(); const socket = connect(owner.token); await once(socket, 'connect');
    const events = []; socket.on('expense:created', e => events.push(e)); const s = await session(driver);
    const texts = ['तीन हजार का डीजल भरवाया', 'पंचर बनवाने में साढ़े चार सौ लगे', 'और खाने में दो सौ', 'नहीं खाना तीन सौ का था'];
    const totals = [300000, 345000, 365000, 375000];
    for (let i = 0; i < texts.length; i++) {
      const r = await turn(driver, s, texts[i]); expect(r.body.pendingAction.totalPaise).toBe(totals[i]);
      expect((await api(owner.token, 'get', '/owner/dashboard')).body.totalPaise).toBe(0);
      expect(await ExpenseBatch.countDocuments({ workspaceId: driver.workspaceId })).toBe(0);
    }
    await quiet(); expect(events).toHaveLength(0);
    const notification = once(socket, 'expense:created'); const saved = await turn(driver, s, 'हाँ कर दो'); expect((await notification).batchId).toBe(saved.body.savedBatchId);
    const batch = await ExpenseBatch.findById(saved.body.savedBatchId).lean(); expect(batch.items.map(i => i.amountPaise)).toEqual([300000,45000,30000]);
    const dashboard = (await api(owner.token, 'get', '/owner/dashboard')).body; expect(dashboard.totalPaise).toBe(375000); expect(dashboard.balancePaise).toBe(1125000); expect(dashboard.batchCount).toBe(1);
    const replay = await api(driver.token, 'post', `/voice/sessions/${s.id}/turn`, saved.input); expect(replay.body.savedBatchId).toBe(saved.body.savedBatchId);
    await quiet(); expect(events).toHaveLength(1); expect(await ExpenseBatch.countDocuments({ workspaceId: driver.workspaceId })).toBe(1);
  });
  it('rejects foreign browser origins for both websocket and polling handshakes', async () => {
    const { owner } = await pair();
    for (const transport of ['websocket', 'polling']) {
      const socket = connect(owner.token, { transports: [transport], extraHeaders: { Origin: 'https://foreign.example' } });
      await once(socket, 'connect_error'); expect(socket.connected).toBe(false);
    }
    const sameOrigin = connect(owner.token, { transports: ['websocket'], extraHeaders: { Origin: origin } });
    await once(sameOrigin, 'connect'); expect(sameOrigin.connected).toBe(true);
  });
  it('rejects missing, invalid, expired and client-supplied room identity authentication', async () => {
    const { owner } = await pair();
    await AuthSession.updateOne({ tokenHash: hashToken(owner.token) }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    for (const auth of [{}, { token: 'bad' }, { token: owner.token }, { token: 'a'.repeat(43), workspaceId: 'forged' }]) {
      const socket = connect(null, { auth });
      expect((await once(socket, 'connect_error')).data.code).toBe('UNAUTHORIZED');
      expect(socket.connected).toBe(false);
    }
  });
  it('disconnects an established connection when its authorized token expires', async () => {
    const { owner } = await pair();
    await AuthSession.updateOne({ tokenHash: hashToken(owner.token) }, { $set: { expiresAt: new Date(Date.now() + 500) } });
    const socket = connect(owner.token); await once(socket, 'connect');
    const expired = once(socket, 'auth:expired'); const disconnected = once(socket, 'disconnect');
    await expired; expect(await disconnected).toBe('io server disconnect');
  });
  it('notifies only authorized rooms after the corrected hero is durably persisted', async () => {
    const { driver, owner } = await pair(); const other = await pair();
    const a = connect(owner.token), b = connect(driver.token), stranger = connect(other.owner.token);
    await Promise.all([once(a, 'connect'), once(b, 'connect'), once(stranger, 'connect')]);
    const foreignEvents = []; stranger.on('expense:created', e => foreignEvents.push(e));
    const denied = await new Promise(resolve => stranger.emit('room:join', { workspaceId: driver.workspaceId }, resolve));
    expect(denied.error).toBe('ROOM_ACCESS_DENIED');
    const s = await session(driver); await turn(driver, s, 'Diesel 4500, puncture 350 aur khana 200');
    await turn(driver, s, 'Nahi diesel 4200 tha');
    expect((await api(owner.token, 'get', '/owner/dashboard')).body.totalPaise).toBe(0);
    const ownerEvent = once(a, 'expense:created'), driverEvent = once(b, 'expense:created');
    const saved = await turn(driver, s, 'yes'); const event = await ownerEvent;
    expect(await driverEvent).toEqual(event);
    expect(Object.keys(event).sort()).toEqual(['at', 'batchId', 'tripId']);
    expect(event.batchId).toBe(saved.body.savedBatchId);
    expect((await ExpenseBatch.findById(event.batchId)).totalPaise).toBe(475000);
    const dashboard = (await api(owner.token, 'get', '/owner/dashboard')).body;
    expect(dashboard.balancePaise).toBe(1025000); expect(dashboard.batchCount).toBe(1);
    expect(dashboard.trips[0].vehicle.registrationNumber).toBe('DEMO-TRUCK-01');
    expect(dashboard.trips[0].driver.name).toBe('Demo driver');
    expect(dashboard.trips[0].settlement).toEqual({ direction: 'driver_returns', amountPaise: 1025000 });
    expect((await api(other.owner.token, 'get', `/trips/${driver.tripId}/summary`)).status).toBe(404);
    await quiet(); expect(foreignEvents).toHaveLength(0);
  });
  it('emits no success for pending, cancelled, rejected writes or diagnostic confirmations', async () => {
    const { driver, owner } = await pair(); const socket = connect(owner.token); await once(socket, 'connect');
    const events = []; socket.on('expense:created', e => events.push(e));
    const s = await session(driver); await turn(driver, s, 'toll 500'); await turn(driver, s, 'रहने दो');
    await turn(driver, s, 'food 100');
    vi.spyOn(ExpenseBatch, 'create').mockRejectedValueOnce(Object.assign(new Error('Rejected synthetic insert'), { name: 'ValidationError' }));
    const failed = await turn(driver, s, 'yes'); expect(failed.body.savedBatchId).toBeUndefined();
    const diagnostic = (await request(app).post('/api/v1/diagnostics/voice-engine/sessions')).body.session;
    const path = `/api/v1/diagnostics/voice-engine/sessions/${diagnostic.id}/turn`;
    const draft = await request(app).post(path).send({ transcript: 'food 20', revision: 0, requestId: crypto.randomUUID() });
    await request(app).post(path).send({ transcript: 'yes', revision: draft.body.revision, requestId: crypto.randomUUID() });
    await quiet(); expect(events).toHaveLength(0);
    expect(await ExpenseBatch.countDocuments({ workspaceId: driver.workspaceId })).toBe(0);
  });
  it('replays and repeated invalidations cannot duplicate a persisted batch', async () => {
    const { driver, owner } = await pair(); const socket = connect(owner.token); await once(socket, 'connect');
    const s = await session(driver); await turn(driver, s, 'food 200');
    const event = once(socket, 'expense:created'); const saved = await turn(driver, s, 'yes'); await event;
    const replay = await api(driver.token, 'post', `/voice/sessions/${s.id}/turn`, saved.input);
    expect(replay.body.savedBatchId).toBe(saved.body.savedBatchId);
    notifyExpenseCreated(await ExpenseBatch.findById(saved.body.savedBatchId).lean());
    await quiet(); expect(await ExpenseBatch.countDocuments({ workspaceId: driver.workspaceId })).toBe(1);
    expect((await api(owner.token, 'get', '/owner/dashboard')).body.totalPaise).toBe(20000);
  });
  it('a notification failure cannot turn a successful durable commit into a failed save', async () => {
    const { driver } = await pair(); const s = await session(driver); await turn(driver, s, 'food 100');
    const fail = () => { throw new Error('Synthetic socket failure'); };
    financialEvents.on('persisted', fail);
    try {
      const saved = await turn(driver, s, 'yes'); expect(saved.status).toBe(200);
      expect((await ExpenseBatch.findById(saved.body.savedBatchId)).totalPaise).toBe(10000);
    } finally { financialEvents.off('persisted', fail); }
  });
  it('server settlement handles overspend and an exactly accounted advance', async () => {
    const { driver, owner } = await pair(); const s = await session(driver);
    await turn(driver, s, 'diesel 15000'); await turn(driver, s, 'yes');
    expect((await api(owner.token, 'get', `/trips/${driver.tripId}/summary`)).body.settlement).toEqual({ direction: 'balanced', amountPaise: 0 });
    await turn(driver, s, 'food 12.50'); await turn(driver, s, 'yes');
    expect((await api(owner.token, 'get', `/trips/${driver.tripId}/summary`)).body.settlement).toEqual({ direction: 'owner_reimburses', amountPaise: 1250 });
  });
  it('notifies safely when a lost insert acknowledgement recovers an already committed batch', async () => {
    const { driver, owner } = await pair(); const socket = connect(owner.token); await once(socket, 'connect');
    const s = await session(driver); await turn(driver, s, 'food 75');
    const actualCreate = ExpenseBatch.create.bind(ExpenseBatch);
    vi.spyOn(ExpenseBatch, 'create').mockImplementationOnce(async payload => { await actualCreate(payload); throw new Error('Synthetic lost acknowledgement'); });
    const notification = once(socket, 'expense:created'); const saved = await turn(driver, s, 'yes');
    expect((await notification).batchId).toBe(saved.body.savedBatchId);
    expect(await ExpenseBatch.countDocuments({ workspaceId: driver.workspaceId })).toBe(1);
  });
});
