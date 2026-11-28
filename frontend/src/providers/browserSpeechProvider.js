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
let activeUtterance = null;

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

  speak(text, { language = 'hi-IN', hindiVoices = [], preferredVoiceName = '', onStart, onEnd, onError } = {}) {
    if (!isTTSSupported() || !text?.trim()) {
      onEnd?.();
      return { spoken: false, reason: 'TTS_UNSUPPORTED' };
    }

    // Never silently use an English voice for Hindi text
    if (language.startsWith('hi') && hindiVoices.length === 0) {
      onEnd?.();
      return { spoken: false, reason: 'HINDI_VOICE_UNAVAILABLE' };
    }

    activeUtterance = null;
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text.replace(/(\d),(?=\d)/g, '$1'));
    utterance.rate = 0.9;
    activeUtterance = utterance;
    if (language.startsWith('hi') && hindiVoices.length > 0) {
      const selected = hindiVoices.find(v => v.name === preferredVoiceName) || hindiVoices.find(v => v.lang.toLowerCase().replace('_', '-') === 'hi-in') || hindiVoices[0];
      utterance.voice = selected;
      utterance.lang = selected.lang;
    } else {
      utterance.lang = language;
    }

    utterance.onstart = () => { if (activeUtterance === utterance) onStart?.(); };
    utterance.onend = () => { if (activeUtterance === utterance) { activeUtterance = null; onEnd?.(); } };
    utterance.onerror = (e) => { if (activeUtterance === utterance) { activeUtterance = null; onError?.(e); } };

    window.speechSynthesis.speak(utterance);
    return { spoken: true, reason: null };
  },

  stopSpeaking() {
    activeUtterance = null;
    if (isTTSSupported()) {
      window.speechSynthesis.cancel();
    }
  },
};
