import { useCallback, useEffect, useRef, useState } from 'react';
import { useSpeechSynthesis } from './useSpeechSynthesis.js';
import { speechRequest } from '../services/speechAudio.js';

// Browser adapter is preserved, including its voice preferences and fallback.
export function useAssistantSpeech({ token, provider = 'browser' } = {}) {
  const browser = useSpeechSynthesis();
  const [isLoading, setLoading] = useState(false), [speaking, setSpeaking] = useState(false), [warning, setWarning] = useState(null);
  const generation = useRef(0), active = useRef(null), cache = useRef(null), context = useRef(null), contextText = useRef(null), browserRef = useRef(browser);
  browserRef.current = browser;
  const dispose = useCallback(() => {
    const a = active.current; active.current = null; if (!a) return;
    a.controller?.abort();
    if (a.audio) { a.audio.onended = a.audio.onerror = a.audio.onplaying = null; a.audio.pause(); a.audio.removeAttribute('src'); a.audio.load?.(); }
    if (a.url) URL.revokeObjectURL(a.url);
  }, []);
  const stop = useCallback(() => { generation.current++; dispose(); browserRef.current.stop(); setLoading(false); setSpeaking(false); }, [dispose]);
  const setResponseContext = useCallback((value, text = null) => {
    if (JSON.stringify(context.current) !== JSON.stringify(value)) cache.current = null;
    context.current = value;
    contextText.current = text;
  }, []);
  useEffect(() => () => { generation.current++; dispose(); browserRef.current.stop(); cache.current = null; context.current = null; contextText.current = null; }, [token, provider, dispose]);
  const speak = useCallback((text, language = 'hi-IN', onComplete, responseContext) => {
    const ref = responseContext || context.current;
    if (active.current?.key === JSON.stringify(ref) && !active.current.audio) return { spoken: true, reason: null };
    stop(); setWarning(null);
    if (provider !== 'sarvam' || !ref?.sessionId || !ref?.requestId || !token || !responseContext && contextText.current !== null && text !== contextText.current) return browserRef.current.speak(text, language, onComplete);
    const id = generation.current, key = JSON.stringify(ref), controller = new AbortController();
    active.current = { controller, key }; setLoading(true);
    const finished = () => { if (id !== generation.current) return; dispose(); setLoading(false); setSpeaking(false); onComplete?.(); };
    let fellBack = false;
    const fallback = error => {
      if (id !== generation.current || fellBack) return;
      fellBack = true;
      dispose(); setLoading(false); setSpeaking(false);
      if (error?.status === 409 || error?.status === 404) { setWarning('Response changed. Review the current conversation before playback.'); onComplete?.(); return; }
      setWarning('Enhanced playback failed; using the browser voice when available.');
      browserRef.current.speak(text, language, onComplete);
    };
    void (async () => {
      try {
        const blob = cache.current?.key === key && cache.current.expiresAt > Date.now() ? cache.current.blob : await speechRequest('synthesize', token, ref, controller.signal, true);
        if (id !== generation.current) return;
        // Exactly one response blob in memory; never persisted/shared or cached
        // across responses/workspaces. Replay does not spend provider quota.
        cache.current = { key, blob, expiresAt: Date.now() + 60000 };
        const url = URL.createObjectURL(blob); active.current = { controller, url, key };
        const audio = new Audio(url); active.current.audio = audio;
        audio.onplaying = () => { if (id === generation.current) { setLoading(false); setSpeaking(true); } };
        audio.onended = finished; audio.onerror = fallback;
        await audio.play();
      } catch (error) {
        fallback(error);
      }
    })();
    return { spoken: true, reason: null };
  }, [provider, token, stop, dispose]);
  return { ...browser, supported: browser.supported || provider === 'sarvam' && typeof Audio !== 'undefined',
    isLoading, isSpeaking: speaking || browser.isSpeaking, ttsWarning: warning || browser.ttsWarning,
    ttsWarningHi: warning ? warning.startsWith('Response changed') ? 'जवाब बदल गया है। वर्तमान बातचीत जाँचकर फिर सुनें।' : 'उन्नत आवाज़ नहीं चल पाई। उपलब्ध हो तो ब्राउज़र की आवाज़ इस्तेमाल होगी। पूरा जवाब स्क्रीन पर है।' : null,
    speak, stop, setResponseContext };
}
