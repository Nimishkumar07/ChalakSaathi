import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchJSON } from '../src/services/network.js';

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
describe('Bounded requests (simulated network)', () => {
  it('honors Retry-After locally and does not blindly retry a request', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValueOnce({ status: 429, headers: new Headers({ 'Retry-After': '2' }), json: async () => ({ error: { code: 'RATE_LIMITED' } }) }).mockResolvedValue({ status: 200, json: async () => ({ success: true }) });
    vi.stubGlobal('fetch', fetchMock); const options = { headers: { Authorization: 'Bearer unique-network-rate-fixture' } };
    await expect(fetchJSON('/api/v1/trips/test/summary', options)).rejects.toMatchObject({ status: 429, retryAfterSeconds: 2 });
    await expect(fetchJSON('/api/v1/trips/test/summary', options)).rejects.toMatchObject({ status: 429 }); expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2001); await expect(fetchJSON('/api/v1/trips/test/summary', options)).resolves.toMatchObject({ data: { success: true } });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it('times out a request even when fetch ignores abort', async () => {
    vi.useFakeTimers(); const fetchMock = vi.fn(() => new Promise(() => {})); vi.stubGlobal('fetch', fetchMock);
    const request = fetchJSON('/synthetic', {}, 10); const failure = expect(request).rejects.toMatchObject({ code: 'REQUEST_TIMEOUT' });
    await vi.advanceTimersByTimeAsync(11); await failure;
    expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true); expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('bounds a stalled JSON response body as well as response headers', async () => {
    vi.useFakeTimers(); vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: () => new Promise(() => {}) }));
    const failure = expect(fetchJSON('/synthetic', {}, 10)).rejects.toMatchObject({ code: 'REQUEST_TIMEOUT' });
    await vi.advanceTimersByTimeAsync(11); await failure;
  });
  it('keeps explicit owner-resource cancellation working', async () => {
    const controller = new AbortController();
    vi.stubGlobal('fetch', vi.fn((_url, { signal }) => new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(new DOMException('Cancelled', 'AbortError'))))));
    const request = fetchJSON('/synthetic', { signal: controller.signal }); controller.abort();
    await expect(request).rejects.toMatchObject({ name: 'AbortError' });
  });
  it('reports non-JSON server errors without echoing their contents', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 502, json: async () => { throw new Error('private proxy detail'); } }));
    await expect(fetchJSON('/synthetic')).rejects.toMatchObject({ status: 502 });
  });
});
