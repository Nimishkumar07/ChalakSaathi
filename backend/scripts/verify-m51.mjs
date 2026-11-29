import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { io } from 'socket.io-client';

const mode = process.argv[2] || 'prepare';
const origin = process.argv[3] || 'http://localhost:3006';
const statePath = new URL('../../.verification/m51-api-state.json', import.meta.url);
const clients = [];
async function api(token, path, body, expected = 200) {
  const r = await fetch(`${origin}/api/v1${path}`, { method: body === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const result = await r.json(); assert.equal(r.status, expected, `${path}: ${result.error?.code || r.status}`); return result;
}
function once(socket, event, timeout = 12000) { return new Promise((resolve, reject) => { const timer = setTimeout(() => reject(Error(`No ${event}`)), timeout); socket.once(event, value => { clearTimeout(timer); resolve(value); }); }); }
async function connect(token, transport = 'websocket') {
  const socket = io(origin, { auth: { token }, transports: [transport], forceNew: true, autoConnect: false }); clients.push(socket);
  const ready = once(socket, 'connect'); socket.connect(); await ready; return socket;
}
async function turn(driver, session, transcript) {
  const input = { transcript, language: 'hi-IN', revision: session.revision, requestId: crypto.randomUUID() };
  const result = await api(driver.token, `/voice/sessions/${session.id}/turn`, input); session.revision = result.revision; return { result, input };
}
try {
  assert.equal((await api(null, '/health')).db, 'connected');
  if (mode === 'prepare') {
    const driver = await api(null, '/auth/demo', { role: 'driver' }, 201);
    const owner = await api(driver.token, '/auth/demo', { role: 'owner' }, 201);
    const outsider = await api(null, '/auth/demo', { role: 'owner' }, 201);
    const socket = await connect(owner.token); const polling = await connect(driver.token, 'polling'); const stranger = await connect(outsider.token);
    let foreign = 0, events = 0; stranger.on('expense:created', () => foreign++); socket.on('expense:created', () => events++);
    assert.equal(socket.io.engine.transport.name, 'websocket'); assert.equal(polling.io.engine.transport.name, 'polling');
    const session = (await api(driver.token, '/voice/sessions', {}, 201)).session;
    assert.equal((await api(owner.token, '/owner/dashboard')).balancePaise, 1500000);
    assert.equal((await turn(driver, session, 'डीजल में 4500, पंचर में 350 और खाने में 200 रुपये लगे।')).result.pendingAction.totalPaise, 505000);
    assert.equal((await api(owner.token, '/owner/dashboard')).totalPaise, 0);
    assert.equal((await turn(driver, session, 'नहीं, डीजल में 4200 लगे थे।')).result.pendingAction.totalPaise, 475000);
    assert.equal((await api(owner.token, '/owner/dashboard')).totalPaise, 0); assert.equal(events, 0);
    const notification = once(socket, 'expense:created'); const started = performance.now();
    const saved = await turn(driver, session, 'हां सेव कर दो'); const event = await notification; const notificationMs = Math.round(performance.now() - started);
    assert.equal(event.batchId, saved.result.savedBatchId);
    const dashboard = await api(owner.token, '/owner/dashboard'); assert.equal(dashboard.totalPaise, 475000); assert.equal(dashboard.balancePaise, 1025000); assert.equal(dashboard.batchCount, 1);
    assert.deepEqual([dashboard.categoryTotals.fuel, dashboard.categoryTotals.maintenance, dashboard.categoryTotals.food], [420000, 35000, 20000]);
    const replay = await api(driver.token, `/voice/sessions/${session.id}/turn`, saved.input); assert.equal(replay.savedBatchId, event.batchId);
    await turn(driver, session, 'toll 500'); await turn(driver, session, 'रहने दो');
    assert.equal((await api(owner.token, '/owner/dashboard')).batchCount, 1);
    await api(outsider.token, `/trips/${driver.tripId}/summary`, undefined, 404); assert.equal(foreign, 0);
    socket.disconnect(); await turn(driver, session, 'food 25'); await turn(driver, session, 'yes');
    const reconnected = once(socket, 'connect'); socket.connect(); await reconnected;
    assert.equal((await api(owner.token, '/owner/dashboard')).totalPaise, 477500);
    // 20 sustained cycles: 40 voice-equivalent turns + 160 linked reads.
    // Repeated commands in different utterances are legitimate; no interim audio is simulated.
    let requests = 0;
    for (let i = 0; i < 20; i++) {
      await turn(driver, session, 'खाने में एक रुपये लगे'); requests++;
      for (let view = 0; view < 2; view++) {
        await api(driver.token, '/trips/active');
        await api(driver.token, `/trips/${driver.tripId}/summary`);
        await api(driver.token, `/trips/${driver.tripId}/expenses?limit=5`);
        const data = await api(owner.token, '/owner/dashboard');
        assert.equal(data.totalPaise, 477500); requests += 4;
      }
      await turn(driver, session, 'मेरे पास कितने पैसे बचे हैं'); requests++;
    }
    assert.equal((await api(driver.token, `/voice/sessions/${session.id}`)).session.pendingAction.totalPaise, 2000);
    await turn(driver, session, 'नहीं');
    assert.equal((await api(owner.token, '/owner/dashboard')).totalPaise, 477500);
    console.log(JSON.stringify({ result: 'PASS', phase: 'sustained', cycles: 20, voiceTurns: 40, linkedReads: 160, requests, unexpected429: 0, cancellationPreservedTotalPaise: 477500 }));
    await mkdir(new URL('../../.verification/', import.meta.url), { recursive: true });
    await writeFile(statePath, JSON.stringify({ origin, driver, owner, session, confirmation: saved.input, batchId: event.batchId }));
    console.log(JSON.stringify({ result: 'PASS', phase: 'prepare', heroPaise: 475000, heroBalancePaise: 1025000, heroBatches: 1, websocket: true, polling: true, tenantIsolation: true, cancellationWithoutWrite: true, reconnectTotalPaise: 477500, notificationMs, note: 'One local sample; not an SLA. Typed/API verification, no audio.' }));
  } else if (mode === 'restart-watch') {
    const state = JSON.parse(await readFile(statePath, 'utf8')); assert.equal(state.origin, origin);
    const socket = await connect(state.owner.token);
    const lost = once(socket, 'disconnect', 60000);
    console.log('READY: connected owner is watching for backend restart');
    await lost; await once(socket, 'connect');
    const data = await api(state.owner.token, '/owner/dashboard');
    assert.equal(data.totalPaise, 477500); assert.equal(data.batchCount, 2);
    console.log(JSON.stringify({ result: 'PASS', phase: 'established-socket-reconnected-after-restart', totalPaise: data.totalPaise, batches: data.batchCount }));
  } else if (mode === 'resume') {
    const state = JSON.parse(await readFile(statePath, 'utf8')); assert.equal(state.origin, origin);
    await connect(state.owner.token); await connect(state.driver.token, 'polling');
    const data = await api(state.owner.token, '/owner/dashboard'); assert.equal(data.totalPaise, 477500); assert.equal(data.balancePaise, 1022500); assert.equal(data.batchCount, 2);
    assert.equal((await api(state.driver.token, `/voice/sessions/${state.session.id}/turn`, state.confirmation)).savedBatchId, state.batchId);
    assert.equal((await api(state.owner.token, '/owner/dashboard')).batchCount, 2);
    console.log(JSON.stringify({ result: 'PASS', phase: 'after-restart', totalPaise: 477500, balancePaise: 1022500, batches: 2, durableReplay: true, websocket: true, polling: true }));
  } else throw Error('Use prepare or resume.');
} finally { clients.forEach(socket => socket.disconnect()); }
