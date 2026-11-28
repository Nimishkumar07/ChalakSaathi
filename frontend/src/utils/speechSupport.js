/**
 * Browser speech capability detection utilities.
 * Wraps Web Speech API with safe feature checks.
 */

/** Returns the SpeechRecognition constructor or null if unsupported. */
export function getSpeechRecognition() {
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

/** True when the browser exposes a SpeechRecognition API. */
export function isSTTSupported() {
  return getSpeechRecognition() !== null;
}

/** True when the browser exposes the SpeechSynthesis API. */
export function isTTSSupported() {
  return 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance !== 'undefined';
}

/**
 * Returns a Promise of SpeechSynthesisVoice[].
 * Voices load asynchronously in some browsers, so this waits for them.
 */
export function loadVoices() {
  return new Promise((resolve) => {
    const voices = speechSynthesis.getVoices();
    if (voices.length > 0) {
      resolve(voices);
      return;
    }
    let timer;
    const finish = () => {
      clearTimeout(timer);
      speechSynthesis.removeEventListener('voiceschanged', finish);
      resolve(speechSynthesis.getVoices());
    };
    speechSynthesis.addEventListener('voiceschanged', finish, { once: true });
    timer = setTimeout(finish, 2000);
  });
}

/** Filters voices for Hindi (hi / hi-IN / hi-*). */
export function filterHindiVoices(voices) {
  return voices.filter((v) => v.lang.toLowerCase().startsWith('hi'));
}

/** Maps SpeechRecognition error codes to user-friendly messages. */
export function getSTTErrorMessage(errorEvent) {
  const messages = {
    'not-allowed': 'Microphone access denied. Please allow microphone permission in your browser settings.',
    'no-speech': 'No speech detected. Please try speaking again.',
    'network': 'Network error. Speech recognition may require an internet connection.',
    'audio-capture': 'No microphone found. Please connect a microphone and try again.',
    'aborted': 'Speech recognition was stopped.',
    'service-not-allowed': 'Speech recognition service is not available in this browser.',
    'language-not-supported': 'The selected language is not supported by this browser.',
  };
  return messages[errorEvent.error] || `Speech recognition error: ${errorEvent.error}`;
}
