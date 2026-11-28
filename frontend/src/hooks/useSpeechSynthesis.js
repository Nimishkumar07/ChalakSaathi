import { useState, useEffect, useCallback } from 'react';
import { browserSpeechProvider } from '../providers/browserSpeechProvider.js';

/**
 * Reusable hook for browser SpeechSynthesis with Hindi voice detection.
 */
export function useSpeechSynthesis() {
  const [supported] = useState(() => browserSpeechProvider.isTTSSupported());
  const [voices, setVoices] = useState([]);
  const [hindiVoices, setHindiVoices] = useState([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [ttsWarning, setTtsWarning] = useState(null);
  const [preferredVoiceName, setPreferredVoiceName] = useState('');

  useEffect(() => {
    if (!supported) return;
    let mounted = true;

    const updateVoices = (loaded) => {
      if (!mounted) return;
      setVoices(loaded);
      const hi = browserSpeechProvider.filterHindiVoices(loaded);
      setHindiVoices(hi);
    };
    browserSpeechProvider.loadVoices().then(updateVoices);
    const refresh = () => updateVoices(window.speechSynthesis.getVoices());
    window.speechSynthesis.addEventListener('voiceschanged', refresh);

    return () => {
      mounted = false;
      window.speechSynthesis.removeEventListener('voiceschanged', refresh);
      browserSpeechProvider.stopSpeaking();
    };
  }, [supported]);

  const speak = useCallback((text, language = 'hi-IN', onComplete) => {
    setTtsWarning(null);
    const res = browserSpeechProvider.speak(text, {
      language,
      hindiVoices: preferredVoiceName ? [...hindiVoices.filter(v => v.name === preferredVoiceName), ...hindiVoices.filter(v => v.name !== preferredVoiceName)] : hindiVoices,
      preferredVoiceName,
      onStart: () => setIsSpeaking(true),
      onEnd: () => {
        setIsSpeaking(false);
        onComplete?.();
      },
      onError: () => {
        setTtsWarning('Hindi audio was interrupted or failed. The full text response remains visible.');
        setIsSpeaking(false);
        onComplete?.();
      },
    });

    if (!res.spoken) {
      if (res.reason === 'HINDI_VOICE_UNAVAILABLE') {
        setTtsWarning('Hindi TTS voice is unavailable in this browser. Text response shown only.');
      } else if (res.reason === 'TTS_UNSUPPORTED') {
        setTtsWarning('Speech synthesis is not supported in this browser.');
      }
    }

    return res;
  }, [hindiVoices, preferredVoiceName]);

  const stop = useCallback(() => {
    browserSpeechProvider.stopSpeaking();
    setIsSpeaking(false);
  }, []);

  return {
    supported,
    voices,
    hindiVoices,
    hasHindiVoice: hindiVoices.length > 0,
    isSpeaking,
    ttsWarning,
    preferredVoiceName,
    setPreferredVoiceName,
    speak,
    stop,
  };
}
