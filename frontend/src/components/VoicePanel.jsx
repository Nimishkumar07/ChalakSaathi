import { useEffect, useRef, useState } from 'react';
import { Mic, Square, Send, Volume2, VolumeX, AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';
import { useDriver, usePreferences } from '../context/ProductContext.jsx';
import PendingExpenseCard from './PendingExpenseCard.jsx';
import { speechErrorHi } from '../utils/productStrings.js';
import { ParkedNotice } from './ProductUI.jsx';

export function voiceVisualState(voice) {
  if (voice.isUncertain || voice.turnResult?.state === 'committing') return 'committing';
  if (voice.stt.isListening) return 'listening';
  if (voice.stt.isRequesting) return 'requesting';
  if (voice.stt.isTranscribing) return 'transcribing';
  if (voice.tts.isLoading) return 'speech_loading';
  if (voice.uiState === 'review_transcript') return 'review_transcript';
  if (voice.uiState === 'processing') return 'processing';
  if (voice.tts.isSpeaking) return 'speaking';
  if (voice.apiError || voice.stt.error) return 'error';
  if (voice.turnResult?.state === 'completed' && voice.turnResult?.savedBatchId) return 'saved';
  if (['clarifying', 'awaiting_confirmation', 'cancelled'].includes(voice.turnResult?.state)) return voice.turnResult.state;
  if (!voice.stt.supported) return 'unsupported';
  return 'idle';
}
export default function VoicePanel() {
  const { voice } = useDriver(); const { t, preferences } = usePreferences();
  const [text, setText] = useState(''); const [correcting, setCorrecting] = useState(false); const inputRef = useRef(null);
  const state = voiceVisualState(voice);
  const busy = voice.uiState === 'processing' || voice.stt.isTranscribing; const locked = busy || voice.isUncertain || voice.authExpired || voice.sessionExpired;
  useEffect(() => { setText(voice.recognizedTranscript || ''); }, [voice.recognizedTranscript]);
  const response = voice.turnResult?.responseText;
  async function submit(command = text) { setCorrecting(false); return voice.submitTranscript(command); }
  function correct() { setCorrecting(true); setText(''); inputRef.current?.focus(); }
  function replay() { voice.stopMic(); voice.tts.speak(response, 'hi-IN'); }
  return <div className="voice-workspace">
    <section className={`voice-panel voice-${state}`} aria-labelledby="voice-heading"><div className="section-kicker">VOICE FIRST · हिन्दी / HINGLISH</div><h2 id="voice-heading">{t('mic')}</h2>
      <div className="mic-stage"><button className={`voice-orb ${voice.stt.isListening ? 'listening' : ''}`} aria-label={voice.stt.isListening || voice.stt.isRequesting ? t('stopMic') : t('mic')} aria-pressed={voice.stt.isListening} disabled={locked || !voice.stt.supported} onClick={voice.stt.isListening || voice.stt.isRequesting ? (voice.stt.isListening ? voice.finishMic : voice.stopMic) : voice.startMic}>{voice.stt.isListening || voice.stt.isRequesting ? <Square size={34} aria-hidden="true" /> : <Mic size={42} strokeWidth={1.8} aria-hidden="true" />}</button></div>
      <p className="voice-status" role="status" aria-live="polite">{state === 'saved' && <CheckCircle2 size={19} aria-hidden="true" />}{t(state)}</p>
      <ParkedNotice />
      <details className="inline-notice"><summary>वैकल्पिक Sarvam आवाज़</summary><p>सहमति देने पर रिकॉर्डिंग और साथी के जवाब Sarvam को प्रोसेसिंग के लिए भेजे जा सकते हैं। शुल्क और इंटरनेट लग सकते हैं। ऐप ऑडियो सहेजता नहीं है। केवल सुरक्षित, अनुमत कार्यक्षेत्र में उपलब्ध।</p><button type="button" className="button secondary" disabled={locked} onClick={voice.enableEnhancedSpeech}>सहमति दें और उपलब्धता देखें</button><button type="button" className="button text-button" onClick={voice.useBrowserSpeech}>ब्राउज़र आवाज़ इस्तेमाल करें</button>{voice.speechNotice && <p role="status">{voice.speechNotice}</p>}</details>
      {voice.stt.isTranscribing && <button type="button" className="button secondary" onClick={voice.stopMic}>आवाज़ पहचानना रोकें</button>}
      {voice.uiState === 'review_transcript' && <p className="inline-notice" role="status">पहचाने गए शब्द जाँचें। ज़रूरत हो तो नीचे सुधारकर भेजें। अभी यह खर्च की सूची में नहीं जोड़ा गया है।</p>}
      {(voice.stt.interimTranscript || voice.recognizedTranscript) && <div className="transcript-card"><span>{t('transcript')}</span><p>{voice.stt.interimTranscript || voice.recognizedTranscript}</p></div>}
      {voice.authExpired ? <p className="inline-error" role="alert">{t('authExpired')}</p> : voice.isUncertain ? <div className="recovery-notice" role="alert"><AlertCircle size={22} aria-hidden="true" /><p>{t('uncertain')}</p><button className="button primary" disabled={busy} onClick={() => voice.restoreSession()}><RefreshCw size={19} aria-hidden="true" />{t('recover')}</button></div> : voice.sessionExpired ? <div className="inline-notice" role="alert"><p>{t('sessionExpired')}</p><button className="button secondary" onClick={voice.resetSession}>{t('newConversation')}</button></div> : (voice.apiError || voice.stt.error) && <div className="inline-error" role="alert"><p>{voice.needsReview ? (voice.turnResult?.responseText || t('awaiting_confirmation')) : voice.stt.error ? (preferences.uiLanguage === 'hi' ? speechErrorHi[voice.stt.errorCode] || 'आवाज़ नहीं मिली। माइक फिर दबाएँ या लिखकर बताएं।' : voice.stt.error) : voice.errorInfo?.status === 429 ? voice.apiError : t('loadError')}</p>{!voice.needsReview && !voice.stt.error && <button className="button secondary" disabled={locked || !text.trim()} onClick={() => submit()}>{t('retry')}</button>}</div>}
    </section>
    {response && <section className="assistant-card" aria-labelledby="assistant-heading"><div className="assistant-heading"><span className="saathi-dot" /><h2 id="assistant-heading">{t('assistant')}</h2></div><p className="assistant-response" aria-live="polite">{response}</p>{voice.turnResult?.validationError && !voice.isUncertain && <p className="muted">{t('clarifying')}</p>}<div className="audio-actions"><button className="button text-button" disabled={!voice.tts.supported || locked || voice.tts.isLoading} onClick={replay}><Volume2 size={20} aria-hidden="true" />{t('replay')}</button>{(voice.tts.isSpeaking || voice.tts.isLoading) && <button className="button text-button" onClick={voice.tts.stop}><VolumeX size={20} aria-hidden="true" />{t('stopAudio')}</button>}</div>{voice.tts.ttsWarning && <p className="inline-notice" role="status">{preferences.uiLanguage === 'hi' ? (voice.tts.ttsWarningHi || 'हिन्दी आवाज़ नहीं चल पाई। साथी का पूरा जवाब स्क्रीन पर पढ़ें।') : voice.tts.ttsWarning}</p>}</section>}
    <PendingExpenseCard pending={voice.turnResult?.pendingAction} canConfirm={voice.turnResult?.requiresConfirmation} disabled={locked || voice.sessionExpired} onConfirm={() => submit('हां सेव कर दो')} onCorrect={correct} onCancel={() => submit('रहने दो')} />
    <section className="voice-panel typed-panel">
      <form className="transcript-form" onSubmit={e => { e.preventDefault(); submit(); }}><label htmlFor="driver-command">{t('type')}</label><textarea id="driver-command" ref={inputRef} rows={2} maxLength={1000} placeholder="डीजल में 1200 और खाने में 150 लगे" value={text} onChange={e => setText(e.target.value)} disabled={locked || voice.sessionExpired} /><button className="button secondary" disabled={locked || voice.sessionExpired || !text.trim()}><Send size={19} aria-hidden="true" />{t('send')}</button></form>
      {correcting && <p className="inline-notice" role="status">{t('correctHint')}</p>}
    </section>
  </div>;
}
