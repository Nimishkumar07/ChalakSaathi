import { useState, useRef, useCallback, useEffect } from 'react';
import { useSpeechRecognition } from './useSpeechRecognition.js';
import { useSpeechSynthesis } from './useSpeechSynthesis.js';

/**
 * Orchestrates STT, TTS, and backend voice-engine session turns.
 * Ensures STT stops before TTS speaks (preventing feedback loops)
 * and prevents duplicate submission of the same final transcript.
 */
export function useVoiceSession({
  apiBase = '/api/v1/diagnostics/voice-engine',
  language = 'hi-IN',
  autoSpeak = true,
  token = null,
} = {}) {
  const [sessionId, setSessionId] = useState(null);
  const [revision, setRevision] = useState(0);
  const [uiState, setUiState] = useState('idle'); // idle | listening | processing | speaking | error
  const [turnResult, setTurnResult] = useState(null);
  const [recognizedTranscript, setRecognizedTranscript] = useState('');
  const [apiError, setApiError] = useState(null);

  const sessionIdRef = useRef(null);
  const revisionRef = useRef(0);
  const inFlightRef = useRef(false);
  const retryTurnRef = useRef(null);
  const mountedRef = useRef(true);
  useEffect(() => { mountedRef.current = true; return () => { mountedRef.current = false; }; }, []);

  const tts = useSpeechSynthesis();

  const ensureSession = useCallback(async () => {
    if (sessionIdRef.current) return sessionIdRef.current;

    const res = await fetch(`${apiBase}/sessions`, { method: 'POST', ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}) });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data?.error?.message || 'Failed to create voice session');
    }
    if (!mountedRef.current) return data.session.id;
    sessionIdRef.current = data.session.id;
    revisionRef.current = data.session.revision;
    setSessionId(data.session.id);
    setRevision(data.session.revision);
    return data.session.id;
  }, [apiBase, token]);

  const submitTranscript = useCallback(async (transcriptText) => {
    const trimmed = transcriptText?.trim();
    if (!trimmed || inFlightRef.current) return null;

    sttRef.current?.stopListening();
    tts.stop();
    inFlightRef.current = true;
    setApiError(null);
    setRecognizedTranscript(trimmed);
    setUiState('processing');

    try {
      const sid = await ensureSession();
      if (!mountedRef.current) return null;
      const previous = retryTurnRef.current;
      const requestId = previous?.transcript === trimmed && previous?.revision === revisionRef.current && previous?.language === language
        ? previous.requestId : crypto.randomUUID();
      retryTurnRef.current = { transcript: trimmed, revision: revisionRef.current, language, requestId };

      const res = await fetch(`${apiBase}/sessions/${sid}/turn`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({
          transcript: trimmed,
          language,
          requestId,
          revision: revisionRef.current,
        }),
      });

      const data = await res.json();
      if (!mountedRef.current) return null;
      if (res.status < 500 && data?.error?.code !== 'COMMIT_IN_PROGRESS') retryTurnRef.current = null;
      if (!res.ok || !data.success) {
        const msg = data?.error?.message || 'Voice engine request failed';
        if (data?.error?.currentRevision !== undefined && data?.error?.code !== 'COMMIT_IN_PROGRESS') {
          // Load the changed draft before adopting its revision; never let retry
          // confirm a correction the user has not seen in the pending preview.
          const current = await fetch(`${apiBase}/sessions/${sid}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
          const latest = await current.json();
          if (current.ok && latest.success) {
            revisionRef.current = latest.session.revision;
            setRevision(latest.session.revision);
            setTurnResult({ ...latest.session, sessionId: sid, requiresConfirmation: latest.session.state === 'awaiting_confirmation', responseText: 'खर्च बदल गया है। नई सूची देखकर फिर पुष्टि करें।' });
          }
        }
        if (res.status === 404 || data?.error?.code === 'SESSION_EXPIRED') {
          sessionIdRef.current = null;
          setSessionId(null);
          revisionRef.current = 0;
          setRevision(0);
          setTurnResult(null);
        }
        setApiError(msg);
        setUiState('error');
        return null;
      }

      revisionRef.current = data.revision;
      setRevision(data.revision);
      setTurnResult(data);

      if (autoSpeak && data.responseText) {
        // Stop mic before speaking to prevent feedback loops
        sttRef.current?.stopListening();
        setUiState('speaking');
        const speakRes = tts.speak(data.responseText, language, () => {
          setUiState('idle');
        });
        if (!speakRes.spoken) {
          setUiState('idle');
        }
      } else {
        setUiState('idle');
      }

      return data;
    } catch (err) {
      setApiError(err.message);
      setUiState('error');
      return null;
    } finally {
      inFlightRef.current = false;
    }
  }, [apiBase, language, autoSpeak, ensureSession, tts, token]);

  const stt = useSpeechRecognition({
    language,
    onFinalTranscript: (transcript) => {
      submitTranscript(transcript);
    },
  });

  const sttRef = useRef(stt);
  useEffect(() => {
    sttRef.current = stt;
  }, [stt]);

  // Keep UI state synced with STT listening/error states when not processing/speaking
  useEffect(() => {
    if (stt.isListening) {
      setUiState('listening');
    } else if (stt.error && uiState === 'listening') {
      setUiState('error');
    } else if (!stt.isListening && uiState === 'listening') {
      setUiState('idle');
    }
  }, [stt.isListening, stt.error, uiState]);

  const startMic = useCallback(() => {
    if (inFlightRef.current) return;
    setUiState('idle');
    tts.stop();
    setApiError(null);
    stt.startListening();
  }, [tts, stt]);

  const stopMic = useCallback(() => {
    stt.stopListening();
    if (uiState === 'listening') setUiState('idle');
  }, [stt, uiState]);

  const resetSession = useCallback(async () => {
    if (inFlightRef.current) return;
    stt.stopListening();
    tts.stop();
    stt.resetTranscript();

    if (sessionIdRef.current) {
      try {
        const res = await fetch(`${apiBase}/sessions/${sessionIdRef.current}`, { method: 'DELETE', ...(token ? { headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ revision: revisionRef.current, requestId: crypto.randomUUID() }) } : {}) });
        if (!res.ok) throw new Error('Session was not reset. Refresh its state and retry.');
      } catch (err) {
        setApiError(err.message);
        return false;
      }
    }

    sessionIdRef.current = null;
    retryTurnRef.current = null;
    revisionRef.current = 0;
    setSessionId(null);
    setRevision(0);
    setTurnResult(null);
    setRecognizedTranscript('');
    setApiError(null);
    setUiState('idle');
    return true;
  }, [apiBase, stt, tts, token]);

  const restoreSession = useCallback(async (id = sessionIdRef.current) => {
    if (!id || inFlightRef.current) return;
    inFlightRef.current = true;
    setUiState('processing');
    try {
      const res = await fetch(`${apiBase}/sessions/${id}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      const data = await res.json();
      if (!mountedRef.current) return null;
      if (!res.ok || !data.success) throw new Error(data?.error?.message || 'Cannot recover session.');
      const state = data.session;
      sessionIdRef.current = state.id;
      revisionRef.current = state.revision;
      setSessionId(state.id); setRevision(state.revision);
      setTurnResult({ ...state, success: true, sessionId: state.id, requiresConfirmation: state.state === 'awaiting_confirmation', responseText: 'सेशन लोड हो गया।' });
      setApiError(null); setUiState('idle');
    } catch (err) { setApiError(err.message); setUiState('error'); }
    finally { inFlightRef.current = false; }
  }, [apiBase, token]);

  return {
    sessionId,
    revision,
    uiState,
    recognizedTranscript,
    turnResult,
    apiError,
    stt,
    tts,
    startMic,
    stopMic,
    submitTranscript,
    resetSession,
    restoreSession,
  };
}
