import { useCallback, useEffect, useRef, useState } from 'react';
import { useSpeechRecognition } from './useSpeechRecognition.js';
import { recordingToWav, speechRequest } from '../services/speechAudio.js';

export function useCloudRecognition({ token, onFinalTranscript, convert = recordingToWav } = {}) {
  const [state, setState] = useState({ isListening: false, isRequesting: false, isTranscribing: false, finalTranscript: '', error: null, errorCode: null });
  const active = useRef(null), generation = useRef(0), callback = useRef(onFinalTranscript);
  callback.current = onFinalTranscript;
  const supported = Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder && (window.AudioContext || window.webkitAudioContext));
  const release = useCallback(() => {
    const a = active.current; active.current = null; if (!a) return;
    clearTimeout(a.timer); a.controller.abort();
    if (a.recorder) { a.recorder.ondataavailable = a.recorder.onstop = a.recorder.onerror = null; if (a.recorder.state !== 'inactive') { try { a.recorder.stop(); } catch { /* already stopped */ } } }
    a.stream?.getTracks().forEach(track => track.stop());
  }, []);
  const stopListening = useCallback(() => { generation.current++; release(); setState(s => ({ ...s, isListening: false, isRequesting: false, isTranscribing: false })); }, [release]);
  const finishListening = useCallback(() => {
    const a = active.current;
    if (a?.recorder?.state === 'recording') { clearTimeout(a.timer); setState(s => ({ ...s, isListening: false, isTranscribing: true })); a.recorder.stop(); a.stream.getTracks().forEach(t => t.stop()); }
  }, []);
  const startListening = useCallback(async () => {
    stopListening(); const id = generation.current;
    if (!supported) { setState(s => ({ ...s, error: 'Enhanced recording is unsupported. Use browser speech or typing.', errorCode: 'unsupported' })); return false; }
    const a = { controller: new AbortController(), chunks: [], bytes: 0 }; active.current = a;
    setState(s => ({ ...s, isRequesting: true, error: null, errorCode: null, finalTranscript: '' }));
    const failed = () => { if (generation.current !== id) return; generation.current++; release(); setState(s => ({ ...s, isListening: false, isRequesting: false, isTranscribing: false, error: 'Enhanced recognition failed. Retry with browser speech or type your command.', errorCode: 'cloud-speech' })); };
    a.timer = setTimeout(failed, 12000);
    try {
      a.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true }, video: false });
      if (id !== generation.current) { a.stream.getTracks().forEach(t => t.stop()); return false; }
      const mimeType = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'].find(type => MediaRecorder.isTypeSupported(type));
      if (!mimeType) throw new Error('No supported recording format');
      const recorder = new MediaRecorder(a.stream, { mimeType }); a.recorder = recorder;
      recorder.ondataavailable = event => { if (id !== generation.current) return; if (event.data?.size) { a.bytes += event.data.size; if (a.bytes > 1000000) { failed(); return; } a.chunks.push(event.data); } };
      recorder.onerror = failed;
      recorder.onstop = async () => {
        if (id !== generation.current || a.submitted) return; a.submitted = true; clearTimeout(a.timer); a.stream.getTracks().forEach(t => t.stop());
        setState(s => ({ ...s, isListening: false, isTranscribing: true }));
        try {
          a.timer = setTimeout(failed, 5000);
          const wav = await convert(new Blob(a.chunks, { type: mimeType }), a.controller.signal);
          clearTimeout(a.timer);
          if (id !== generation.current) return;
          const result = await speechRequest('transcribe', token, wav, a.controller.signal);
          if (id !== generation.current) return;
          if (!result.success || typeof result.transcript !== 'string' || !result.transcript.trim() || result.transcript.length > 1000) throw new Error('Invalid transcript');
          const text = result.transcript.trim(); release();
          setState(s => ({ ...s, isTranscribing: false, finalTranscript: text }));
          callback.current?.(text, null, { alternatives: [], requiresReview: true });
        } catch { failed(); }
      };
      clearTimeout(a.timer); recorder.start(250); setState(s => ({ ...s, isRequesting: false, isListening: true }));
      a.timer = setTimeout(finishListening, 10000); return true;
    } catch { failed(); return false; }
  }, [token, supported, convert, stopListening, release, finishListening]);
  useEffect(() => () => { generation.current++; release(); }, [token, release]);
  return { ...state, supported, interimTranscript: '', confidence: null, startListening, stopListening, finishListening,
    clearError: () => setState(s => ({ ...s, error: null, errorCode: null })),
    resetTranscript: () => { stopListening(); setState(s => ({ ...s, finalTranscript: '', error: null, errorCode: null })); },
  };
}
export function useSelectedRecognition(options) {
  const browser = useSpeechRecognition(options), cloud = useCloudRecognition(options);
  useEffect(() => { browser.stopListening(); cloud.stopListening(); }, [options.provider, options.token]);
  return options.provider === 'sarvam' ? cloud : browser;
}
