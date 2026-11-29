import { useState, useRef, useEffect, useCallback } from 'react';
import { browserSpeechProvider } from '../providers/browserSpeechProvider.js';

const DEFAULT_SPEECH_TIMEOUT_MS = 12_000;

/**
 * Reusable hook for browser SpeechRecognition with lifecycle cleanup,
 * speech timeout protection, and duplicate-final-transcript prevention.
 */
export function useSpeechRecognition({
  language = 'hi-IN',
  timeoutMs = DEFAULT_SPEECH_TIMEOUT_MS,
  onFinalTranscript,
} = {}) {
  const [supported] = useState(() => browserSpeechProvider.isSTTSupported());
  const [isListening, setIsListening] = useState(false);
  const [isRequesting, setIsRequesting] = useState(false);
  const [errorCode, setErrorCode] = useState(null);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [finalTranscript, setFinalTranscript] = useState('');
  const [confidence, setConfidence] = useState(null);
  const [error, setError] = useState(null);

  const recognitionRef = useRef(null);
  const timeoutRef = useRef(null);
  const lastSubmittedRef = useRef('');
  const clearError = useCallback(() => { setError(null); setErrorCode(null); }, []);
  const onFinalRef = useRef(onFinalTranscript);

  useEffect(() => {
    onFinalRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  const clearTimer = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const stopListening = useCallback(() => {
    clearTimer();
    if (recognitionRef.current) {
      try {
        const current = recognitionRef.current;
        current.onresult = current.onstart = current.onend = current.onerror = null;
        current.abort();
      } catch {
        /* ignore */
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
    setIsRequesting(false);
  }, [clearTimer]);

  const startListening = useCallback(() => {
    if (!supported) {
      setErrorCode('unsupported');
      setError('Speech recognition is not supported in this browser. Use Google Chrome.');
      return false;
    }

    // Abort and detach the previous instance before requesting another one.
    stopListening();
    setError(null);
    setErrorCode(null);
    setIsRequesting(true);
    setInterimTranscript('');
    lastSubmittedRef.current = '';

    let recognition;
    try {
      recognition = browserSpeechProvider.createRecognition({ language, interimResults: true, continuous: false });
    } catch {
      setIsRequesting(false); setErrorCode('start-failed');
      setError('Could not initialize browser speech recognition.');
      return false;
    }

    if (!recognition) {
      setIsRequesting(false);
      setErrorCode('start-failed');
      setError('Could not initialize browser speech recognition.');
      return false;
    }

    recognition.onstart = () => {
      if (recognitionRef.current !== recognition) return;
      setIsRequesting(false);
      setIsListening(true);
      clearTimer();
      timeoutRef.current = setTimeout(() => {
        setErrorCode('no-speech');
        setError('Speech timeout — no speech completed in time. Tap mic to try again.');
        stopListening();
      }, timeoutMs);
    };

    recognition.onresult = (event) => {
      if (recognitionRef.current !== recognition) return;
      let interim = '';
      let finalChunk = '';
      let lastConfidence = null;
      const alternateChunks = ['', ''];

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) {
          finalChunk += (finalChunk ? ' ' : '') + res[0].transcript;
          for (let rank = 0; rank < 2; rank++) alternateChunks[rank] += (alternateChunks[rank] ? ' ' : '') + (res[rank + 1] || res[0]).transcript;
          if (res[0].confidence != null) {
            lastConfidence = res[0].confidence;
          }
        } else {
          interim += res[0].transcript;
        }
      }

      setInterimTranscript(interim);

      const trimmedFinal = finalChunk.trim();
      if (trimmedFinal && trimmedFinal !== lastSubmittedRef.current) {
        lastSubmittedRef.current = trimmedFinal;
        clearTimer();
        setFinalTranscript(trimmedFinal);
        setInterimTranscript('');
        if (lastConfidence !== null) setConfidence(lastConfidence);
        stopListening();
        onFinalRef.current?.(trimmedFinal, lastConfidence, { alternatives: [...new Set(alternateChunks.map(t => t.trim()).filter(t => t && t !== trimmedFinal))] });
      }
    };

    let endedWithError = false;
    recognition.onerror = (event) => {
      if (recognitionRef.current !== recognition) return;
      endedWithError = true;
      clearTimer();
      setIsRequesting(false);
      setErrorCode(event.error);
      if (event.error === 'aborted') {
        setIsListening(false);
        return;
      }
      setError(browserSpeechProvider.getSTTErrorMessage(event));
      setIsListening(false);
    };

    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      clearTimer();
      setIsRequesting(false);
      setIsListening(false);
      recognitionRef.current = null;
      if (!endedWithError && !lastSubmittedRef.current) {
        setErrorCode('no-speech');
        setError('No speech was recognized. Tap the microphone again or type your command.');
      }
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
      return true;
    } catch (err) {
      setIsRequesting(false);
      setErrorCode('start-failed');
      setError(`Failed to start microphone: ${err.message}`);
      setIsListening(false);
      return false;
    }
  }, [supported, language, timeoutMs, clearTimer, stopListening]);

  const resetTranscript = useCallback(() => {
    setInterimTranscript('');
    setFinalTranscript('');
    setConfidence(null);
    setError(null);
    setErrorCode(null);
    lastSubmittedRef.current = '';
  }, []);

  useEffect(() => {
    return () => {
      clearTimer();
      if (recognitionRef.current) {
        try {
          const current = recognitionRef.current;
          current.onresult = current.onstart = current.onend = current.onerror = null;
          current.abort();
        } catch {
          /* ignore */
        }
      }
    };
  }, [clearTimer]);

  return {
    supported,
    isListening,
    isRequesting,
    errorCode,
    interimTranscript,
    finalTranscript,
    confidence,
    error,
    startListening,
    stopListening,
    resetTranscript,
    clearError,
  };
}
