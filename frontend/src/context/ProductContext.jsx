import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { demoApi, readDemoAuth, saveDemoAuth, voiceStorageKey } from '../services/demoApi.js';
import { useVoiceSession } from '../hooks/useVoiceSession.js';
import { strings } from '../utils/productStrings.js';

const DemoContext = createContext(null);
const PreferencesContext = createContext(null);
const DriverContext = createContext(null);
const PREF_KEY = 'chalaksaathi-ui-preferences';
function readPreferences() {
  try {
    const p = JSON.parse(localStorage.getItem(PREF_KEY)) || {};
    return { uiLanguage: p.uiLanguage === 'en' ? 'en' : 'hi', recognitionLanguage: p.recognitionLanguage === 'en-IN' ? 'en-IN' : 'hi-IN', autoSpeak: p.autoSpeak !== false, voiceName: typeof p.voiceName === 'string' ? p.voiceName.slice(0, 200) : '' };
  } catch { return { uiLanguage: 'hi', recognitionLanguage: 'hi-IN', autoSpeak: true, voiceName: '' }; }
}
export function ProductProviders({ children }) {
  const [auth, setAuth] = useState(readDemoAuth);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [preferences, setPreferences] = useState(readPreferences);
  const entering = useRef(false);
  useEffect(() => {
    const sync = () => setAuth(readDemoAuth());
    window.addEventListener('chalaksaathi:auth', sync);
    return () => window.removeEventListener('chalaksaathi:auth', sync);
  }, []);
  useEffect(() => {
    try { localStorage.setItem(PREF_KEY, JSON.stringify(preferences)); } catch { /* Preferences still apply in memory when local storage is unavailable. */ }
    document.documentElement.lang = preferences.uiLanguage === 'hi' ? 'hi' : 'en';
  }, [preferences]);
  const enter = useCallback(async (role, { fresh = false } = {}) => {
    if (entering.current) return null;
    if (!fresh && !auth) throw new Error('Start a new demo explicitly.');
    entering.current = true; setBusy(true); setError(null);
    try {
      const next = await demoApi(fresh ? null : auth, '/auth/demo', { method: 'POST', body: JSON.stringify({ role }) });
      saveDemoAuth(next); setAuth(next); return next;
    } catch (err) { setError(err); return null; }
    finally { entering.current = false; setBusy(false); }
  }, [auth]);
  const demo = useMemo(() => ({ auth, busy, error, enter }), [auth, busy, error, enter]);
  const prefs = useMemo(() => ({ preferences, setPreferences, t: key => strings[preferences.uiLanguage][key] || strings.hi[key] || key }), [preferences]);
  return <DemoContext.Provider value={demo}><PreferencesContext.Provider value={prefs}>{children}</PreferencesContext.Provider></DemoContext.Provider>;
}
export const useDemo = () => useContext(DemoContext);
export const usePreferences = () => useContext(PreferencesContext);
export const useDriver = () => useContext(DriverContext);

export function DriverProvider({ children }) {
  const { auth } = useDemo();
  const { preferences } = usePreferences();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const refreshRef = useRef(null);
  const lastBatch = useRef(null);
  const voice = useVoiceSession({ apiBase: '/api/v1/voice', token: auth.token, language: preferences.recognitionLanguage, responseLanguage: 'hi-IN', autoSpeak: preferences.autoSpeak });
  const { restoreSession } = voice;
  const storageKey = voiceStorageKey(auth.workspaceId);
  const refresh = useCallback(() => refreshRef.current?.(), []);
  useEffect(() => {
    let alive = true, running = false, queued = false;
    let controller;
    setData(null);
    async function run() {
      if (!alive) return;
      if (running) { queued = true; return; }
      running = true; controller = new AbortController();
      setLoading(true); setError(null);
      try {
        const options = { signal: controller.signal };
        const active = await demoApi(auth, '/trips/active', options);
        const [summary, history] = await Promise.all([
          demoApi(auth, `/trips/${active.trip._id}/summary`, options),
          demoApi(auth, `/trips/${active.trip._id}/expenses?limit=5`, options),
        ]);
        if (alive) setData({ trip: active.trip, vehicle: active.vehicle, summary, history });
      } catch (err) { if (alive && err.name !== 'AbortError') { setError(err); if (err.status === 429) queued = false; } }
      finally {
        running = false;
        if (alive) { setLoading(false); if (queued) { queued = false; run(); } }
      }
    }
    refreshRef.current = run; run();
    return () => { alive = false; controller?.abort(); refreshRef.current = null; };
  }, [auth]);
  useEffect(() => { const id = sessionStorage.getItem(storageKey); if (id) restoreSession(id); }, [storageKey, restoreSession]);
  useEffect(() => { if (voice.sessionId) sessionStorage.setItem(storageKey, voice.sessionId); }, [voice.sessionId, storageKey]);
  useEffect(() => { if (voice.sessionExpired) sessionStorage.removeItem(storageKey); }, [voice.sessionExpired, storageKey]);
  useEffect(() => { voice.tts.setPreferredVoiceName(preferences.voiceName); }, [preferences.voiceName, voice.tts.setPreferredVoiceName]);
  useEffect(() => {
    const batch = voice.turnResult?.savedBatchId;
    if (batch && batch !== lastBatch.current) { lastBatch.current = batch; refresh(); }
  }, [voice.turnResult?.savedBatchId, refresh]);
  return <DriverContext.Provider value={{ data, loading, error, refresh, voice, auth }}>{children}</DriverContext.Provider>;
}
