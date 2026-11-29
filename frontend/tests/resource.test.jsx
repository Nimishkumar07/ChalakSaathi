// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { useOwnerResource } from '../src/hooks/useOwnerResource.js';
afterEach(() => { cleanup(); vi.useRealTimers(); });
describe('Owner invalidation and rate recovery (simulated HTTP)', () => {
  it('coalesces twenty invalidations during a read into one catch-up read', async () => {
    let release; const gate = new Promise(resolve => { release = resolve; });
    const load = vi.fn().mockReturnValueOnce(gate).mockResolvedValue({ totalPaise: 475000 });
    const { result, rerender } = renderHook(({ version }) => useOwnerResource(load, { live: true, version }), { initialProps: { version: 0 } });
    for (let version = 1; version <= 20; version++) rerender({ version });
    expect(load).toHaveBeenCalledTimes(1);
    await act(async () => release({ totalPaise: 0 }));
    await waitFor(() => expect(result.current.data.totalPaise).toBe(475000)); expect(load).toHaveBeenCalledTimes(2);
  });
  it('suppresses manual and polling refresh until Retry-After has elapsed', async () => {
    vi.useFakeTimers();
    const load = vi.fn().mockRejectedValueOnce({ status: 429, retryAt: Date.now() + 60000 }).mockResolvedValue({ totalPaise: 475000 });
    const { result } = renderHook(() => useOwnerResource(load));
    await act(async () => {});
    act(() => { result.current.refresh(); result.current.refresh(); });
    await act(async () => { await vi.advanceTimersByTimeAsync(30000); }); expect(load).toHaveBeenCalledTimes(1);
    await act(async () => { await vi.advanceTimersByTimeAsync(30000); }); expect(load).toHaveBeenCalledTimes(2);
    expect(result.current.data.totalPaise).toBe(475000);
  });
});
