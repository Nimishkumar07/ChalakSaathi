import assert from 'node:assert/strict';
const origin = process.argv[2] || 'http://localhost:3006';
async function api(token, path, body) {
  const response = await fetch(`${origin}/api/v1${path}`, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  return { status: response.status, data: await response.json(), retryAfter: response.headers.get('retry-after') };
}
const driver = (await api(null, '/auth/demo', { role: 'driver' })).data;
assert.ok(driver.token);
const owner = (await api(driver.token, '/auth/demo', { role: 'owner' })).data;
const s = (await api(driver.token, '/voice/sessions', {})).data.session;
const initial = { transcript: 'डीजल तीन हजार', language: 'hi-IN', revision: s.revision, requestId: crypto.randomUUID() };
const pending = await api(driver.token, `/voice/sessions/${s.id}/turn`, initial); assert.equal(pending.status, 200);
const input = { ...initial, transcript: 'हां', revision: pending.data.revision, requestId: crypto.randomUUID() };
const saved = await api(driver.token, `/voice/sessions/${s.id}/turn`, input); assert.ok(saved.data.savedBatchId);
let rejected;
for (let i = 0; i < 65; i++) {
  const r = await api(driver.token, `/voice/sessions/${s.id}/turn`, input);
  if (r.status === 429) { rejected = r; break; }
  assert.equal(r.status, 200); assert.equal(r.data.savedBatchId, saved.data.savedBatchId);
}
assert.equal(rejected?.data.error.policy, 'voice-turns'); assert.ok(Number(rejected.retryAfter) > 0);
const summary = await api(driver.token, `/trips/${driver.tripId}/summary`); assert.equal(summary.status, 200); assert.equal(summary.data.totalPaise, 300000);
const dashboard = await api(owner.token, '/owner/dashboard'); assert.equal(dashboard.status, 200); assert.equal(dashboard.data.batchCount, 1);
console.log(JSON.stringify({ result: 'PASS', rejectedEndpoint: '/voice/sessions/:id/turn', source: 'Express', policy: rejected.data.error.policy, status: rejected.status, retryAfterSeconds: Number(rejected.retryAfter), driverReadsAvailable: true, linkedOwnerAvailable: true, batchCount: 1, totalPaise: dashboard.data.totalPaise, note: 'Bounded synthetic replay test, not an audio or load-capacity claim.' }));
