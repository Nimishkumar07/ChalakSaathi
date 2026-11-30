// @vitest-environment jsdom
import { Blob as NodeBlob } from 'node:buffer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { useCloudRecognition } from '../src/hooks/useCloudRecognition.js';
import { useAssistantSpeech } from '../src/hooks/useAssistantSpeech.js';
import { useVoiceSession } from '../src/hooks/useVoiceSession.js';
import { pcmWav } from '../src/services/speechAudio.js';

let recorders, audios, recognitions, track, getUserMedia, synthesis;
const mediaDescriptor = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices');
class Recorder {
  static isTypeSupported = type => type.startsWith('audio/webm');
  constructor(stream, options) { this.state = 'inactive'; this.options = options; recorders.push(this); }
  start = vi.fn(() => { this.state = 'recording'; });
  stop = vi.fn(() => { this.state = 'inactive'; this.ondataavailable?.({ data: new Blob(['encoded-mock-audio']) }); this.onstop?.(); });
}
class AudioMock {
  constructor(url) { this.url = url; audios.push(this); }
  play = vi.fn(async () => { this.onplaying?.(); });
  pause = vi.fn(); removeAttribute = vi.fn(); load = vi.fn();
}
beforeEach(() => {
  recorders = []; audios = []; recognitions = []; track = { stop: vi.fn() }; getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [track] });
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
  vi.stubGlobal('Blob', NodeBlob); vi.stubGlobal('MediaRecorder', Recorder); vi.stubGlobal('Audio', AudioMock);
  vi.stubGlobal('AudioContext', class { decodeAudioData = async () => ({ duration: 1, numberOfChannels: 1, length: 16000, sampleRate: 16000, getChannelData: () => new Float32Array(16000) }); close = vi.fn().mockResolvedValue(); });
  vi.stubGlobal('SpeechRecognition', class { constructor() { recognitions.push(this); } start = () => this.onstart?.(); abort = vi.fn(); });
  synthesis = { getVoices: () => [{ name: 'Hindi test', lang: 'hi-IN' }], addEventListener: vi.fn(), removeEventListener: vi.fn(), cancel: vi.fn(), speak: vi.fn() };
  vi.stubGlobal('speechSynthesis', synthesis); vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(text) { this.text = text; } });
  URL.createObjectURL = vi.fn(() => 'blob:mock-speech'); URL.revokeObjectURL = vi.fn();
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); if (mediaDescriptor) Object.defineProperty(navigator, 'mediaDevices', mediaDescriptor); else delete navigator.mediaDevices; });
const json = body => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
const mp3 = () => new Response(new Uint8Array([73, 68, 51, 1]), { status: 200, headers: { 'Content-Type': 'audio/mpeg' } });
const ref = { sessionId: 'session', requestId: 'turn', revision: 1 };

describe('Enhanced speech lifecycle: simulated capture/provider/audio, not physical tests', () => {
  it('encodes a bounded mono PCM WAV with truthful size/duration headers', async () => {
    const blob = pcmWav(new Float32Array(48000).fill(0.25), 48000), data = await blob.arrayBuffer(), v = new DataView(data);
    expect(blob.type).toBe('audio/wav'); expect(data.byteLength).toBe(32044); expect(v.getUint32(24, true)).toBe(16000); expect(v.getUint32(40, true)).toBe(32000);
    expect(() => pcmWav(new Float32Array(16000 * 13), 16000)).toThrow();
  });
  it('negotiates the recorder, releases tracks and delivers one review-required primary', async () => {
    const callback = vi.fn(), convert = vi.fn().mockResolvedValue(new Blob(['wav'])); vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ success: true, transcript: 'पंचर 450' })));
    const { result } = renderHook(() => useCloudRecognition({ token: 'test', onFinalTranscript: callback, convert }));
    await act(async () => { await result.current.startListening(); }); expect(recorders[0].options.mimeType).toBe('audio/webm;codecs=opus');
    const stopped = recorders[0].onstop; act(() => result.current.finishListening());
    await waitFor(() => expect(callback).toHaveBeenCalledTimes(1)); await act(async () => { await stopped(); });
    expect(callback).toHaveBeenCalledWith('पंचर 450', null, { alternatives: [], requiresReview: true }); expect(track.stop).toHaveBeenCalled();
  });
  it('cancels during permission wait and releases a late-granted microphone', async () => {
    let grant; getUserMedia.mockReturnValue(new Promise(resolve => { grant = resolve; }));
    const callback = vi.fn(); const { result } = renderHook(() => useCloudRecognition({ token: 'test', onFinalTranscript: callback }));
    let started; act(() => { started = result.current.startListening(); }); act(() => result.current.stopListening());
    await act(async () => { grant({ getTracks: () => [track] }); await started; }); expect(track.stop).toHaveBeenCalled(); expect(recorders).toHaveLength(0); expect(callback).not.toHaveBeenCalled();
  });
  it('cancels transcription, suppresses stale results and cleans up on unmount', async () => {
    let resolve; const fetchMock = vi.fn().mockReturnValue(new Promise(r => { resolve = r; })); vi.stubGlobal('fetch', fetchMock);
    const callback = vi.fn(); const { result, unmount } = renderHook(() => useCloudRecognition({ token: 'test', onFinalTranscript: callback, convert: async () => new Blob(['wav']) }));
    await act(async () => { await result.current.startListening(); }); act(() => result.current.finishListening()); await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    act(() => result.current.stopListening()); await act(async () => { resolve(json({ success: true, transcript: 'stale 400' })); }); expect(callback).not.toHaveBeenCalled();
    await act(async () => { await result.current.startListening(); }); unmount(); expect(track.stop).toHaveBeenCalled();
  });
  it('shows an actionable error on permission/provider failure without inventing a transcript', async () => {
    const callback = vi.fn(); getUserMedia.mockRejectedValueOnce(new Error('permission denied'));
    const { result } = renderHook(() => useCloudRecognition({ token: 'test', onFinalTranscript: callback })); await act(async () => { await result.current.startListening(); }); expect(result.current.errorCode).toBe('cloud-speech'); expect(callback).not.toHaveBeenCalled();
  });
  it('bounds stalled transcription and permits explicit browser/typed recovery', async () => {
    vi.useFakeTimers(); vi.stubGlobal('fetch', vi.fn().mockImplementation(() => new Promise(() => {})));
    const callback = vi.fn(); const convert = async () => new Blob(['wav']); const { result } = renderHook(() => useCloudRecognition({ token: 'test', onFinalTranscript: callback, convert }));
    await act(async () => { await result.current.startListening(); }); await act(async () => { result.current.finishListening(); await Promise.resolve(); });
    await act(async () => { await vi.advanceTimersByTimeAsync(18001); }); expect(result.current.errorCode).toBe('cloud-speech'); expect(result.current.isTranscribing).toBe(false); expect(callback).not.toHaveBeenCalled();
  });
  it('bounds stalled local decoding and releases the microphone', async () => {
    vi.useFakeTimers(); const { result } = renderHook(() => useCloudRecognition({ token: 'test', convert: () => new Promise(() => {}) }));
    await act(async () => { await result.current.startListening(); }); act(() => result.current.finishListening());
    await act(async () => { await vi.advanceTimersByTimeAsync(5001); }); expect(result.current.isTranscribing).toBe(false); expect(result.current.errorCode).toBe('cloud-speech'); expect(track.stop).toHaveBeenCalled();
  });
  it('reuses one response blob for replay and releases every object URL', async () => {
    const fetchMock = vi.fn().mockImplementation(mp3); vi.stubGlobal('fetch', fetchMock);
    const { result, unmount } = renderHook(() => useAssistantSpeech({ token: 'test', provider: 'sarvam' })); act(() => result.current.setResponseContext(ref));
    act(() => result.current.speak('पंचर 450')); await waitFor(() => expect(audios).toHaveLength(1));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual(ref); expect(fetchMock.mock.calls[0][1].body).not.toContain('पंचर');
    act(() => audios[0].onended()); expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
    act(() => result.current.speak('पंचर 450')); await waitFor(() => expect(audios).toHaveLength(2)); expect(fetchMock).toHaveBeenCalledTimes(1); unmount(); expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
  });
  it('stops synthesis before another capture and never starts stale playback', async () => {
    let resolve; vi.stubGlobal('fetch', vi.fn().mockReturnValue(new Promise(r => { resolve = r; })));
    const { result } = renderHook(() => useAssistantSpeech({ token: 'test', provider: 'sarvam' })); act(() => result.current.setResponseContext(ref)); act(() => result.current.speak('450'));
    expect(result.current.isLoading).toBe(true); act(() => result.current.stop()); await act(async () => { resolve(mp3()); }); expect(audios).toHaveLength(0); expect(result.current.isLoading).toBe(false);
  });
  it('does not synthesize arbitrary settings text or duplicate in-flight replays', async () => {
    let resolve; const fetchMock = vi.fn().mockReturnValue(new Promise(r => { resolve = r; })); vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useAssistantSpeech({ token: 'test', provider: 'sarvam' })); await waitFor(() => expect(result.current.hasHindiVoice).toBe(true));
    act(() => result.current.setResponseContext(ref, 'पंचर 450')); act(() => result.current.speak('पंचर 450')); act(() => result.current.speak('पंचर 450')); expect(fetchMock).toHaveBeenCalledTimes(1);
    await act(async () => { resolve(mp3()); }); act(() => result.current.speak('नमस्ते, यह आवाज़ का परीक्षण है।')); expect(fetchMock).toHaveBeenCalledTimes(1); expect(synthesis.speak).toHaveBeenCalledTimes(1);
  });
  it('falls back to browser playback on provider failure, but does not speak stale responses', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 503 })); vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useAssistantSpeech({ token: 'test', provider: 'sarvam' })); await waitFor(() => expect(result.current.hasHindiVoice).toBe(true));
    act(() => result.current.setResponseContext(ref)); act(() => result.current.speak('कुल 450 रुपये')); await waitFor(() => expect(synthesis.speak).toHaveBeenCalledTimes(1));
    fetchMock.mockResolvedValue(new Response('{}', { status: 409 })); act(() => result.current.speak('old 400')); await waitFor(() => expect(result.current.ttsWarning).toContain('Response changed')); expect(synthesis.speak).toHaveBeenCalledTimes(1);
  });
  it.each([['browser', 'browser'], ['sarvam', 'browser'], ['browser', 'sarvam'], ['sarvam', 'sarvam']])('keeps %s STT + %s TTS independently configured and silent with auto-speak off', async (stt, tts) => {
    const fetchMock = vi.fn().mockResolvedValueOnce(json({ success: true, stt, tts }))
      .mockResolvedValueOnce(json({ success: true, session: { id: 'combo', revision: 0 } }))
      .mockResolvedValueOnce(json({ success: true, revision: 1, responseText: 'डीजल 3000।', state: 'awaiting_confirmation' })); vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useVoiceSession({ token: 'test', apiBase: '/api/v1/voice', autoSpeak: false }));
    expect(fetchMock).not.toHaveBeenCalled(); await act(async () => { await result.current.enableEnhancedSpeech(); }); expect(result.current.speechConfig).toEqual({ stt, tts });
    await act(async () => { await result.current.submitTranscript('डीजल 3000'); }); expect(fetchMock).toHaveBeenCalledTimes(3); expect(audios).toHaveLength(0); expect(synthesis.speak).not.toHaveBeenCalled();
  });
  it.each([['browser', 'browser'], ['sarvam', 'browser'], ['browser', 'sarvam'], ['sarvam', 'sarvam']])('exercises simulated capture→review→response→playback for %s STT + %s TTS', async (stt, tts) => {
    const fetchMock = vi.fn(async url => {
      if (url.endsWith('/config')) return json({ success: true, stt, tts });
      if (url.endsWith('/transcribe')) return json({ success: true, transcript: 'खाने में 400 लगे' });
      if (url.endsWith('/synthesize')) return mp3();
      if (url.endsWith('/sessions')) return json({ success: true, session: { id: 'combo-live-mock', revision: 0 } });
      return json({ success: true, revision: 1, responseText: 'खाना 400। कुल 400 रुपये। सेव कर दूँ?', state: 'awaiting_confirmation' });
    }); vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useVoiceSession({ token: 'test', apiBase: '/api/v1/voice', autoSpeak: true }));
    await waitFor(() => expect(result.current.tts.hasHindiVoice).toBe(true)); await act(async () => { await result.current.enableEnhancedSpeech(); }); await act(async () => { result.current.startMic(); });
    if (stt === 'sarvam') {
      await waitFor(() => expect(recorders).toHaveLength(1)); act(() => result.current.finishMic()); await waitFor(() => expect(result.current.uiState).toBe('review_transcript'));
      expect(fetchMock.mock.calls.some(([url]) => url.endsWith('/sessions'))).toBe(false); await act(async () => { await result.current.submitTranscript(result.current.recognizedTranscript); }); expect(track.stop).toHaveBeenCalled();
    } else {
      act(() => recognitions[0].onresult({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: 'खाने में 400 लगे' } }] }));
      expect(getUserMedia).not.toHaveBeenCalled();
    }
    await waitFor(() => expect(result.current.turnResult?.responseText).toContain('400'));
    if (tts === 'sarvam') { await waitFor(() => expect(audios).toHaveLength(1)); act(() => result.current.startMic()); expect(audios[0].pause).toHaveBeenCalled(); }
    else { await waitFor(() => expect(synthesis.speak).toHaveBeenCalledTimes(1)); expect(fetchMock.mock.calls.some(([url]) => url.endsWith('/synthesize'))).toBe(false); }
  });
  it('requires explicit review of a cloud transcript before any conversation/confirmation request', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(json({ success: true, stt: 'sarvam', tts: 'browser' })).mockResolvedValueOnce(json({ success: true, transcript: 'हां सेव कर दो' })); vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useVoiceSession({ token: 'test', apiBase: '/api/v1/voice', autoSpeak: false })); await act(async () => { await result.current.enableEnhancedSpeech(); });
    await act(async () => { result.current.startMic(); }); await waitFor(() => expect(recorders).toHaveLength(1)); act(() => result.current.finishMic());
    await waitFor(() => expect(result.current.uiState).toBe('review_transcript')); expect(result.current.recognizedTranscript).toBe('हां सेव कर दो'); expect(fetchMock).toHaveBeenCalledTimes(2); expect(result.current.sessionId).toBeNull();
  });
});
