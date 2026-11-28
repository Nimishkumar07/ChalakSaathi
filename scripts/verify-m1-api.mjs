import assert from 'node:assert/strict';
const origin = process.argv[2] || 'http://localhost:3000';
const base = `${origin}/api/v1/diagnostics/voice-engine/sessions`;
async function json(url, options = {}) {
  const response = await fetch(url, options);
  return { status: response.status, data: await response.json() };
}
async function create() {
  const r = await json(base, { method: 'POST' });
  assert.equal(r.status, 201); return r.data.session;
}
async function turn(session, transcript, requestId = crypto.randomUUID()) {
  const r = await json(`${base}/${session.id}/turn`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ transcript, revision: session.revision, requestId, language: 'hi-IN' }),
  });
  assert.equal(r.status, 200); session.revision = r.data.revision; return r.data;
}
const health = await json(`${origin}/api/v1/health`);
assert.equal(health.status, 200); assert.equal(health.data.db, 'connected');
for (const path of ['/', '/diagnostics/speech', '/diagnostics/voice-engine']) {
  const r = await fetch(`${origin}${path}`); assert.equal(r.status, 200);
  assert.match(await r.text(), /id="root"/);
}
let s = await create();
let r = await turn(s, 'डीजल में ₹3000 लगे'); assert.equal(r.pendingAction.totalPaise, 300000);
s = await create();
r = await turn(s, 'डीजल में 4500 और पंचर में 350 लगे'); assert.equal(r.pendingAction.totalPaise, 485000);
s = await create();
r = await turn(s, 'डीजल में 3000 पंचर में 400 नहीं 450 और खाने में ₹200 लगे');
assert.deepEqual(r.pendingAction.expenses.map(e => [e.category, e.amountPaise]), [['fuel', 300000], ['maintenance', 45000], ['food', 20000]]);
assert.equal(r.pendingAction.totalPaise, 365000); assert.equal(r.provider, 'rules');
r = await turn(s, 'नहीं डीजल 4200 था'); assert.equal(r.pendingAction.totalPaise, 485000);
r = await turn(s, 'हां सेव कर दो', 'confirmation');
assert.equal(r.persistenceSkipped, true); assert.equal(r.savedBatchId, undefined);
assert.equal(r.state, 'awaiting_confirmation');
r = await turn(s, 'हां सेव कर दो', 'confirmation'); assert.equal(r.replayed, true);
r = await turn(s, 'कितना पैसा बचा है'); assert.equal(r.intent, 'QUERY_BALANCE');
assert.equal(r.pendingAction.totalPaise, 485000);
s = await create(); await turn(s, 'डीजल'); r = await turn(s, 'डेढ़ हजार रुपए'); assert.equal(r.pendingAction.totalPaise, 150000);
s = await create(); r = await turn(s, '₹2500'); assert.equal(r.state, 'clarifying');
r = await turn(s, 'खाना'); assert.equal(r.pendingAction.totalPaise, 250000);
r = await turn(s, 'cancel'); assert.equal(r.pendingAction, null);
console.log(JSON.stringify({ result: 'PASS', origin, health: 'connected', routes: 3, observedFixtures: 8, complexTotalPaise: 365000, confirmation: 'persistenceSkipped', actualMicrophoneTest: false }));
