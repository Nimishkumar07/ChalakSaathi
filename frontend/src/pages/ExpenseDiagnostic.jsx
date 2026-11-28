import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useVoiceSession } from '../hooks/useVoiceSession.js';
import { saveDemoAuth } from '../services/demoApi.js';

const AUTH_KEY = 'chalaksaathi-m2-demo';
const rupees = paise => (paise / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
function readAuth() {
  try { return JSON.parse(sessionStorage.getItem(AUTH_KEY)) || null; } catch { return null; }
}
async function api(auth, path, options = {}) {
  const response = await fetch(`/api/v1${path}`, { ...options, headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: `Bearer ${auth.token}` } : {}) } });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data?.error?.message || 'Request failed.');
  return data;
}
function FinancialVoice({ auth, onChange }) {
  const [text, setText] = useState('');
  const [autoSpeak, setAutoSpeak] = useState(true);
  const storageKey = `chalaksaathi-m2-voice-${auth.workspaceId}`;
  const voice = useVoiceSession({ apiBase: '/api/v1/voice', token: auth.token, autoSpeak });
  const { restoreSession } = voice;
  useEffect(() => {
    const id = sessionStorage.getItem(storageKey);
    if (id) restoreSession(id);
  }, [storageKey, restoreSession]);
  useEffect(() => {
    if (voice.sessionId) sessionStorage.setItem(storageKey, voice.sessionId);
  }, [voice.sessionId, storageKey]);
  useEffect(() => { if (voice.turnResult) onChange(); }, [voice.turnResult, onChange]);
  const busy = voice.uiState === 'processing';
  const pending = voice.turnResult?.pendingAction;
  const submit = transcript => voice.submitTranscript(transcript);
  const reset = async () => { if (await voice.resetSession()) sessionStorage.removeItem(storageKey); };
  return <section className="bg-white rounded-xl border p-4 space-y-3">
    <h2 className="text-xl font-bold">Driver voice — real financial persistence</h2>
    <p>Use only when safely parked. Keyless rules mode supports Hindi/Hinglish commands. Saved appears only after a database acknowledgement.</p>
    <div className="flex flex-wrap gap-3">
      <button className="btn-primary" disabled={busy || !voice.stt.supported} onClick={voice.startMic}>Speak (live mic)</button>
      <button className="btn-danger" onClick={voice.stopMic}>Stop mic</button>
      <button className="btn-danger" onClick={voice.tts.stop}>Stop audio</button>
      <label><input type="checkbox" checked={autoSpeak} onChange={e => setAutoSpeak(e.target.checked)} /> Speak Hindi response</label>
    </div>
    <p className="text-sm">UI: {voice.uiState} · Conversation: {voice.turnResult?.state || 'idle'} · Revision: {voice.revision}</p>
    <p className="text-sm">Hindi voices: {voice.tts.hindiVoices.map(v => `${v.name || 'Hindi'} (${v.lang})`).join(', ') || 'Unavailable — text fallback'} · Speech rate: 0.9</p>
    <label className="block text-sm">Hindi playback voice (manual listening check required): <select aria-label="Hindi playback voice" className="border rounded p-2" value={voice.tts.preferredVoiceName} onChange={e => voice.tts.setPreferredVoiceName(e.target.value)}><option value="">Automatic hi-IN voice</option>{voice.tts.hindiVoices.map(v => <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>)}</select></label>
    <form onSubmit={e => { e.preventDefault(); submit(text); }} className="flex flex-wrap gap-2">
      <input aria-label="Expense transcript" className="min-w-0 flex-1 border rounded-lg p-3" maxLength={1000} value={text} onChange={e => setText(e.target.value)} placeholder="Diesel 4500, puncture 350 aur khana 200" />
      <button className="btn-primary" disabled={busy || !text.trim()}>Send transcript</button>
    </form>
    <p className="text-sm">Recognized: {voice.stt.interimTranscript || voice.recognizedTranscript || '—'}</p>
    <div className="flex flex-wrap gap-2">
      <button className="btn-primary" disabled={busy || !voice.turnResult?.requiresConfirmation} onClick={() => submit('हां सेव कर दो')}>Confirm and save</button>
      <button className="btn-danger" disabled={busy} onClick={() => submit('रहने दो')}>Cancel draft</button>
      <button className="btn-primary" disabled={busy} onClick={() => submit('पूरा लंबित हिसाब')}>Hear full pending breakdown</button>
      <button className="btn-primary" disabled={busy || !voice.sessionId} onClick={() => restoreSession()}>Recover session</button>
      <button className="btn-danger" disabled={busy} onClick={reset}>Reset voice session</button>
    </div>
    <p role="status" className="p-3 bg-amber/10 rounded-lg">{voice.turnResult?.responseText || 'नया खर्च बोलें।'}</p>
    {(voice.apiError || voice.stt.error || voice.tts.ttsWarning || voice.turnResult?.validationError) && <p role="alert" className="text-danger">{voice.apiError || voice.stt.error || voice.tts.ttsWarning || voice.turnResult?.validationError}</p>}
    {voice.turnResult?.savedBatchId && <p className="text-success">Persisted batch: {voice.turnResult.savedBatchId}</p>}
    <h3 className="font-bold">Pending preview (excluded from balance)</h3>
    <ul>{pending?.expenses.map(item => <li key={item.id} className="flex justify-between gap-3 border-b py-2"><span>{item.category}</span><span>{rupees(item.amountPaise)}</span></li>)}</ul>
    <p>Pending total: {rupees(pending?.totalPaise || 0)}</p>
    <p className="text-sm">Examples: “नहीं डीजल 4200 था”, “रहने दो”, “डेढ़ हजार रुपए”, “कितना पैसा बचा है”.</p>
  </section>;
}

export default function ExpenseDiagnostic() {
  const [auth, setAuth] = useState(readAuth);
  const [summary, setSummary] = useState(null);
  const [history, setHistory] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const refresh = useCallback(async () => {
    if (!auth) return;
    try {
      const [nextSummary, nextHistory] = await Promise.all([api(auth, `/trips/${auth.tripId}/summary`), api(auth, `/trips/${auth.tripId}/expenses?page=${page}&limit=20`)]);
      setSummary(nextSummary); setHistory(nextHistory); setError('');
    } catch (err) { setError(err.message); }
  }, [auth, page]);
  useEffect(() => { refresh(); }, [refresh]);
  async function enter(role, fresh = false) {
    setBusy(true); setError('');
    try {
      const next = await api(fresh ? null : auth, '/auth/demo', { method: 'POST', body: JSON.stringify({ role }) });
      saveDemoAuth(next); setAuth(next); setSummary(null); setHistory(null); setPage(1);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <main className="min-h-screen bg-off-white text-navy p-4">
    <div className="max-w-4xl mx-auto space-y-4">
      <Link to="/" className="underline">Home</Link> · <Link to="/diagnostics/voice-engine" className="underline">M1 non-persistent diagnostics</Link>
      <h1 className="text-2xl font-bold">Expense verification (M2)</h1>
      <p>Isolated demo data. This page writes actual confirmed expenses to MongoDB. No payments or real identity verification.</p>
      <div className="flex flex-wrap gap-3">
        <button className="btn-primary" disabled={busy} onClick={() => enter('driver', true)}>New isolated demo workspace</button>
        {auth && <><button className="btn-primary" disabled={busy} onClick={() => enter('driver')}>Driver view</button><button className="btn-primary" disabled={busy} onClick={() => enter('owner')}>Owner view (same workspace)</button><button className="btn-primary" onClick={refresh}>Refresh saved records</button></>}
      </div>
      {error && <p role="alert" className="text-danger">{error}</p>}
      {auth && <p className="text-sm break-all">Demo role: {auth.user.role} · Workspace: {auth.workspaceId}</p>}
      {summary && <section className="bg-white rounded-xl border p-4 space-y-2">
        <h2 className="text-xl font-bold">{summary.trip.origin} → {summary.trip.destination}</h2>
        <p>Advance: {rupees(summary.advancePaise)}</p><p>Confirmed expenses: {rupees(summary.totalPaise)}</p>
        <p className="font-bold">{summary.balancePaise < 0 ? 'Overspend' : 'Remaining balance'}: {rupees(Math.abs(summary.balancePaise))}</p>
        <p>Confirmed items: {summary.expenseCount}</p>
        <ul className="flex flex-wrap gap-3">{Object.entries(summary.categoryTotals).map(([category, amount]) => <li key={category}>{category}: {rupees(amount)}</li>)}</ul>
      </section>}
      {auth?.user.role === 'driver' && <FinancialVoice key={auth.token} auth={auth} onChange={refresh} />}
      {auth?.user.role === 'owner' && <p>Owner read view. Switch to Driver view in this workspace to record expenses. Refresh to see saved batches.</p>}
      {history && <section className="bg-white rounded-xl border p-4 space-y-3">
        <h2 className="text-xl font-bold">Persisted history — {history.batchCount} batches</h2>
        {!history.batches.length && <p>No confirmed expenses.</p>}
        {history.batches.map(batch => <article key={batch._id} className="border-b pb-3 break-words"><p className="text-sm">Batch {batch._id} · {new Date(batch.confirmedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</p><ul>{batch.items.map(item => <li key={item.id}>{item.category}: {rupees(item.amountPaise)}</li>)}</ul><p className="font-bold">Batch total: {rupees(batch.totalPaise)}</p></article>)}
        <div className="flex gap-3"><button className="btn-primary" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</button><span>Page {page}</span><button className="btn-primary" disabled={page * 20 >= history.batchCount} onClick={() => setPage(p => p + 1)}>Next</button></div>
      </section>}
    </div>
  </main>;
}
