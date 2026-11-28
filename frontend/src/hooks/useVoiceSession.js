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

  const tts = useSpeechSynthesis();

  const ensureSession = useCallback(async () => {
    if (sessionIdRef.current) return sessionIdRef.current;

    const res = await fetch(`${apiBase}/sessions`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data?.error?.message || 'Failed to create voice session');
    }
    sessionIdRef.current = data.session.id;
    revisionRef.current = data.session.revision;
    setSessionId(data.session.id);
    setRevision(data.session.revision);
    return data.session.id;
  }, [apiBase]);

  const submitTranscript = useCallback(async (transcriptText) => {
    const trimmed = transcriptText?.trim();
    if (!trimmed || inFlightRef.current) return null;

    inFlightRef.current = true;
    setApiError(null);
    setRecognizedTranscript(trimmed);
    setUiState('processing');

    try {
      const sid = await ensureSession();
      const requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      const res = await fetch(`${apiBase}/sessions/${sid}/turn`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcript: trimmed,
          language,
          requestId,
          revision: revisionRef.current,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        const msg = data?.error?.message || 'Voice engine request failed';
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
  }, [apiBase, language, autoSpeak, ensureSession, tts]);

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
    tts.stop();
    setApiError(null);
    stt.startListening();
  }, [tts, stt]);

  const stopMic = useCallback(() => {
    stt.stopListening();
    if (uiState === 'listening') setUiState('idle');
  }, [stt, uiState]);

  const resetSession = useCallback(async () => {
    stt.stopListening();
    tts.stop();
    stt.resetTranscript();

    if (sessionIdRef.current) {
      try {
        await fetch(`${apiBase}/sessions/${sessionIdRef.current}`, { method: 'DELETE' });
      } catch {
        /* ignore */
      }
    }

    sessionIdRef.current = null;
    revisionRef.current = 0;
    setSessionId(null);
    setRevision(0);
    setTurnResult(null);
    setRecognizedTranscript('');
    setApiError(null);
    setUiState('idle');
  }, [apiBase, stt, tts]);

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
  };
}
