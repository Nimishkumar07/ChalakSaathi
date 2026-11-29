import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Volume2, VolumeX, ArrowUpRight, Plus } from 'lucide-react';
import { useDemo, useDriver, usePreferences } from '../context/ProductContext.jsx';
import { ErrorState } from '../components/ProductUI.jsx';

export default function DriverSettings() {
  const { preferences, setPreferences, t } = usePreferences(); const { voice } = useDriver(); const { enter, busy, error } = useDemo(); const navigate = useNavigate(); const [newDemo, setNewDemo] = useState(false);
  const update = (key, value) => setPreferences(p => ({ ...p, [key]: value }));
  const locked = busy || voice.uiState === 'processing' || voice.isUncertain;
  const newDemoTrigger = useRef(null);
  function closeDialog() { setNewDemo(false); newDemoTrigger.current?.focus(); }
  async function switchRole() { if (await enter('owner')) navigate('/owner'); }
  async function create() { if (await enter('driver', { fresh: true })) { setNewDemo(false); navigate('/driver'); } }
  return <div className="page-stack"><div className="page-heading"><div><p className="eyebrow">{t('settingsKicker')}</p><h1>{t('settingsTitle')}</h1><p className="muted">{t('settingsSub')}</p></div></div>
    <section className="surface settings-list"><label>{t('interfaceLanguage')}<select value={preferences.uiLanguage} onChange={e => update('uiLanguage', e.target.value)}><option value="hi">हिन्दी</option><option value="en">English</option></select></label><label>{t('recognitionLanguage')}<select value={preferences.recognitionLanguage} onChange={e => update('recognitionLanguage', e.target.value)}><option value="hi-IN">हिन्दी / Hinglish (hi-IN)</option><option value="en-IN">English, India (en-IN)</option></select></label>
      <label className="toggle-row"><span>{t('autoSpeak')}</span><input type="checkbox" checked={preferences.autoSpeak} onChange={e => update('autoSpeak', e.target.checked)} /></label>
      <label>{t('voice')}<select value={preferences.voiceName} onChange={e => update('voiceName', e.target.value)}><option value="">{t('automaticVoice')}</option>{voice.tts.hindiVoices.map(v => <option key={v.name} value={v.name}>{v.name}</option>)}</select></label>
      <div className="settings-actions"><button className="button secondary" disabled={!voice.tts.supported || locked} onClick={() => { voice.stopMic(); voice.tts.speak('नमस्ते साथी। आपकी आवाज़ की जाँच हो रही है।', 'hi-IN'); }}><Volume2 size={20} aria-hidden="true" />{t('testVoice')}</button><button className="button text-button" onClick={voice.tts.stop}><VolumeX size={20} aria-hidden="true" />{t('stopAudio')}</button></div>
      <p className="muted">{t('audioNote')} · 0.9×</p>{voice.tts.ttsWarning && <p className="inline-notice" role="status">{preferences.uiLanguage === 'hi' ? 'हिन्दी आवाज़ नहीं चल पाई। साथी का पूरा जवाब स्क्रीन पर पढ़ें।' : voice.tts.ttsWarning}</p>}
    </section>
    <section className="surface"><h2>{t('speechSupport')}</h2><dl className="support-list"><div><dt>{t('microphoneSupport')}</dt><dd>{t(voice.stt.supported ? 'supported' : 'unavailable')}</dd></div><div><dt>{t('hindiAudioSupport')}</dt><dd>{t(voice.tts.hasHindiVoice ? 'supported' : 'unavailable')}</dd></div></dl></section>
    <section className="surface workspace-settings"><h2>{t('workspace')}</h2><p className="muted">{t('workspaceNote')}</p><button className="button secondary full" disabled={locked} onClick={switchRole}>{t('owner')}<ArrowUpRight size={20} aria-hidden="true" /></button><button className="button danger-outline full" ref={newDemoTrigger} disabled={locked} onClick={() => setNewDemo(true)}><Plus size={20} aria-hidden="true" />{t('newDemo')}</button>{error && <ErrorState error={error} />}</section>
    {newDemo && <div className="modal-backdrop"><section className="product-dialog surface" role="alertdialog" aria-modal="true" aria-labelledby="new-demo-title" aria-describedby="new-demo-note" onKeyDown={e => {
      if (e.key === 'Escape') closeDialog();
      if (e.key === 'Tab') {
        const buttons = [...e.currentTarget.querySelectorAll('button:not(:disabled)')];
        const first = buttons[0], last = buttons.at(-1);
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }}><h2 id="new-demo-title">{t('newDemoTitle')}</h2><p id="new-demo-note">{t('newDemoNote')}</p><button className="button primary full" disabled={locked} onClick={create}>{t('createDemo')}</button><button className="button secondary full" onClick={closeDialog} autoFocus>{t('keepDemo')}</button></section></div>}
  </div>;
}
