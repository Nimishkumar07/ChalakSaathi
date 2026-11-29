import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, Mic, MicOff, Send, RotateCcw,
  Volume2, Square, AlertTriangle, Cpu, Database,
} from 'lucide-react';
import { useVoiceSession } from '../hooks/useVoiceSession.js';

const REGRESSION_SAMPLES = [
  'डीजल में ₹3000 लगे',
  'डीजल में 4500 और पंचर में 350 लगे',
  'डीजल में 3000 पंचर में 400 नहीं 450 और खाने में ₹200 लगे',
  'नहीं डीजल 4200 था',
  'हां सेव कर दो',
  'कितना पैसा बचा है',
  'डेढ़ हजार रुपए',
  '₹2500',
];

export default function VoiceEngineDiagnostic() {
  const [language, setLanguage] = useState('hi-IN');
  const [manualInput, setManualInput] = useState('');
  const [autoSpeak, setAutoSpeak] = useState(true);

  const session = useVoiceSession({ language, autoSpeak });
  const { turnResult, stt, tts } = session;

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    session.submitTranscript(manualInput);
  };

  const pendingExpenses = turnResult?.pendingAction?.expenses || [];
  const totalPaise = turnResult?.pendingAction?.totalPaise ?? 0;

  return (
    <div className="min-h-screen bg-off-white">
      {/* Header */}
      <header className="bg-navy text-off-white px-4 py-4 shadow-md">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link to="/" aria-label="Back to home" className="text-slate-muted hover:text-off-white transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-xl font-bold">Voice Engine Diagnostics (M1)</h1>
              <p className="text-xs text-slate-muted">
                Real STT/TTS + Backend Normalizer, Rules Provider &amp; State Machine
              </p>
            </div>
          </div>
          <button
            onClick={session.resetSession}
            disabled={session.uiState === 'processing'}
            className="inline-flex items-center gap-1.5 text-xs bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Session
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        <p className="text-sm text-navy">Use voice input only when safely parked.</p>
        {/* M1 Non-Persistence Notice */}
        <div className="flex items-start gap-2.5 bg-amber/10 border border-amber/30 text-navy rounded-xl p-3.5 text-xs">
          <Database className="w-4 h-4 text-amber-dark shrink-0 mt-0.5" />
          <span>
            <strong>M1 Diagnostic Mode:</strong> Connected to the live backend conversation engine.
            This anonymous diagnostic uses deterministic rules only and never saves expenses. Confirmations report dry-run status. Use the authenticated driver demo for real demo persistence.
          </span>
        </div>

        {/* Input Controls */}
        <section className="bg-white rounded-xl border border-navy/10 shadow-sm p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <select
                aria-label="Speech language"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="rounded-lg border border-navy/20 px-3 py-2 text-sm bg-white"
              >
                <option value="hi-IN">हिन्दी (hi-IN)</option>
                <option value="en-IN">English (en-IN)</option>
              </select>

              {stt.isListening ? (
                <button onClick={session.stopMic} className="btn-danger">
                  <MicOff className="w-4 h-4" /> Stop Mic
                </button>
              ) : (
                <button
                  onClick={session.startMic}
                  disabled={!stt.supported || session.uiState === 'processing'}
                  className="btn-primary disabled:opacity-50"
                >
                  <Mic className="w-4 h-4" /> Speak (Live Mic)
                </button>
              )}

              {tts.isSpeaking && (
                <button onClick={tts.stop} className="btn-danger">
                  <Square className="w-4 h-4" /> Stop TTS
                </button>
              )}
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-muted cursor-pointer">
              <input
                type="checkbox"
                checked={autoSpeak}
                onChange={(e) => setAutoSpeak(e.target.checked)}
                className="rounded"
              />
              Auto-speak response
            </label>
          </div>

          {/* Live Status Badge */}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-navy/5 font-medium text-navy">
              UI State: <strong>{session.uiState}</strong>
            </span>
            <span className="px-2.5 py-1 rounded-full bg-navy/5 font-medium text-navy">
              Engine State: <strong>{turnResult?.state || 'idle'}</strong>
            </span>
            <span className="px-2.5 py-1 rounded-full bg-navy/5 font-medium text-navy">
              Revision: <strong>{session.revision}</strong>
            </span>
            {turnResult?.provider && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber/15 font-medium text-navy">
                <Cpu className="w-3.5 h-3.5" /> Provider: <strong>{turnResult.provider}</strong>
              </span>
            )}
          </div>

          {/* Interim STT feedback */}
          {stt.interimTranscript && (
            <p className="text-sm italic text-slate-muted bg-off-white p-2.5 rounded-lg">
              Interim: {stt.interimTranscript}
            </p>
          )}

          {/* Debug / Manual Transcript Input */}
          <form onSubmit={handleManualSubmit} className="pt-2 border-t border-navy/10">
            <label className="block text-xs font-medium text-slate-muted mb-1.5">
              Debug Transcript Input (for testing without mic)
            </label>
            <div className="flex gap-2">
              <input
                aria-label="Debug transcript"
                type="text"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder="Type or paste Hindi/Hinglish transcript…"
                className="min-w-0 flex-1 rounded-lg border border-navy/20 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber"
              />
              <button type="submit" disabled={!manualInput.trim() || session.uiState === 'processing'} className="btn-primary disabled:opacity-50">
                <Send className="w-4 h-4" /> Send Turn
              </button>
            </div>
          </form>

          {/* Regression Fixture Quick Buttons */}
          <div>
            <p className="text-xs text-slate-muted mb-2">Observed Transcript Fixtures (click to test):</p>
            <div className="flex flex-wrap gap-1.5">
              {REGRESSION_SAMPLES.map((sample, idx) => (
                <button
                  disabled={session.uiState === 'processing'}
                  key={idx}
                  type="button"
                  onClick={() => {
                    setManualInput(sample);
                    session.submitTranscript(sample);
                  }}
                  className="text-xs px-2.5 py-1 rounded-lg bg-off-white border border-navy/10 hover:bg-amber/10 transition-colors cursor-pointer"
                >
                  {idx + 1}. {sample}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Errors & Warnings */}
        {(stt.error || session.apiError || tts.ttsWarning || turnResult?.validationError) && (
          <div className="space-y-2">
            {(stt.error || session.apiError) && (
              <div className="flex items-start gap-2 bg-danger/10 border border-danger/20 text-danger rounded-xl p-3 text-sm">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{stt.error || session.apiError}</span>
              </div>
            )}
            {turnResult?.validationError && (
              <div className="flex items-start gap-2 bg-amber/10 border border-amber/30 text-amber-dark rounded-xl p-3 text-sm">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Clarification / Validation: {turnResult.validationError}</span>
              </div>
            )}
            {tts.ttsWarning && (
              <div className="flex items-start gap-2 bg-amber/10 border border-amber/30 text-amber-dark rounded-xl p-3 text-xs">
                <Volume2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{tts.ttsWarning}</span>
              </div>
            )}
          </div>
        )}

        {/* Engine Output Grid */}
        <div className="grid md:grid-cols-2 gap-4">
          {/* Transcript & Response */}
          <section className="bg-white rounded-xl border border-navy/10 shadow-sm p-5 space-y-3">
            <h2 className="font-semibold text-navy text-sm border-b border-navy/10 pb-2">
              Transcript &amp; Assistant Response
            </h2>
            <div>
              <span className="text-xs text-slate-muted block">Recognized Transcript</span>
              <p className="text-sm font-medium text-navy mt-0.5">
                {session.recognizedTranscript || '—'}
              </p>
            </div>
            <div>
              <span className="text-xs text-slate-muted block">Normalized Transcript</span>
              <p className="text-sm font-mono text-navy bg-off-white p-2 rounded mt-0.5">
                {turnResult?.normalizedTranscript || '—'}
              </p>
            </div>
            <div>
              <span className="text-xs text-slate-muted block">Assistant Response</span>
              <p className="text-base font-medium text-navy bg-amber/10 p-3 rounded-lg mt-0.5">
                {turnResult?.responseText || '—'}
              </p>
            </div>
          </section>

          {/* Pending Expenses & Total */}
          <section className="bg-white rounded-xl border border-navy/10 shadow-sm p-5 space-y-3">
            <h2 className="font-semibold text-navy text-sm border-b border-navy/10 pb-2">
              Pending Draft &amp; Server Total
            </h2>
            {pendingExpenses.length === 0 ? (
              <p className="text-sm text-slate-muted py-4 text-center">No pending expenses</p>
            ) : (
              <ul className="divide-y divide-navy/10">
                {pendingExpenses.map((item) => (
                  <li key={item.id} className="py-2 flex items-center justify-between text-sm">
                    <div>
                      <span className="font-semibold capitalize text-navy">{item.category}</span>
                      <span className="ml-2 text-xs font-mono text-slate-muted">({item.id})</span>
                    </div>
                    <span className="font-mono font-semibold text-navy">
                      ₹{(item.amountPaise / 100).toFixed(2).replace(/\.00$/, '')}
                      <span className="text-xs text-slate-muted ml-1">({item.amountPaise}p)</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <div className="pt-2 border-t border-navy/10 flex items-center justify-between">
              <span className="text-sm font-semibold text-navy">Calculated Total</span>
              <span className="text-lg font-bold text-success font-mono">
                ₹{(totalPaise / 100).toFixed(2).replace(/\.00$/, '')}
                <span className="text-xs text-slate-muted ml-1">({totalPaise}p)</span>
              </span>
            </div>
          </section>
        </div>

        {/* Structured Intent JSON */}
        <section className="bg-white rounded-xl border border-navy/10 shadow-sm p-5">
          <h2 className="font-semibold text-navy text-sm mb-2">Structured Intent (Zod-Validated)</h2>
          <pre className="text-xs font-mono bg-navy text-off-white p-4 rounded-lg overflow-x-auto">
            {turnResult?.structuredIntent
              ? JSON.stringify(turnResult.structuredIntent, null, 2)
              : '// Send a turn to inspect structured intent output'}
          </pre>
        </section>
      </main>
    </div>
  );
}
