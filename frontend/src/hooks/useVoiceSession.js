import { useState, useRef, useCallback, useEffect } from 'react';
import { useSelectedRecognition } from './useCloudRecognition.js';
import { fetchJSON } from '../services/network.js';
import { useAssistantSpeech } from './useAssistantSpeech.js';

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
  responseLanguage = null,
} = {}) {
  const [sessionId, setSessionId] = useState(null);
  const [revision, setRevision] = useState(0);
  const [uiState, setUiState] = useState('idle'); // idle | listening | processing | speaking | error
  const [turnResult, setTurnResult] = useState(null);
  const [recognizedTranscript, setRecognizedTranscript] = useState('');
  const [apiError, setApiError] = useState(null);
  const [errorInfo, setErrorInfo] = useState(null);
  const [isUncertain, setIsUncertain] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [authExpired, setAuthExpired] = useState(false);
  const [needsReview, setNeedsReview] = useState(false);

  const sessionIdRef = useRef(null);
  const revisionRef = useRef(0);
  const inFlightRef = useRef(false);
  const retryTurnRef = useRef(null);
  const resetTurnRef = useRef(null);
  const mountedRef = useRef(true);
  useEffect(() => { mountedRef.current = true; return () => { mountedRef.current = false; }; }, []);

  const [speechConfig, setSpeechConfig] = useState({ stt: 'browser', tts: 'browser' });
  const [speechNotice, setSpeechNotice] = useState(null);
  const tts = useAssistantSpeech({ token, provider: speechConfig.tts });
  useEffect(() => { if (!autoSpeak) tts.stop(); }, [autoSpeak, tts.stop]);

  const ensureSession = useCallback(async () => {
    if (sessionIdRef.current) return sessionIdRef.current;

    const { response: res, data } = await fetchJSON(`${apiBase}/sessions`, { method: 'POST', ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}) });
    if (!res.ok || !data.success) {
      throw Object.assign(new Error(data?.error?.message || 'Failed to create voice session'), { status: res.status, code: data?.error?.code });
    }
    if (!mountedRef.current) return data.session.id;
    sessionIdRef.current = data.session.id;
    revisionRef.current = data.session.revision;
    setSessionId(data.session.id);
    setRevision(data.session.revision);
    return data.session.id;
  }, [apiBase, token]);

  const submitTranscript = useCallback(async (transcriptText, details) => {
    const trimmed = transcriptText?.trim();
    if (!trimmed || inFlightRef.current || (token && (isUncertain || authExpired || sessionExpired))) return null;
    const previousTurn = retryTurnRef.current;
    const alternatives = details?.alternatives ?? (previousTurn?.transcript === trimmed && previousTurn.revision === revisionRef.current && previousTurn.language === language ? previousTurn.alternatives || [] : []);

    sttRef.current?.stopListening();
    sttRef.current?.clearError();
    tts.stop();
    inFlightRef.current = true;
    setApiError(null);
    setErrorInfo(null);
    setNeedsReview(false);
    setRecognizedTranscript(trimmed);
    setUiState('processing');

    try {
      const sid = await ensureSession();
      if (!mountedRef.current) return null;
      const previous = retryTurnRef.current;
      const requestId = previous?.transcript === trimmed && previous?.revision === revisionRef.current && previous?.language === language && JSON.stringify(previous.alternatives || []) === JSON.stringify(alternatives)
        ? previous.requestId : crypto.randomUUID();
      retryTurnRef.current = { transcript: trimmed, revision: revisionRef.current, language, requestId, alternatives };

      const { response: res, data } = await fetchJSON(`${apiBase}/sessions/${sid}/turn`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({
          transcript: trimmed,
          ...(alternatives.length ? { alternatives } : {}),
          language,
          requestId,
          revision: revisionRef.current,
        }),
      });

      if (!mountedRef.current) return null;
      if (res.status < 500 && data?.error?.code !== 'COMMIT_IN_PROGRESS') retryTurnRef.current = null;
      if (!res.ok || !data.success) {
        const msg = data?.error?.message || 'Voice engine request failed';
        setErrorInfo({ status: res.status, code: data?.error?.code });
        if (res.status === 401) setAuthExpired(true);
        if (res.status >= 500 || data?.error?.code === 'COMMIT_IN_PROGRESS') setIsUncertain(Boolean(token));
        if (data?.error?.currentRevision !== undefined && data?.error?.code !== 'COMMIT_IN_PROGRESS') {
          // Load the changed draft before adopting its revision; never let retry
          // confirm a correction the user has not seen in the pending preview.
          const { response: current, data: latest } = await fetchJSON(`${apiBase}/sessions/${sid}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
          if (current.ok && latest.success) {
            setNeedsReview(true);
            revisionRef.current = latest.session.revision;
            setRevision(latest.session.revision);
            setTurnResult({ ...latest.session, sessionId: sid, requiresConfirmation: latest.session.state === 'awaiting_confirmation', responseText: 'खर्च बदल गया है। नई सूची देखकर फिर पुष्टि करें।' });
          }
        }
        if (res.status === 404 || data?.error?.code === 'SESSION_EXPIRED') {
          setSessionExpired(res.status !== 401);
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

      setIsUncertain(false);
      setSessionExpired(false);
      setAuthExpired(false);
      revisionRef.current = data.revision;
      setRevision(data.revision);
      setTurnResult(data);
      tts.setResponseContext({ sessionId: sid, requestId, revision: data.revision }, data.responseText);

      if (autoSpeak && data.responseText) {
        // Stop mic before speaking to prevent feedback loops
        sttRef.current?.stopListening();
        setUiState('speaking');
        const speakRes = tts.speak(data.responseText, responseLanguage || language, () => {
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
      setErrorInfo({ status: err.status, code: err.code || 'NETWORK_UNCERTAIN', retryAfterSeconds: err.retryAfterSeconds });
      if (err.status === 401) setAuthExpired(true);
      else if (err.status === 429) {
        if (err.code === 'SESSION_TURN_LIMIT') setSessionExpired(true);
      }
      else if (token && sessionIdRef.current) setIsUncertain(true);
      setApiError(err.message);
      setUiState('error');
      return null;
    } finally {
      inFlightRef.current = false;
    }
  }, [apiBase, language, autoSpeak, ensureSession, tts, token, responseLanguage, isUncertain, authExpired, sessionExpired]);

  const stt = useSelectedRecognition({
    token, provider: speechConfig.stt,
    language,
    onFinalTranscript: (transcript, _confidence, details) => {
      if (details?.requiresReview) { setRecognizedTranscript(transcript); setUiState('review_transcript'); return; }
      submitTranscript(transcript, details);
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
    if (inFlightRef.current || isUncertain || authExpired || sessionExpired) return;
    setUiState('idle');
    tts.stop();
    setApiError(null);
    setRecognizedTranscript('');
    stt.startListening();
  }, [tts, stt, isUncertain, authExpired, sessionExpired]);

  const stopMic = useCallback(() => {
    stt.stopListening();
    if (uiState === 'listening') setUiState('idle');
  }, [stt, uiState]);

  const enableEnhancedSpeech = useCallback(async () => {
    stt.stopListening(); tts.stop();
    try {
      const { response, data } = await fetchJSON('/api/v1/speech/config', { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok || !data.success) throw new Error('Unavailable');
      if (!mountedRef.current) return;
      setSpeechConfig({ stt: data.stt === 'sarvam' ? 'sarvam' : 'browser', tts: data.tts === 'sarvam' ? 'sarvam' : 'browser' });
      setSpeechNotice(data.stt === 'sarvam' || data.tts === 'sarvam' ? 'Sarvam सक्रिय है। रिकॉर्डिंग के बाद शब्द जाँचकर भेजें।' : 'इस कार्यक्षेत्र में Sarvam सक्रिय नहीं है। ब्राउज़र आवाज़ या लिखकर इस्तेमाल करें।');
    } catch { if (mountedRef.current) setSpeechNotice('उन्नत आवाज़ उपलब्ध नहीं है। ब्राउज़र आवाज़ या लिखकर बताएं।'); }
  }, [token, stt, tts]);
  const useBrowserSpeech = useCallback(() => { stt.stopListening(); tts.stop(); setSpeechConfig({ stt: 'browser', tts: 'browser' }); setSpeechNotice('ब्राउज़र आवाज़ सक्रिय है।'); }, [stt, tts]);

  const resetSession = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setUiState('processing');
    try {
    stt.stopListening();
    tts.stop();
    tts.setResponseContext(null);
    stt.resetTranscript();

    if (sessionIdRef.current) {
      try {
        const key = `${sessionIdRef.current}:${revisionRef.current}`;
        if (resetTurnRef.current?.key !== key) resetTurnRef.current = { key, requestId: crypto.randomUUID() };
        const { response: res } = await fetchJSON(`${apiBase}/sessions/${sessionIdRef.current}`, { method: 'DELETE', ...(token ? { headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ revision: revisionRef.current, requestId: resetTurnRef.current.requestId }) } : {}) });
        if (!res.ok) throw new Error('Session was not reset. Refresh its state and retry.');
      } catch (err) {
        setApiError(err.message); setUiState('error');
        setErrorInfo({ status: err.status, code: err.code, retryAfterSeconds: err.retryAfterSeconds });
        return false;
      }
    }

    sessionIdRef.current = null;
    retryTurnRef.current = null; resetTurnRef.current = null;
    revisionRef.current = 0;
    setSessionId(null);
    setRevision(0);
    setTurnResult(null);
    setRecognizedTranscript('');
    setApiError(null);
    setErrorInfo(null);
    setIsUncertain(false);
    setSessionExpired(false);
    setNeedsReview(false);
    setUiState('idle');
    return true;
    } finally { inFlightRef.current = false; }
  }, [apiBase, stt, tts, token]);

  const restoreSession = useCallback(async (id = sessionIdRef.current) => {
    if (!id || inFlightRef.current) return;
    inFlightRef.current = true;
    sessionIdRef.current = id;
    setSessionId(id);
    setUiState('processing');
    try {
      const { response: res, data } = await fetchJSON(`${apiBase}/sessions/${id}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!mountedRef.current) return null;
      if (!res.ok || !data.success) throw Object.assign(new Error(data?.error?.message || 'Cannot recover session.'), { status: res.status, code: data?.error?.code });
      const state = data.session;
      tts.stop(); tts.setResponseContext(null);
      sessionIdRef.current = state.id;
      revisionRef.current = state.revision;
      setSessionId(state.id); setRevision(state.revision);
      const responseText = state.state === 'completed' && state.savedBatchId ? 'खर्च सेव हो गए।'
        : state.state === 'cancelled' ? 'लंबित खर्च रद्द हैं। नया खर्च बोल सकते हैं।'
        : state.pendingAction ? 'आपकी बातचीत फिर खुल गई है। लंबित सूची जाँच लें।'
        : 'आपकी बातचीत फिर खुल गई है। नया खर्च बोल सकते हैं।';
      setTurnResult({ ...state, success: true, sessionId: state.id, requiresConfirmation: state.state === 'awaiting_confirmation', responseText });
      setIsUncertain(false); setSessionExpired(false); setNeedsReview(false); setAuthExpired(false);
      setApiError(null); setErrorInfo(null); setUiState('idle');
      return state;
    } catch (err) {
      setApiError(err.message); setErrorInfo({ code: err.code, status: err.status, retryAfterSeconds: err.retryAfterSeconds });
      if (err.status === 401) setAuthExpired(true);
      else if (err.status === 404 || err.code === 'SESSION_EXPIRED') {
        setSessionExpired(true); setIsUncertain(false); sessionIdRef.current = null; setSessionId(null); setTurnResult(null);
      } else if (token && err.status !== 429) setIsUncertain(true);
      setUiState('error');
      return null;
    }
    finally { inFlightRef.current = false; }
  }, [apiBase, token]);

  return {
    sessionId,
    revision,
    uiState,
    recognizedTranscript,
    turnResult,
    apiError,
    errorInfo,
    isUncertain,
    sessionExpired,
    authExpired,
    needsReview,
    stt,
    tts,
    startMic,
    stopMic,
    submitTranscript,
    resetSession,
    restoreSession,
    finishMic: stt.finishListening || stopMic,
    speechConfig, speechNotice, enableEnhancedSpeech, useBrowserSpeech,
  };
}
