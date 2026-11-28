import { useState, useRef, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, Mic, MicOff, Volume2, VolumeX,
  Trash2, CheckCircle, XCircle, AlertTriangle, Info, Square, Clock,
} from 'lucide-react';
import {
  getSpeechRecognition, isSTTSupported, isTTSSupported,
  loadVoices, filterHindiVoices, getSTTErrorMessage,
} from '../utils/speechSupport.js';

const LANGUAGES = [
  { code: 'hi-IN', label: 'हिन्दी (Hindi)' },
  { code: 'en-IN', label: 'English (India)' },
];

const SAMPLE_COMMANDS = [
  'डीजल में तीन हजार रुपये लगे।',
  'Diesel mein 4500 aur puncture mein 350 lage.',
  'डीजल में तीन हजार, पंचर में चार सौ, नहीं साढ़े चार सौ और खाना में दो सौ रुपये लगे।',
  'Nahi, diesel 4200 tha.',
  'Haan, save kar do.',
  'Kitna paisa bacha hai?',
  'डेढ़ हजार रुपये।',
  'पच्चीस सौ रुपये।',
];

// ─────────────────────────────────────────────
// Main component
// ─────────────────────────────────────────────
export default function SpeechDiagnostic() {
  // ── Support detection ──
  const [sttSupported, setSttSupported] = useState(null);
  const [ttsSupported, setTtsSupported] = useState(null);
  const [voices, setVoices] = useState([]);
  const [hindiVoices, setHindiVoices] = useState([]);

  // ── STT state ──
  const [language, setLanguage] = useState('hi-IN');
  const [sttState, setSttState] = useState('idle'); // idle | listening | error
  const [interimTranscript, setInterimTranscript] = useState('');
  const [finalTranscript, setFinalTranscript] = useState('');
  const [confidence, setConfidence] = useState(null);
  const [duration, setDuration] = useState(0);
  const [sttError, setSttError] = useState(null);

  // ── TTS state ──
  const [ttsText, setTtsText] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);

  // ── Refs ──
  const recognitionRef = useRef(null);
  const startTimeRef = useRef(null);
  const durationTimerRef = useRef(null);

  // ─────────── Detect support on mount ───────────
  useEffect(() => {
    setSttSupported(isSTTSupported());
    const hasTTS = isTTSSupported();
    setTtsSupported(hasTTS);

    if (hasTTS) {
      loadVoices().then((v) => {
        setVoices(v);
        setHindiVoices(filterHindiVoices(v));
      });
    }

    return () => {
      // Clean up on unmount
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch { /* ignore */ }
      }
      speechSynthesis?.cancel();
      clearInterval(durationTimerRef.current);
    };
  }, []);

  // ─────────── STT controls ───────────
  const startListening = useCallback(() => {
    const SpeechRecognition = getSpeechRecognition();
    if (!SpeechRecognition) return;

    // Stop TTS to prevent feedback
    if (isSpeaking) {
      speechSynthesis.cancel();
      setIsSpeaking(false);
    }

    setSttError(null);

    const recognition = new SpeechRecognition();
    recognition.lang = language;
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setSttState('listening');
      startTimeRef.current = Date.now();
      setDuration(0);
      durationTimerRef.current = setInterval(() => {
        setDuration(((Date.now() - startTimeRef.current) / 1000));
      }, 100);
    };

    recognition.onresult = (event) => {
      let interim = '';
      let finalChunk = '';
      let lastConfidence = null;

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalChunk += result[0].transcript;
          if (result[0].confidence != null) {
            lastConfidence = result[0].confidence;
          }
        } else {
          interim += result[0].transcript;
        }
      }

      setInterimTranscript(interim);
      if (finalChunk) {
        setFinalTranscript((prev) => (prev ? prev + ' ' : '') + finalChunk);
      }
      if (lastConfidence !== null) {
        setConfidence(lastConfidence);
      }
    };

    recognition.onerror = (event) => {
      // "aborted" is expected when user clicks stop
      if (event.error === 'aborted') return;
      setSttError(getSTTErrorMessage(event));
      setSttState('error');
      clearInterval(durationTimerRef.current);
    };

    recognition.onend = () => {
      setSttState((prev) => (prev === 'error' ? 'error' : 'idle'));
      clearInterval(durationTimerRef.current);
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
    } catch (err) {
      setSttError(`Failed to start: ${err.message}`);
      setSttState('error');
    }
  }, [language, isSpeaking]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch { /* ignore */ }
    }
    clearInterval(durationTimerRef.current);
  }, []);

  const clearTranscript = useCallback(() => {
    setFinalTranscript('');
    setInterimTranscript('');
    setConfidence(null);
    setDuration(0);
    setSttError(null);
  }, []);

  // ─────────── TTS controls ───────────
  const speak = useCallback((text) => {
    if (!isTTSSupported() || !text.trim()) return;

    // Stop mic to prevent feedback loop
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch { /* ignore */ }
    }

    speechSynthesis.cancel(); // stop any current speech

    const utterance = new SpeechSynthesisUtterance(text);

    // Try to find a Hindi voice; don't silently fall back to English
    if (hindiVoices.length > 0) {
      utterance.voice = hindiVoices[0];
      utterance.lang = hindiVoices[0].lang;
    } else {
      // No Hindi voice — use the browser default but warn the user
      utterance.lang = 'hi-IN';
    }

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    speechSynthesis.speak(utterance);
  }, [hindiVoices]);

  const stopSpeaking = useCallback(() => {
    speechSynthesis.cancel();
    setIsSpeaking(false);
  }, []);

  // ─────────── Render ───────────
  return (
    <div className="min-h-screen bg-off-white">
      {/* Header */}
      <header className="bg-navy text-off-white px-4 py-4 shadow-md">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <Link to="/" className="text-slate-muted hover:text-off-white transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-xl font-bold">Speech Diagnostics</h1>
            <p className="text-xs text-slate-muted">M0 — Browser voice capability check</p>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        {/* ── Support status cards ── */}
        <div className="grid grid-cols-3 gap-3">
          <StatusCard
            label="Speech Recognition"
            supported={sttSupported}
          />
          <StatusCard
            label="Speech Synthesis"
            supported={ttsSupported}
          />
          <StatusCard
            label="Hindi TTS Voice"
            supported={ttsSupported === false ? false : (hindiVoices.length > 0 ? true : (voices.length > 0 ? false : null))}
          />
        </div>

        {/* ── Speech Recognition panel ── */}
        <section className="bg-white rounded-xl border border-navy/10 shadow-sm overflow-hidden">
          <div className="bg-navy/5 px-5 py-3 border-b border-navy/10">
            <h2 className="font-semibold text-navy flex items-center gap-2">
              <Mic className="w-4 h-4" />
              Speech Recognition (STT)
            </h2>
          </div>
          <div className="p-5 space-y-4">
            {sttSupported === false ? (
              <UnsupportedMessage>
                Speech recognition is not supported in this browser.
                Please use <strong>Google Chrome</strong> (desktop or Android) for voice features.
              </UnsupportedMessage>
            ) : (
              <>
                {/* Language selector + controls */}
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    disabled={sttState === 'listening'}
                    className="rounded-lg border border-navy/20 px-3 py-2 text-sm bg-white
                               focus:outline-none focus:ring-2 focus:ring-amber disabled:opacity-50"
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>{l.label}</option>
                    ))}
                  </select>

                  {sttState === 'listening' ? (
                    <button onClick={stopListening} className="btn-danger">
                      <MicOff className="w-4 h-4" /> Stop Listening
                    </button>
                  ) : (
                    <button onClick={startListening} className="btn-primary">
                      <Mic className="w-4 h-4" /> Start Listening
                    </button>
                  )}

                  <button
                    onClick={clearTranscript}
                    className="btn-ghost"
                    disabled={!finalTranscript && !interimTranscript && !sttError}
                  >
                    <Trash2 className="w-4 h-4" /> Clear
                  </button>
                </div>

                {/* State indicator */}
                <StateIndicator state={sttState} isSpeaking={isSpeaking} />

                {/* Transcript display */}
                <div className="bg-off-white rounded-lg border border-navy/10 p-4 min-h-[80px]">
                  {finalTranscript && (
                    <p className="text-navy text-base leading-relaxed whitespace-pre-wrap">
                      {finalTranscript}
                    </p>
                  )}
                  {interimTranscript && (
                    <p className="text-slate-muted italic text-base leading-relaxed">
                      {interimTranscript}
                    </p>
                  )}
                  {!finalTranscript && !interimTranscript && sttState !== 'listening' && (
                    <p className="text-slate-muted text-sm text-center py-2">
                      Transcript will appear here…
                    </p>
                  )}
                  {!finalTranscript && !interimTranscript && sttState === 'listening' && (
                    <p className="text-amber text-sm text-center py-2 animate-pulse">
                      Listening — speak now…
                    </p>
                  )}
                </div>

                {/* Metrics row */}
                <div className="flex flex-wrap gap-4 text-sm">
                  {confidence !== null && (
                    <MetricPill
                      icon={<CheckCircle className="w-3.5 h-3.5" />}
                      label="Confidence"
                      value={`${(confidence * 100).toFixed(1)}%`}
                    />
                  )}
                  {duration > 0 && (
                    <MetricPill
                      icon={<Clock className="w-3.5 h-3.5" />}
                      label="Duration"
                      value={`${duration.toFixed(1)}s`}
                    />
                  )}
                </div>

                {/* Error display */}
                {sttError && (
                  <div className="flex items-start gap-2 text-danger text-sm bg-danger/5 rounded-lg p-3 border border-danger/15">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{sttError}</span>
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* ── Text-to-Speech panel ── */}
        <section className="bg-white rounded-xl border border-navy/10 shadow-sm overflow-hidden">
          <div className="bg-navy/5 px-5 py-3 border-b border-navy/10">
            <h2 className="font-semibold text-navy flex items-center gap-2">
              <Volume2 className="w-4 h-4" />
              Text-to-Speech (TTS)
            </h2>
          </div>
          <div className="p-5 space-y-4">
            {ttsSupported === false ? (
              <UnsupportedMessage>
                Speech synthesis is not supported in this browser.
              </UnsupportedMessage>
            ) : (
              <>
                {/* Hindi voice status */}
                {voices.length > 0 && hindiVoices.length === 0 && (
                  <div className="flex items-start gap-2 text-amber-dark text-sm bg-amber/10 rounded-lg p-3 border border-amber/20">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      <strong>No Hindi voice available</strong> on this browser/OS.
                      Hindi text will not be spoken correctly. TTS may remain silent or
                      use an unsuitable voice. Try Chrome on Android for better Hindi support.
                    </span>
                  </div>
                )}
                {hindiVoices.length > 0 && (
                  <div className="flex items-start gap-2 text-success text-sm bg-success/5 rounded-lg p-3 border border-success/15">
                    <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Hindi voice available: <strong>{hindiVoices[0].name}</strong> ({hindiVoices[0].lang})
                    </span>
                  </div>
                )}

                {/* Custom TTS input */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={ttsText}
                    onChange={(e) => setTtsText(e.target.value)}
                    placeholder="Type text to speak aloud…"
                    className="flex-1 rounded-lg border border-navy/20 px-3 py-2 text-sm
                               focus:outline-none focus:ring-2 focus:ring-amber"
                  />
                  {isSpeaking ? (
                    <button onClick={stopSpeaking} className="btn-danger">
                      <Square className="w-4 h-4" /> Stop
                    </button>
                  ) : (
                    <button
                      onClick={() => speak(ttsText)}
                      disabled={!ttsText.trim()}
                      className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Volume2 className="w-4 h-4" /> Speak
                    </button>
                  )}
                </div>

                {isSpeaking && (
                  <StateIndicator state="speaking" />
                )}

                {/* Available voices list */}
                <details className="text-sm">
                  <summary className="cursor-pointer text-slate-muted hover:text-navy font-medium py-1">
                    Available voices ({voices.length})
                  </summary>
                  <div className="mt-2 max-h-40 overflow-y-auto bg-off-white rounded-lg p-3 border border-navy/10">
                    {voices.length === 0 ? (
                      <p className="text-slate-muted">Loading voices…</p>
                    ) : (
                      <ul className="space-y-1">
                        {voices.map((v, i) => (
                          <li
                            key={`${v.name}-${i}`}
                            className={`font-mono text-xs ${v.lang.startsWith('hi') ? 'text-success font-semibold' : 'text-slate-muted'}`}
                          >
                            {v.name} — {v.lang} {v.localService ? '(local)' : '(remote)'}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </details>
              </>
            )}
          </div>
        </section>

        {/* ── Sample commands ── */}
        <section className="bg-white rounded-xl border border-navy/10 shadow-sm overflow-hidden">
          <div className="bg-navy/5 px-5 py-3 border-b border-navy/10">
            <h2 className="font-semibold text-navy flex items-center gap-2">
              <Info className="w-4 h-4" />
              Sample Commands for Manual Testing
            </h2>
          </div>
          <div className="p-5">
            <p className="text-xs text-slate-muted mb-3">
              Tap a command to copy it to the TTS input, or read it aloud while STT is listening.
            </p>
            <ol className="space-y-2">
              {SAMPLE_COMMANDS.map((cmd, i) => (
                <li key={i}>
                  <button
                    onClick={() => setTtsText(cmd)}
                    className="w-full text-left px-3 py-2.5 rounded-lg bg-off-white border border-navy/10
                               hover:bg-amber/10 hover:border-amber/30 transition-colors text-sm leading-relaxed"
                  >
                    <span className="text-slate-muted mr-2 font-mono text-xs">{i + 1}.</span>
                    {cmd}
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Parked-use disclaimer */}
        <p className="text-xs text-slate-muted text-center pb-6">
          ⚠️ ChalakSaathi is for use when safely parked only. Do not use while driving.
        </p>
      </main>
    </div>
  );
}

// ──────────────────────────────
// Sub-components
// ──────────────────────────────

function StatusCard({ label, supported }) {
  const bg = supported === true ? 'bg-success/10 border-success/20'
           : supported === false ? 'bg-danger/10 border-danger/20'
           : 'bg-navy/5 border-navy/10';

  const icon = supported === true ? <CheckCircle className="w-5 h-5 text-success" />
             : supported === false ? <XCircle className="w-5 h-5 text-danger" />
             : <Info className="w-5 h-5 text-slate-muted animate-pulse" />;

  const status = supported === true ? 'Supported'
               : supported === false ? 'Not available'
               : 'Detecting…';

  return (
    <div className={`rounded-xl border p-3 text-center ${bg}`}>
      <div className="flex justify-center mb-1.5">{icon}</div>
      <p className="text-xs font-medium text-navy leading-tight">{label}</p>
      <p className={`text-xs mt-0.5 ${supported === true ? 'text-success' : supported === false ? 'text-danger' : 'text-slate-muted'}`}>
        {status}
      </p>
    </div>
  );
}

function StateIndicator({ state, isSpeaking: speaking }) {
  const indicators = {
    idle: { color: 'text-slate-muted', bg: 'bg-slate-muted/10', text: '● Idle — Ready to listen' },
    listening: { color: 'text-success', bg: 'bg-success/10', text: '● Listening — Speak now' },
    speaking: { color: 'text-amber', bg: 'bg-amber/10', text: '🔊 Speaking — Mic paused to prevent feedback' },
    error: { color: 'text-danger', bg: 'bg-danger/10', text: '● Error — See details below' },
  };

  const display = speaking ? 'speaking' : state;
  const { color, bg, text } = indicators[display] || indicators.idle;

  return (
    <div className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium ${color} ${bg}`}>
      {text}
    </div>
  );
}

function MetricPill({ icon, label, value }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-slate-muted bg-off-white rounded-full px-3 py-1 border border-navy/10">
      {icon}
      <span className="text-xs font-medium">{label}:</span>
      <span className="text-xs font-semibold text-navy">{value}</span>
    </span>
  );
}

function UnsupportedMessage({ children }) {
  return (
    <div className="flex items-start gap-3 p-4 bg-danger/5 rounded-lg border border-danger/15 text-sm text-danger">
      <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
      <div>{children}</div>
    </div>
  );
}
