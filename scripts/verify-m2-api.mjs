import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
const mode = process.argv[2] || 'prepare';
const origin = process.argv[3] || 'http://localhost:3002';
const statePath = new URL('../.verification/m2-api-state.json', import.meta.url);
async function api(token, path, body, method = body === undefined ? 'GET' : 'POST', expected = 200) {
  const response = await fetch(`${origin}/api/v1${path}`, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
  const data = await response.json();
  assert.equal(response.status, expected, `${method} ${path}: ${data.error?.code || response.status}`);
  return data;
}
async function demo() { return api(null, '/auth/demo', { role: 'driver' }, 'POST', 201); }
async function session(d) { return (await api(d.token, '/voice/sessions', {}, 'POST', 201)).session; }
async function turn(token, s, transcript) {
  const input = { transcript, revision: s.revision, language: 'hi-IN', requestId: crypto.randomUUID() };
  const data = await api(token, `/voice/sessions/${s.id}/turn`, input); s.revision = data.revision;
  return { data, input };
}
assert.equal((await api(null, '/health')).db, 'connected');
if (mode === 'prepare') {
  for (const path of ['/', '/diagnostics/speech', '/diagnostics/voice-engine', '/diagnostics/expenses']) {
    const r = await fetch(`${origin}${path}`); assert.equal(r.status, 200); assert.match(await r.text(), /id="root"/);
  }
  const driver = await demo(); const s = await session(driver);
  assert.equal((await turn(driver.token, s, 'Diesel 4500, puncture 350 aur khana 200.')).data.pendingAction.totalPaise, 505000);
  assert.equal((await api(driver.token, `/trips/${driver.tripId}/expenses`)).batchCount, 0);
  assert.equal((await turn(driver.token, s, 'Nahi, diesel 4200 tha.')).data.pendingAction.totalPaise, 475000);
  assert.equal((await api(driver.token, `/trips/${driver.tripId}/summary`)).totalPaise, 0);
  const confirmed = await turn(driver.token, s, 'Haan, save kar do.');
  assert.match(confirmed.data.savedBatchId, /^[a-f0-9]{24}$/);
  assert.equal(confirmed.data.pendingAction, null);
  assert.equal((await api(driver.token, `/voice/sessions/${s.id}/turn`, confirmed.input)).savedBatchId, confirmed.data.savedBatchId);
  const history = await api(driver.token, `/trips/${driver.tripId}/expenses`);
  assert.equal(history.batchCount, 1); assert.deepEqual(history.batches[0].items.map(i => i.amountPaise), [420000, 35000, 20000]);
  const summary = await api(driver.token, `/trips/${driver.tripId}/summary`); assert.equal(summary.balancePaise, 1025000);
  assert.match((await turn(driver.token, s, 'Kitna paisa bacha hai?')).data.responseText, /10,250/);
  const owner = await api(driver.token, '/auth/demo', { role: 'owner' }, 'POST', 201);
  assert.deepEqual(await api(owner.token, `/trips/${driver.tripId}/summary`), summary);
  assert.deepEqual(await api(owner.token, `/trips/${driver.tripId}/expenses`), history);
  assert.equal((await api(owner.token, '/owner/dashboard')).totalPaise, 475000);
  const stranger = await demo(); await api(stranger.token, `/trips/${driver.tripId}/summary`, undefined, 'GET', 404);
  const strangerOwner = await api(stranger.token, '/auth/demo', { role: 'owner' }, 'POST', 201);
  await api(strangerOwner.token, `/trips/${driver.tripId}/expenses`, undefined, 'GET', 404);
  const complex = await demo(); const cs = await session(complex);
  assert.equal((await turn(complex.token, cs, 'डीजल में 3000 पंचर में 400 नहीं 450 और खाने में ₹200 लगे')).data.pendingAction.totalPaise, 365000);
  await turn(complex.token, cs, 'yes');
  assert.equal((await api(complex.token, `/trips/${complex.tripId}/summary`)).totalPaise, 365000);
  const pending = await session(driver); await turn(driver.token, pending, 'toll 25');
  await mkdir(new URL('../.verification/', import.meta.url), { recursive: true });
  // Ephemeral demo tokens stay in an ignored local test file and never enter logs/git.
  await writeFile(statePath, JSON.stringify({ origin, driver, owner, sessionId: s.id, confirmation: confirmed.input, batchId: confirmed.data.savedBatchId, pending }));
  console.log(JSON.stringify({ result: 'PASS', phase: 'prepare', heroTotalPaise: 475000, balancePaise: 1025000, heroBatches: 1, ownerMatches: true, tenantIsolation: true, complexTotalPaise: 365000, pendingDraftRetainedForRestart: true, physicalAudioTest: false }));
} else if (mode === 'resume') {
  const state = JSON.parse(await readFile(statePath, 'utf8')); assert.equal(state.origin, origin);
  const { driver, owner } = state;
  assert.equal((await api(driver.token, `/voice/sessions/${state.sessionId}`)).session.savedBatchId, state.batchId);
  const replay = await api(driver.token, `/voice/sessions/${state.sessionId}/turn`, state.confirmation);
  assert.equal(replay.savedBatchId, state.batchId); assert.equal(replay.replayed, true);
  assert.equal((await api(driver.token, `/trips/${driver.tripId}/expenses`)).batchCount, 1);
  assert.equal((await api(owner.token, `/trips/${driver.tripId}/summary`)).balancePaise, 1025000);
  const pending = (await api(driver.token, `/voice/sessions/${state.pending.id}`)).session;
  assert.equal(pending.pendingAction.totalPaise, 2500);
  const cancel = await turn(driver.token, pending, 'रहने दो'); assert.equal(cancel.data.pendingAction, null);
  assert.equal((await api(driver.token, `/trips/${driver.tripId}/summary`)).balancePaise, 1025000);
  console.log(JSON.stringify({ result: 'PASS', phase: 'after-restart', heroBatches: 1, balancePaise: 1025000, durableReplay: true, durableDraft: true, cancellationWithoutWrite: true, physicalAudioTest: false }));
} else throw new Error('Use prepare or resume');
