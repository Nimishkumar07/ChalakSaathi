import { useCallback, useEffect, useRef, useState } from 'react';

export const OWNER_POLL_MS = 30000;
export function useOwnerResource(load, { live = false, version = 0 } = {}) {
  const [state, setState] = useState({ data: null, loading: true, error: null, updatedAt: null });
  const [offline, setOffline] = useState(() => navigator.onLine === false);
  const runRef = useRef(null);
  const refresh = useCallback(() => runRef.current?.(), []);
  useEffect(() => {
    let alive = true, running = false, queued = false, unauthorized = false;
    let controller, retryAt = 0;
    setState({ data: null, loading: true, error: null, updatedAt: null });
    async function run() {
      if (!alive || unauthorized || Date.now() < retryAt) return;
      if (navigator.onLine === false) { setOffline(true); setState(s => ({ ...s, loading: false })); return; }
      if (running) { queued = true; return; }
      running = true; controller = new AbortController();
      setState(s => ({ ...s, loading: true }));
      try {
        const data = await load(controller.signal);
        if (alive) setState({ data, loading: false, error: null, updatedAt: new Date() });
      } catch (error) {
        if (alive && error.name !== 'AbortError') {
          unauthorized = error.status === 401 || error.status === 403;
          if (error.status === 429) { retryAt = error.retryAt || Date.now() + 30000; queued = false; }
          setState(s => ({ ...s, loading: false, error }));
        }
      } finally {
        running = false;
        if (queued && alive) { queued = false; run(); }
      }
    }
    runRef.current = run;
    const reconnect = () => { setOffline(navigator.onLine === false); run(); };
    const foreground = () => { if (document.visibilityState !== 'hidden') run(); };
    window.addEventListener('online', reconnect); window.addEventListener('offline', reconnect);
    window.addEventListener('focus', foreground); document.addEventListener('visibilitychange', foreground);
    run();
    return () => {
      alive = false; controller?.abort(); runRef.current = null;
      window.removeEventListener('online', reconnect); window.removeEventListener('offline', reconnect);
      window.removeEventListener('focus', foreground); document.removeEventListener('visibilitychange', foreground);
    };
  }, [load]);
  useEffect(() => { if (version) refresh(); }, [version, refresh]);
  useEffect(() => {
    if (live) return;
    const timer = setInterval(() => { if (document.visibilityState !== 'hidden') refresh(); }, OWNER_POLL_MS);
    return () => clearInterval(timer);
  }, [live, refresh]);
  return { ...state, offline, refresh };
}
