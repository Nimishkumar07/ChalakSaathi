import {
  getSpeechRecognition,
  isSTTSupported,
  isTTSSupported,
  loadVoices,
  filterHindiVoices,
  getSTTErrorMessage,
} from '../utils/speechSupport.js';

/**
 * Browser Speech Provider — wraps Web Speech API behind a clean interface.
 * Does not store or record raw audio.
 */
export const browserSpeechProvider = {
  isSTTSupported,
  isTTSSupported,
  loadVoices,
  filterHindiVoices,
  getSTTErrorMessage,

  createRecognition({ language = 'hi-IN', interimResults = true, continuous = false } = {}) {
    const SpeechRecognition = getSpeechRecognition();
    if (!SpeechRecognition) return null;

    const recognition = new SpeechRecognition();
    recognition.lang = language;
    recognition.interimResults = interimResults;
    recognition.continuous = continuous;
    recognition.maxAlternatives = 1;
    return recognition;
  },

  speak(text, { language = 'hi-IN', hindiVoices = [], onStart, onEnd, onError } = {}) {
    if (!isTTSSupported() || !text?.trim()) {
      onEnd?.();
      return { spoken: false, reason: 'TTS_UNSUPPORTED' };
    }

    // Never silently use an English voice for Hindi text
    if (language.startsWith('hi') && hindiVoices.length === 0) {
      onEnd?.();
      return { spoken: false, reason: 'HINDI_VOICE_UNAVAILABLE' };
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    if (language.startsWith('hi') && hindiVoices.length > 0) {
      utterance.voice = hindiVoices[0];
      utterance.lang = hindiVoices[0].lang;
    } else {
      utterance.lang = language;
    }

    utterance.onstart = () => onStart?.();
    utterance.onend = () => onEnd?.();
    utterance.onerror = (e) => onError?.(e);

    window.speechSynthesis.speak(utterance);
    return { spoken: true, reason: null };
  },

  stopSpeaking() {
    if (isTTSSupported()) {
      window.speechSynthesis.cancel();
    }
  },
};
