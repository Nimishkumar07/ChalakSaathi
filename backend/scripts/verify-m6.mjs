import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { io } from 'socket.io-client';
const mode = process.argv[2] || 'prepare', origin = process.argv[3] || 'http://localhost:3008';
const url = new URL(origin); assert.ok(['localhost','127.0.0.1'].includes(url.hostname)); assert.equal(url.port, '3008', 'Use the isolated M6 port');
const path = new URL('../../.verification/m6-api-state.json', import.meta.url), sockets = [];
async function api(token, route, body, status = 200) {
  const response = await fetch(`${origin}/api/v1${route}`, { method: body === undefined ? 'GET' : 'POST', headers: { 'Content-Type':'application/json', ...(token ? { Authorization:`Bearer ${token}` } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const data = await response.json(); assert.equal(response.status, status, `${route}: ${data.error?.code || response.status}`); return data;
}
const once = (socket, event, ms = 15000) => new Promise((resolve,reject) => { const timer = setTimeout(() => reject(new Error(`No ${event}`)), ms); socket.once(event, value => { clearTimeout(timer); resolve(value); }); });
async function connect(token, transport = 'websocket') { const socket = io(origin, { auth:{token}, transports:[transport], autoConnect:false, forceNew:true }); sockets.push(socket); const ready = once(socket,'connect'); socket.connect(); await ready; return socket; }
async function session(driver) { return (await api(driver.token, '/voice/sessions', {}, 201)).session; }
async function turn(driver,s,transcript,alternatives) { const input = { transcript, ...(alternatives ? { alternatives } : {}), revision:s.revision, language:'hi-IN', requestId:crypto.randomUUID() }; const result = await api(driver.token, `/voice/sessions/${s.id}/turn`, input); s.revision = result.revision; return { result,input }; }
try {
  assert.equal((await api(null,'/health')).db,'connected');
  if (mode === 'prepare') {
    for (const route of ['/', '/driver', '/driver/expenses', '/driver/trip', '/settings', '/owner', '/owner/trips', '/owner/expenses']) {
      const response = await fetch(origin + route); assert.equal(response.status,200); assert.match(await response.text(),/id="root"/);
    }
    const heroDriver = await api(null,'/auth/demo',{role:'driver'},201), heroOwner = await api(heroDriver.token,'/auth/demo',{role:'owner'},201);
    const hero = await session(heroDriver);
    assert.equal((await turn(heroDriver,hero,'Diesel 4500, puncture 350 aur khana 200')).result.pendingAction.totalPaise,505000);
    assert.equal((await turn(heroDriver,hero,'Diesel 4200 tha')).result.pendingAction.totalPaise,475000);
    assert.equal((await api(heroOwner.token,'/owner/dashboard')).batchCount,0);
    const heroSaved = await turn(heroDriver,hero,'Haan save kar do');
    const heroDashboard = await api(heroOwner.token,'/owner/dashboard'); assert.equal(heroDashboard.totalPaise,475000); assert.equal(heroDashboard.balancePaise,1025000); assert.equal(heroDashboard.batchCount,1);
    assert.equal((await api(heroDriver.token,`/voice/sessions/${hero.id}/turn`,heroSaved.input)).savedBatchId,heroSaved.result.savedBatchId);

    const driver = await api(null,'/auth/demo',{role:'driver'},201), owner = await api(driver.token,'/auth/demo',{role:'owner'},201), outsider = await api(null,'/auth/demo',{role:'owner'},201);
    const socket = await connect(owner.token); await connect(driver.token,'polling'); const stranger = await connect(outsider.token);
    let foreign = 0, events = 0; socket.on('expense:created',()=>events++); stranger.on('expense:created',()=>foreign++);
    const fixture = await session(driver);
    assert.equal((await turn(driver,fixture,'3000 का डीजल भरवारा')).result.pendingAction.totalPaise,300000); await turn(driver,fixture,'रहने दो');
    let r = await turn(driver,fixture,'पिक्चर बनाने में 4.500 लगे'); assert.equal(r.result.pendingAction,null); assert.equal(r.result.clarificationContext.field,'amount');
    await turn(driver,fixture,'450'); r = await turn(driver,fixture,'पंचर'); assert.equal(r.result.pendingAction.totalPaise,45000); await turn(driver,fixture,'रहने दो');
    r = await turn(driver,fixture,'पंचर बनवाने में 430 सौ रुपए लगे'); assert.equal(r.result.clarificationContext.category,'maintenance'); assert.equal(r.result.pendingAction,null);
    r = await turn(driver,fixture,'साढ़े चार सौ'); assert.equal(r.result.pendingAction.totalPaise,45000); await turn(driver,fixture,'रहने दो');
    r = await turn(driver,fixture,'खाने में 400 लगे',['खाने में कुछ अस्पष्ट लगे']); assert.equal(r.result.pendingAction.totalPaise,40000); await turn(driver,fixture,'रहने दो');
    const s = await session(driver), texts = ['तीन हजार का डीजल भरवाया','पंचर बनवाने में साढ़े चार सौ लगे','और खाने में दो सौ','नहीं खाना तीन सौ का था'], totals = [300000,345000,365000,375000];
    for (let i = 0; i < texts.length; i++) { r = await turn(driver,s,texts[i]); assert.equal(r.result.pendingAction.totalPaise,totals[i]); assert.equal((await api(owner.token,'/owner/dashboard')).totalPaise,0); }
    assert.equal(events,0); const notification = once(socket,'expense:created'); const saved = await turn(driver,s,'हाँ कर दो'); assert.equal((await notification).batchId,saved.result.savedBatchId);
    const dashboard = await api(owner.token,'/owner/dashboard'); assert.equal(dashboard.totalPaise,375000); assert.equal(dashboard.balancePaise,1125000); assert.equal(dashboard.batchCount,1);
    assert.deepEqual([dashboard.categoryTotals.fuel,dashboard.categoryTotals.maintenance,dashboard.categoryTotals.food],[300000,45000,30000]);
    assert.equal((await api(driver.token,`/voice/sessions/${s.id}/turn`,saved.input)).savedBatchId,saved.result.savedBatchId); assert.equal(foreign,0);
    for (let i = 0; i < 20; i++) { await turn(driver,s,'मेरे पास कितने पैसे बचे हैं'); assert.equal((await api(owner.token,'/owner/dashboard')).totalPaise,375000); }
    const recovery = await session(driver); await turn(driver,recovery,'डीजल 3000'); await turn(driver,recovery,'पंचर 430 सौ'); await turn(driver,recovery,'खाने में 200 लगे');
    const held = (await api(driver.token,`/voice/sessions/${recovery.id}`)).session; assert.equal(held.pendingAction.totalPaise,320000); assert.equal(held.clarificationContext.category,'maintenance');
    await mkdir(new URL('../../.verification/', import.meta.url),{recursive:true}); await writeFile(path,JSON.stringify({origin,driver,owner,s,recovery,confirmation:saved.input,batchId:saved.result.savedBatchId,heroDriver,heroOwner,hero,heroConfirmation:heroSaved.input,heroBatchId:heroSaved.result.savedBatchId}));
    console.log(JSON.stringify({result:'PASS',phase:'prepare',originalHeroTotalPaise:475000,originalHeroBalancePaise:1025000,spaShellRoutes:8,observedFixtures:4,totalPaise:375000,balancePaise:1125000,batches:1,noWriteBeforeConfirmation:true,websocket:true,polling:true,foreignEvents:foreign,persistedClarification:true,sequentialReadOnlyTurns:20,unexpected429:0,note:'Actual HTTP/MongoDB/socket verification; no physical audio claim.'}));
  } else {
    const state = JSON.parse(await readFile(path,'utf8')); assert.equal(state.origin,origin); const socket = await connect(state.owner.token);
    if (mode === 'restart-watch') { const lost = once(socket,'disconnect',60000); console.log('READY: watching isolated M6 backend restart'); await lost; await once(socket,'connect'); assert.equal((await api(state.owner.token,'/owner/dashboard')).totalPaise,375000); console.log(JSON.stringify({result:'PASS',phase:'established-socket-reconnected'})); }
    else if (mode === 'resume') {
      assert.equal((await api(state.heroDriver.token,`/voice/sessions/${state.hero.id}/turn`,state.heroConfirmation)).savedBatchId,state.heroBatchId);
      const original = await api(state.heroOwner.token,'/owner/dashboard'); assert.equal(original.batchCount,1); assert.equal(original.totalPaise,475000); assert.equal(original.balancePaise,1025000);

      const current = (await api(state.driver.token,`/voice/sessions/${state.recovery.id}`)).session;
      if (current.state === 'clarifying') { state.recovery.revision = current.revision; assert.equal(current.clarificationContext.category,'maintenance'); assert.equal(current.pendingAction.totalPaise,320000); const clarified = await turn(state.driver,state.recovery,'साढ़े चार सौ'); assert.equal(clarified.result.pendingAction.totalPaise,365000); await turn(state.driver,state.recovery,'टोल 400 450'); const rejected = await turn(state.driver,state.recovery,'नहीं'); assert.equal(rejected.result.pendingAction.totalPaise,365000); await turn(state.driver,state.recovery,'रहने दो'); }
      assert.equal((await api(state.driver.token,`/voice/sessions/${state.s.id}/turn`,state.confirmation)).savedBatchId,state.batchId);
      const data = await api(state.owner.token,'/owner/dashboard'); assert.equal(data.batchCount,1); assert.equal(data.totalPaise,375000); assert.equal(data.balancePaise,1125000);
      console.log(JSON.stringify({result:'PASS',phase:'after-restart',originalHeroTotalPaise:475000,originalHeroBalancePaise:1025000,totalPaise:375000,balancePaise:1125000,batches:1,durableReplay:true,clarificationRecoveredAndCancelled:true}));
    } else throw new Error('Use prepare, restart-watch or resume');
  }
} finally { sockets.forEach(s=>s.disconnect()); }
