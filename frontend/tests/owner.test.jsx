// @vitest-environment jsdom
// Simulated HTTP/socket UI fixtures. Real sockets, persistence and isolation have separate integration gates.
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../src/App.jsx';
import { AUTH_KEY } from '../src/services/demoApi.js';
import { openOwnerWindow } from '../src/services/ownerWindow.js';

const sockets = vi.hoisted(() => []);
vi.mock('socket.io-client', () => ({ io: options => {
  const listeners = new Map(), managers = new Map();
  const socket = { options, on: (name, fn) => listeners.set(name, fn), trigger: (name, payload) => listeners.get(name)?.(payload), disconnect: vi.fn(), removeAllListeners: vi.fn(() => listeners.clear()), io: { on: (name, fn) => managers.set(name, fn), removeAllListeners: vi.fn(() => managers.clear()), trigger: (name, payload) => managers.get(name)?.(payload) } };
  sockets.push(socket); return socket;
} }));
let auth, overview, fetchMock, failure;
const trip = { _id: 'trip-a', origin: 'Delhi (demo)', destination: 'Jaipur (demo)', status: 'active', vehicleId: 'vehicle-a' };
const reply = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
function populate() {
  overview.totalPaise = 475000; overview.balancePaise = 1025000; overview.expenseCount = 3; overview.batchCount = 1;
  overview.categoryTotals = { fuel: 420000, maintenance: 35000, food: 20000 };
  overview.trips[0] = { ...overview.trips[0], ...overview, trips: undefined, recentBatches: undefined, settlement: { direction: 'driver_returns', amountPaise: 1025000 } };
  overview.recentBatches = [{ _id: 'batch-a', totalPaise: 475000, confirmedAt: '2026-11-28T10:00:00Z', items: [{ id: 'a', category: 'fuel', amountPaise: 420000 }, { id: 'b', category: 'maintenance', amountPaise: 35000 }, { id: 'c', category: 'food', amountPaise: 20000 }] }];
}
beforeEach(() => {
  sockets.length = 0; failure = null; sessionStorage.clear(); localStorage.clear();
  auth = { token: 'owner-fixture', workspaceId: 'workspace-a', user: { role: 'owner', id: 'owner-a' }, tripId: trip._id };
  sessionStorage.setItem(AUTH_KEY, JSON.stringify(auth)); window.history.replaceState({}, '', '/owner');
  overview = { success: true, activeTripCount: 1, totalTripCount: 1, advancePaise: 1500000, totalPaise: 0, balancePaise: 1500000, expenseCount: 0, batchCount: 0, categoryTotals: {}, recentBatches: [], trips: [{ trip, advancePaise: 1500000, totalPaise: 0, balancePaise: 1500000, expenseCount: 0, categoryTotals: {}, vehicle: { registrationNumber: 'DEMO-TRUCK-01' }, driver: { name: 'Demo driver' }, settlement: { direction: 'driver_returns', amountPaise: 1500000 } }] };
  fetchMock = vi.fn(async (url, options = {}) => {
    if (failure) return reply({ success: false, error: { code: 'TEST', message: 'Fixture failure' } }, failure);
    if (url.endsWith('/auth/demo')) { const role = JSON.parse(options.body).role; return reply({ success: true, ...auth, workspaceId: options.headers?.Authorization ? auth.workspaceId : 'workspace-new', token: role+'-new', user: { role, id: role+'-a' } }, 201); }
    if (url.endsWith('/owner/dashboard')) return reply(structuredClone(overview));
    if (url.includes('/trips/missing')) return reply({ success: false, error: { message: 'Not found' } }, 404);
    if (url.endsWith('/trips/active')) return reply({ success: true, trip, vehicle: { registrationNumber: 'DEMO-TRUCK-01' } });
    if (url.endsWith('/trips/trip-a')) return reply({ success: true, trip, vehicle: { registrationNumber: 'DEMO-TRUCK-01' } });
    if (url.includes('/summary')) return reply({ success: true, ...overview.trips[0], ...(url.includes('category=fuel') ? { totalPaise: 420000 } : {}) });
    if (url.includes('/expenses')) return reply({ success: true, batches: structuredClone(overview.recentBatches), page: 1, limit: 10, batchCount: overview.batchCount });
    throw Error('Unexpected fixture endpoint '+url);
  });
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const ready = async () => { render(<App />); await screen.findByText('Actual authorized trips'); };
const dashboardReads = () => fetchMock.mock.calls.filter(([url]) => url.endsWith('/owner/dashboard')).length;
async function notify(name, payload) { await act(async () => sockets.at(-1).trigger(name, payload)); }

describe('Owner UI with simulated HTTP and Socket.IO', () => {
  it('renders authoritative fresh KPIs and an honest empty ledger', async () => {
    await ready(); expect(screen.getAllByText('₹15,000').length).toBeGreaterThanOrEqual(2); expect(screen.getAllByText('₹0').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/No confirmed expenses yet/).length).toBeGreaterThan(0); expect(dashboardReads()).toBe(1);
  });
  it('renders actual categories, percentages and a single saved batch', async () => {
    populate(); await ready(); expect(screen.getByText('88.4%')).toBeTruthy(); expect(screen.getByText('7.4%')).toBeTruthy();
    expect(screen.getByText('4.2%')).toBeTruthy(); expect(screen.getAllByText('₹10,250').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Fuel').length).toBeGreaterThan(0);
  });
  it('shows server settlement direction for overspend', async () => {
    overview.totalPaise = 1600000; overview.balancePaise = -100000; Object.assign(overview.trips[0], { totalPaise: 1600000, balancePaise: -100000, settlement: { direction: 'owner_reimburses', amountPaise: 100000 } });
    window.history.replaceState({}, '', '/owner/trips/trip-a'); render(<App />);
    await screen.findByText('Owner reimburses driver'); expect(screen.getByText('Settlement estimate')).toBeTruthy(); expect(screen.getByText('Overspend above advance')).toBeTruthy();
  });
  it('links the real trip register to the authorized detail and return settlement', async () => {
    populate(); await ready(); fireEvent.click(screen.getByRole('link', { name: 'Trips', exact: true }));
    await screen.findByRole('heading', { name: 'Trips' }); fireEvent.click(screen.getByRole('link', { name: /View ledger/ }));
    await screen.findByText('Driver returns to owner'); expect(screen.getByText('Demo driver')).toBeTruthy();
    expect(screen.getByText('Read-only estimate', { exact: false })).toBeTruthy();
  });
  it('uses server-filtered totals, dates and bounded ledger pagination', async () => {
    populate(); window.history.replaceState({}, '', '/owner/expenses'); render(<App />);
    await screen.findByText('Filtered confirmed total'); fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'fuel' } });
    fireEvent.change(screen.getByLabelText('From date'), { target: { value: '2026-11-28' } }); fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => url.includes('category=fuel') && url.includes('from=2026-11-28'))).toBe(true));
    expect(screen.getByRole('button', { name: 'Next' }).disabled).toBe(true);
  });
  it('reports inaccessible trips without exposing another workspace', async () => {
    window.history.replaceState({}, '', '/owner/trips/missing'); render(<App />); await screen.findByText('Trip not found');
    expect(screen.queryByText('Settlement estimate')).toBeNull();
  });
  it('does not silently seed a replacement for expired auth', async () => {
    failure = 401; render(<App />); await screen.findByText('Demo session expired');
    expect(fetchMock.mock.calls.some(([url]) => url.endsWith('/auth/demo'))).toBe(false);
  });
  it('switches to the linked driver and tears down the owner socket', async () => {
    await ready(); const socket = sockets[0]; fireEvent.click(screen.getByRole('button', { name: 'Switch to driver' }));
    await screen.findByRole('button', { name: 'खर्च बोलें' });
    expect(JSON.parse(sessionStorage.getItem(AUTH_KEY)).workspaceId).toBe('workspace-a');
    await waitFor(() => { expect(socket.disconnect).toHaveBeenCalled(); expect(socket.removeAllListeners).toHaveBeenCalled(); });
    const roleCall = fetchMock.mock.calls.find(([url]) => url.endsWith('/auth/demo')); expect(roleCall[1].headers.Authorization).toBe('Bearer owner-fixture');
  });
  it('reports Live only on connection and refreshes on authenticated connect', async () => {
    await ready(); expect(screen.queryByText('Live updates')).toBeNull(); const before = dashboardReads();
    await notify('connect'); await screen.findByText('Live updates'); await waitFor(() => expect(dashboardReads()).toBeGreaterThan(before));
    await notify('disconnect'); expect(screen.queryByText('Live updates')).toBeNull();
  });
  it('refetches financial events and coalesces duplicates without appending rows', async () => {
    await ready(); populate(); await notify('expense:created', { batchId: 'batch-a' }); await notify('expense:created', { batchId: 'batch-a' });
    await screen.findByText('88.4%'); expect(screen.getAllByText('3 confirmed expense items')).toHaveLength(1);
    expect(dashboardReads()).toBe(2);
  });
  it('catches up on reconnect and refreshes manually from authoritative REST', async () => {
    await ready(); await notify('disconnect'); populate(); await notify('connect'); await screen.findByText('88.4%');
    const before = dashboardReads(); fireEvent.click(screen.getByRole('button', { name: 'Refresh', exact: true })); await waitFor(() => expect(dashboardReads()).toBeGreaterThan(before));
  });
  it('polls only as a bounded disconnected fallback and cleans listeners', async () => {
    vi.useFakeTimers(); render(<App />); await act(async () => { await vi.advanceTimersByTimeAsync(1); }); const before = dashboardReads();
    await act(async () => { await vi.advanceTimersByTimeAsync(30000); }); expect(dashboardReads()).toBe(before + 1);
    await notify('connect'); await act(async () => { await vi.advanceTimersByTimeAsync(200); }); const liveReads = dashboardReads();
    await act(async () => { await vi.advanceTimersByTimeAsync(30000); }); expect(dashboardReads()).toBe(liveReads);
    const socket = sockets[0]; cleanup(); expect(socket.io.removeAllListeners).toHaveBeenCalled(); expect(socket.disconnect).toHaveBeenCalled();
  });
  it('initializes a same-origin owner tab without replacing driver auth or URL credentials', async () => {
    const original = sessionStorage.getItem(AUTH_KEY); const childStorage = { setItem: vi.fn() };
    const child = { closed: false, location: { href: 'about:blank', replace: vi.fn() }, sessionStorage: childStorage, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(child); await openOwnerWindow(auth);
    expect(childStorage.setItem.mock.calls[0][0]).toBe(AUTH_KEY); expect(child.opener).toBeNull();
    expect(child.location.replace).toHaveBeenCalledWith('http://localhost:3000/owner'); expect(sessionStorage.getItem(AUTH_KEY)).toBe(original);
  });
  it('shows authentication failure truthfully and keeps financial data read-only', async () => {
    await ready(); await notify('connect_error', { data: { code: 'UNAUTHORIZED' } }); await screen.findByText('Session expired');
    expect(sockets[0].disconnect).toHaveBeenCalled(); expect(screen.queryByRole('button', { name: /Pay|Settle now|Delete expense/i })).toBeNull();
  });
  it('creates a separate workspace only after explicit confirmation and cleans old sockets', async () => {
    await ready(); const old = sockets[0];
    fireEvent.click(screen.getByRole('button', { name: 'New demo workspace' }));
    expect(fetchMock.mock.calls.some(([url]) => url.endsWith('/auth/demo'))).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Create new demo' }));
    await waitFor(() => expect(JSON.parse(sessionStorage.getItem(AUTH_KEY)).workspaceId).toBe('workspace-new'));
    expect(old.disconnect).toHaveBeenCalled(); expect(old.removeAllListeners).toHaveBeenCalled();
    const call = fetchMock.mock.calls.find(([url]) => url.endsWith('/auth/demo')); expect(call[1].headers.Authorization).toBeUndefined();
  });
  it('reports blocked owner-tab opening without creating another role session', async () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    await expect(openOwnerWindow(auth)).rejects.toThrow('Allow this site'); expect(fetchMock).not.toHaveBeenCalled();
  });
});
