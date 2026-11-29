// @vitest-environment jsdom
// UI fixtures simulate HTTP/browser APIs. Real persistence is checked separately.
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../src/App.jsx';
import { AUTH_KEY } from '../src/services/demoApi.js';

vi.mock('socket.io-client', () => ({ io: () => ({ on() { return this; }, removeAllListeners() {}, disconnect() {}, io: { on() {}, removeAllListeners() {} } }) }));
let server;
let fetchMock;
const response = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
const pendingItems = [{ id: 'fuel', category: 'fuel', amountPaise: 450000 }, { id: 'maintenance', category: 'maintenance', amountPaise: 35000 }, { id: 'food', category: 'food', amountPaise: 20000 }];
function snapshot(extra = {}) { return { success: true, sessionId: 'voice-test', revision: server.revision, state: server.state, pendingAction: server.pending, requiresConfirmation: server.state === 'awaiting_confirmation', responseText: 'सूची जाँचें।', ...extra }; }
function save() { server.batches = [{ _id: 'saved-batch-test', items: server.pending.expenses, totalPaise: server.pending.totalPaise, confirmedAt: '2026-11-28T10:00:00Z' }]; server.savedId = 'saved-batch-test'; server.pending = null; server.state = 'completed'; server.revision += 2; return snapshot({ savedBatchId: server.savedId, responseText: '4750 रुपये के खर्च सेव हो गए।' }); }
function summary() {
  const totalPaise = server.batches[0]?.totalPaise || 0;
  return { success: true, trip: server.trip, advancePaise: server.advance, totalPaise, balancePaise: server.advance - totalPaise, expenseCount: server.batches[0]?.items.length || 0, categoryTotals: { fuel: server.batches[0]?.items[0]?.amountPaise || 0, maintenance: server.batches[0]?.items[1]?.amountPaise || 0, food: server.batches[0]?.items[2]?.amountPaise || 0, toll: 0, parking: 0, loading: 0, other: 0 } };
}
beforeEach(() => {
  sessionStorage.clear(); localStorage.clear(); window.history.replaceState({}, '', '/');
  server = { advance: 1500000, revision: 0, pending: null, state: 'idle', batches: [], mode: 'ok', trip: { _id: 'trip-test', origin: 'Delhi (demo)', destination: 'Jaipur (demo)', status: 'active', vehicleId: 'vehicle-test' }, workspace: 'workspace-test' };
  window.SpeechRecognition = class { start() { this.onstart?.(); } abort() { this.onend?.(); } };
  window.speechSynthesis = { getVoices: () => [{ name: 'Test Hindi voice', lang: 'hi-IN' }], addEventListener: vi.fn(), removeEventListener: vi.fn(), cancel: vi.fn(), speak: vi.fn() };
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  fetchMock = vi.fn(async (url, options = {}) => {
    const path = String(url); const method = options.method || 'GET'; const body = options.body ? JSON.parse(options.body) : null;
    if (path.endsWith('/auth/demo')) return response({ success: true, token: `${body.role}-token`, workspaceId: server.workspace, user: { role: body.role, id: `${body.role}-identity` }, tripId: 'trip-test', expiresAt: '2099-01-01T00:00:00Z' }, 201);
    if (server.expired) return response({ success: false, error: { code: 'SESSION_EXPIRED', message: 'Demo expired' } }, 401);
    if (path.endsWith('/trips/active')) return response({ success: true, trip: server.trip, vehicle: { registrationNumber: 'DEMO-TRUCK-01' } });
    if (path.includes('/summary')) return response(summary());
    if (path.includes('/expenses')) {
      if (server.historyGate) await server.historyGate;
      return response({ success: true, batches: server.batches, batchCount: server.batches.length, page: 1, limit: 10 });
    }
    if (path.endsWith('/voice/sessions') && method === 'POST') return response({ success: true, session: { id: 'voice-test', revision: 0, state: 'idle' } }, 201);
    if (path.endsWith('/voice-test') && method === 'GET') {
      if (server.mode === 'uncertain' && server.pending) save();
      return response({ success: true, session: { id: 'voice-test', revision: server.revision, state: server.state, pendingAction: server.pending, savedBatchId: server.savedId } });
    }
    if (path.endsWith('/turn')) {
      const text = body.transcript;
      if (/^हां/.test(text)) {
        if (server.confirmGate) await server.confirmGate;
        if (server.mode === 'failed') return response(snapshot({ validationError: 'Rejected write', responseText: 'सेव नहीं हुआ। खर्च लंबित है।' }));
        if (server.mode === 'uncertain') return response({ success: false, error: { code: 'COMMIT_OUTCOME_UNKNOWN', message: 'Recover this save' } }, 503);
        if (server.mode === 'stale') { server.pending.expenses[0].amountPaise = 420000; server.pending.totalPaise = 475000; server.revision++; server.mode = 'ok'; return response({ success: false, error: { code: 'STALE_REVISION', currentRevision: server.revision, message: 'Draft changed' } }, 409); }
        return response(save());
      }
      if (text.includes('4500')) { server.pending = { expenses: structuredClone(pendingItems), totalPaise: 505000 }; server.state = 'awaiting_confirmation'; }
      else if (text.includes('4200')) { server.pending.expenses[0].amountPaise = 420000; server.pending.totalPaise = 475000; }
      else if (text === 'रहने दो') { server.pending = null; server.state = 'cancelled'; }
      server.revision++;
      return response(snapshot({ responseText: text.includes('बचा') ? 'आपके पास अभी 10,250 रुपये बचे हैं।' : 'सूची जाँचें।' }));
    }
    throw new Error(`Unexpected test endpoint ${method} ${path}`);
  });
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
async function start() {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /Start Driver Demo/ }));
  await screen.findByRole('button', { name: 'खर्च बोलें' });
  await screen.findByText('DEMO-TRUCK-01', { exact: false });
}
async function command(text) {
  fireEvent.change(screen.getByLabelText('या लिखकर बताएं'), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: 'भेजें' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'भेजें' }).disabled).toBe(false));
}
async function add() { await command('Diesel 4500, puncture 350 aur khana 200.'); await screen.findByRole('heading', { name: 'सेव करने से पहले जाँचें' }); }

describe('Driver product UI with simulated HTTP', () => {
  it('does not reload financial reads for twenty sequential read-only voice-equivalent queries', async () => {
    await start(); const reads = () => fetchMock.mock.calls.filter(([url]) => /trips\/active|\/summary|\/expenses\?/.test(url)).length;
    const before = reads();
    for (let i = 0; i < 20; i++) await command('कितना पैसा बचा है');
    expect(fetchMock.mock.calls.filter(([url]) => url.endsWith('/turn'))).toHaveLength(20);
    expect(reads()).toBe(before); expect(server.batches).toHaveLength(0);
  });
  it('requires explicit initialization and preserves workspace across navigation', async () => {
    await start(); expect(fetchMock.mock.calls.filter(([url]) => url.endsWith('/auth/demo'))).toHaveLength(1);
    const auth = sessionStorage.getItem(AUTH_KEY);
    fireEvent.click(screen.getByRole('link', { name: 'ट्रिप' })); await screen.findByRole('heading', { name: 'आपकी ट्रिप' });
    fireEvent.click(screen.getByRole('link', { name: 'खर्च', exact: true })); await screen.findByRole('heading', { name: 'सफ़र का खर्च' });
    expect(sessionStorage.getItem(AUTH_KEY)).toBe(auth); expect(fetchMock.mock.calls.filter(([url]) => url.endsWith('/auth/demo'))).toHaveLength(1);
  });
  it('does not create a workspace just by opening a protected route', async () => {
    window.history.replaceState({}, '', '/driver'); render(<App />);
    expect(screen.getByRole('heading', { name: 'अपना डेमो शुरू करें' })).toBeTruthy(); expect(fetchMock).not.toHaveBeenCalled();
  });
  it('restores the existing durable draft after a page reload', async () => {
    await start(); await add(); const before = fetchMock.mock.calls.filter(([url]) => url.endsWith('/auth/demo')).length;
    cleanup(); window.history.replaceState({}, '', '/driver'); render(<App />);
    await screen.findByRole('heading', { name: 'सेव करने से पहले जाँचें' });
    expect(screen.getByText('₹5,050')).toBeTruthy(); expect(fetchMock.mock.calls.filter(([url]) => url.endsWith('/auth/demo'))).toHaveLength(before);
  });
  it('shows history loading until its actual request completes', async () => {
    await start(); let release; server.historyGate = new Promise(resolve => { release = resolve; });
    fireEvent.click(screen.getByRole('link', { name: 'खर्च', exact: true }));
    expect(screen.getByRole('status').textContent).toContain('हिसाब ला रहे हैं');
    await act(async () => release()); await screen.findByText('अभी कोई सेव किया हुआ खर्च नहीं है।');
  });
  it('reports an expired demo without silently creating a replacement workspace', async () => {
    await start(); server.expired = true; fireEvent.click(screen.getByRole('button', { name: 'ताज़ा करें' }));
    await screen.findByText('डेमो सत्र खत्म हो गया है। होम पर जाकर नया डेमो स्पष्ट रूप से शुरू करें।');
    expect(fetchMock.mock.calls.filter(([url]) => url.endsWith('/auth/demo'))).toHaveLength(1);
  });
  it('shows requesting permission separately from actual listening', async () => {
    let recognition;
    window.SpeechRecognition = class { constructor() { recognition = this; } start() {} abort() {} };
    await start(); fireEvent.click(screen.getByRole('button', { name: 'खर्च बोलें' }));
    expect(screen.getByText('माइक्रोफोन की अनुमति का इंतज़ार…')).toBeTruthy(); expect(document.querySelector('.voice-orb.listening')).toBeNull();
    act(() => recognition.onstart()); expect(screen.getByText('सुन रहा हूँ… अब बोलें')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'सुनना रोकें' }));
  });
  it('renders real response values and accessible primary controls', async () => {
    server.advance = 2000000; await start();
    expect(screen.getAllByText('₹20,000').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'खर्च बोलें' }).getAttribute('aria-pressed')).toBe('false');
    expect(screen.queryByText(/Revision|structuredIntent|requestId/)).toBeNull();
  });
  it('previews every pending item and confirms through the voice endpoint', async () => {
    await start(); await add(); await command('Nahi diesel 4200 tha');
    const card = screen.getByRole('heading', { name: 'सेव करने से पहले जाँचें' }).closest('section');
    expect(within(card).getByText('₹4,750')).toBeTruthy(); expect(within(card).getAllByRole('listitem')).toHaveLength(3);
    fireEvent.click(within(card).getByRole('button', { name: 'हाँ, सेव करें' }));
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'सेव करने से पहले जाँचें' })).toBeNull());
    await screen.findByText('₹10,250');
    expect(fetchMock.mock.calls.some(([url, options]) => url.endsWith('/turn') && JSON.parse(options.body).transcript === 'हां सेव कर दो')).toBe(true);
  });
  it('preserves the preview after a failed financial save', async () => {
    await start(); await add(); server.mode = 'failed'; fireEvent.click(screen.getByRole('button', { name: 'हाँ, सेव करें' }));
    await screen.findByText('सेव नहीं हुआ। खर्च लंबित है।'); expect(screen.getByRole('heading', { name: 'सेव करने से पहले जाँचें' })).toBeTruthy(); expect(server.batches).toHaveLength(0);
  });
  it('loads a stale authoritative draft and waits for a fresh confirmation', async () => {
    await start(); await add(); server.mode = 'stale'; fireEvent.click(screen.getByRole('button', { name: 'हाँ, सेव करें' }));
    await screen.findAllByText('खर्च बदल गया है। नई सूची देखकर फिर पुष्टि करें।');
    expect(server.batches).toHaveLength(0); expect(screen.getByText('₹4,750')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'हाँ, सेव करें' }).disabled).toBe(false);
  });
  it('verifies an uncertain save instead of asking for another expense', async () => {
    await start(); await add(); server.mode = 'uncertain'; fireEvent.click(screen.getByRole('button', { name: 'हाँ, सेव करें' }));
    await screen.findByText('सेव होने की स्थिति जाँच रहे हैं। यही खर्च दोबारा न जोड़ें।');
    expect(screen.getByRole('button', { name: 'हाँ, सेव करें' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'सेव की स्थिति जाँचें' }));
    await screen.findByText('खर्च सेव हो गए।'); expect(screen.queryByRole('heading', { name: 'सेव करने से पहले जाँचें' })).toBeNull();
  });
  it('guards rapid repeated confirmation taps', async () => {
    await start(); await add(); let release; server.confirmGate = new Promise(resolve => { release = resolve; });
    const confirm = screen.getByRole('button', { name: 'हाँ, सेव करें' }); fireEvent.click(confirm); fireEvent.click(confirm);
    await waitFor(() => expect(confirm.disabled).toBe(true));
    expect(fetchMock.mock.calls.filter(([url, options]) => url.endsWith('/turn') && /^हां/.test(JSON.parse(options.body).transcript))).toHaveLength(1);
    await act(async () => release());
  });
  it('cancels pending expenses through the same authorized endpoint', async () => {
    await start(); await add(); fireEvent.click(screen.getByRole('button', { name: 'रद्द करें' }));
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'सेव करने से पहले जाँचें' })).toBeNull()); expect(server.batches).toHaveLength(0);
  });
  it('sends quick queries without changing the pending draft', async () => {
    await start(); await add(); const before = structuredClone(server.pending);
    fireEvent.click(screen.getByRole('button', { name: 'कितना बाकी है?' })); await screen.findByText('आपके पास अभी 10,250 रुपये बचे हैं।'); expect(server.pending).toEqual(before); expect(server.batches).toHaveLength(0);
  });
  it('shows empty history, category/date controls and bounded pagination', async () => {
    await start(); fireEvent.click(screen.getByRole('link', { name: 'खर्च', exact: true }));
    await screen.findByText('अभी कोई सेव किया हुआ खर्च नहीं है।'); expect(screen.getByLabelText('श्रेणी')).toBeTruthy(); expect(screen.getByRole('button', { name: 'अगला' }).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('श्रेणी'), { target: { value: 'fuel' } }); fireEvent.click(screen.getByRole('button', { name: 'फ़िल्टर लगाएँ' }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => url.includes('category=fuel'))).toBe(true));
  });
  it('switches to the linked owner without creating another workspace', async () => {
    await start(); fireEvent.click(screen.getByRole('button', { name: 'मालिक का दृश्य' }));
    await screen.findByRole('heading', { name: 'Fleet overview' });
    const calls = fetchMock.mock.calls.filter(([url]) => url.endsWith('/auth/demo'));
    expect(calls).toHaveLength(2); expect(calls[1][1].headers.Authorization).toBe('Bearer driver-token'); expect(JSON.parse(sessionStorage.getItem(AUTH_KEY)).workspaceId).toBe('workspace-test');
  });
  it('keeps text entry available when microphone input is unsupported', async () => {
    delete window.SpeechRecognition; delete window.webkitSpeechRecognition; await start();
    expect(screen.getByRole('button', { name: 'खर्च बोलें' }).disabled).toBe(true); expect(screen.getByLabelText('या लिखकर बताएं').disabled).toBe(false);
    await screen.findByText('इस ब्राउज़र में माइक उपलब्ध नहीं है। लिखकर बताएं।');
  });
  it('shows confirmation and saved status for typed expenses without microphone support', async () => {
    delete window.SpeechRecognition; delete window.webkitSpeechRecognition; await start(); await add();
    expect(screen.getByText('सूची जाँचें, फिर सेव करने को कहें')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'हाँ, सेव करें' }));
    await screen.findByText('खर्च सेव हो गए');
    expect(screen.queryByRole('heading', { name: 'सेव करने से पहले जाँचें' })).toBeNull();
  });
  it('persists voice and UI preferences without storing auth tokens in localStorage', async () => {
    await start(); fireEvent.click(screen.getAllByRole('link', { name: 'सेटिंग्स' })[0]); await screen.findByRole('heading', { name: 'आपकी पसंद' });
    fireEvent.change(screen.getByLabelText('हिन्दी आवाज़'), { target: { value: 'Test Hindi voice' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'जवाब अपने-आप बोलें' }));
    const preferences = JSON.parse(localStorage.getItem('chalaksaathi-ui-preferences')); expect(preferences.voiceName).toBe('Test Hindi voice'); expect(preferences.autoSpeak).toBe(false); expect(JSON.stringify(localStorage)).not.toContain('driver-token');
  });
  it('shows a rate-limit recovery message rather than a disconnected-network claim', async () => {
    await start();
    fetchMock.mockResolvedValueOnce({ status: 429, headers: new Headers({ 'Retry-After': '1' }), json: async () => ({ error: { code: 'RATE_LIMITED' } }) });
    fireEvent.click(screen.getByRole('button', { name: 'ताज़ा करें' }));
    await screen.findByText(/अभी थोड़ी ज़्यादा रिक्वेस्ट/);
    expect(screen.queryByText('हिसाब नहीं खुला। कनेक्शन जाँचें और फिर कोशिश करें।')).toBeNull();
    expect(screen.getAllByText('₹15,000').length).toBeGreaterThan(0); expect(server.batches).toHaveLength(0);
  });

});
