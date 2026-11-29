// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { useSpeechRecognition } from '../src/hooks/useSpeechRecognition.js';
import { useVoiceSession } from '../src/hooks/useVoiceSession.js';
import { browserSpeechProvider } from '../src/providers/browserSpeechProvider.js';

let recognitions;
let synth;
class Recognition {
  constructor() { recognitions.push(this); }
  start = vi.fn(() => this.onstart?.());
  abort = vi.fn(() => this.onend?.());
}
const final = text => ({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: text, confidence: 0.9 } }] });
beforeEach(() => {
  recognitions = [];
  window.SpeechRecognition = Recognition;
  synth = { getVoices: () => [{ lang: 'hi-IN' }], cancel: vi.fn(), speak: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn() };
  window.speechSynthesis = synth;
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('Browser speech lifecycle (simulated API, no microphone claim)', () => {
  it('preserves word boundaries between final recognition segments and their alternatives', () => {
    const callback = vi.fn(); const { result } = renderHook(() => useSpeechRecognition({ onFinalTranscript: callback }));
    act(() => result.current.startListening());
    act(() => recognitions[0].onresult({ resultIndex: 0, results: [
      { isFinal: true, 0: { transcript: 'खाने में', confidence: 0.9 } },
      { isFinal: true, 0: { transcript: '400 लगे', confidence: 0.8 }, 1: { transcript: 'कुछ अस्पष्ट लगे', confidence: 0.5 } },
    ] }));
    expect(callback).toHaveBeenCalledWith('खाने में 400 लगे', 0.8, { alternatives: ['खाने में कुछ अस्पष्ट लगे'] });
  });
  it('reuses cancellation identity after a lost reset response', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, session: { id: 'reset-replay', revision: 100 } }) })
      .mockRejectedValueOnce(new Error('Lost cancellation response'))
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true }) });
    vi.stubGlobal('fetch', fetchMock); const { result } = renderHook(() => useVoiceSession({ token: 'unique-reset-fixture', autoSpeak: false }));
    await act(async () => { await result.current.restoreSession('reset-replay'); });
    await act(async () => { expect(await result.current.resetSession()).toBe(false); });
    await act(async () => { expect(await result.current.resetSession()).toBe(true); });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual(JSON.parse(fetchMock.mock.calls[2][1].body));
  });
  it('keeps interim results local, submits a final event once and allows a new identical utterance', () => {
    const callback = vi.fn(); const { result } = renderHook(() => useSpeechRecognition({ onFinalTranscript: callback }));
    act(() => result.current.startListening()); const first = recognitions[0], event = first.onresult;
    expect(first.lang).toBe('hi-IN'); expect(first.maxAlternatives).toBe(3);
    act(() => event({ resultIndex: 0, results: [{ isFinal: false, 0: { transcript: 'डीजल' } }] })); expect(callback).not.toHaveBeenCalled();
    act(() => event(final('डीजल 3000'))); act(() => event(final('डीजल 3000'))); expect(callback).toHaveBeenCalledTimes(1);
    act(() => result.current.startListening()); act(() => recognitions[1].onresult(final('डीजल 3000'))); expect(callback).toHaveBeenCalledTimes(2);
  });
  it('forwards alternatives as uncertainty evidence and never selects a higher-confidence amount', () => {
    const callback = vi.fn(); const { result } = renderHook(() => useSpeechRecognition({ onFinalTranscript: callback }));
    act(() => result.current.startListening());
    act(() => recognitions[0].onresult({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: 'diesel 3000', confidence: 0.3 }, 1: { transcript: 'diesel 4000', confidence: 0.9 } }] }));
    expect(callback).toHaveBeenCalledWith('diesel 3000', 0.3, { alternatives: ['diesel 4000'] });
  });
  it('retries a rejected 429 confirmation only explicitly with its original request ID', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, session: { id: 'rate-session', revision: 0 } }) })
      .mockResolvedValueOnce({ status: 429, headers: new Headers({ 'Retry-After': '1' }), json: async () => ({ error: { code: 'RATE_LIMITED' } }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ success: true, revision: 1 }) });
    vi.stubGlobal('fetch', fetchMock); const { result } = renderHook(() => useVoiceSession({ token: 'unique-rate-speech-fixture', autoSpeak: false }));
    vi.useFakeTimers(); await act(async () => { await result.current.submitTranscript('yes', { alternatives: ['haan'] }); });
    expect(result.current.errorInfo.status).toBe(429); expect(result.current.isUncertain).toBe(false); expect(result.current.apiError).toContain('रिक्वेस्ट');
    await act(async () => { await result.current.submitTranscript('yes'); }); expect(fetchMock).toHaveBeenCalledTimes(2);
    await act(async () => { await vi.advanceTimersByTimeAsync(1001); }); expect(fetchMock).toHaveBeenCalledTimes(2);
    await act(async () => { await result.current.submitTranscript('yes'); });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).requestId).toBe(JSON.parse(fetchMock.mock.calls[2][1].body).requestId);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual(JSON.parse(fetchMock.mock.calls[2][1].body));
  });
  it('locks a timed-out financial confirmation until authoritative recovery', async () => {
    const pending = { success: true, revision: 1, state: 'awaiting_confirmation', pendingAction: { expenses: [], totalPaise: 10000 } };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, session: { id: 'bounded', revision: 0 } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => pending })
      .mockImplementationOnce(() => new Promise(() => {}))
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, session: { id: 'bounded', revision: 2, state: 'completed', savedBatchId: 'persisted-synthetic-batch' } }) });
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useVoiceSession({ token: 'synthetic-token', autoSpeak: false }));
    await act(async () => { await result.current.submitTranscript('food 100'); });
    vi.useFakeTimers(); let confirmation;
    await act(async () => { confirmation = result.current.submitTranscript('yes'); });
    await act(async () => { await vi.advanceTimersByTimeAsync(20001); await confirmation; });
    expect(result.current.isUncertain).toBe(true); expect(result.current.errorInfo.code).toBe('REQUEST_TIMEOUT');
    expect(result.current.turnResult.savedBatchId).toBeUndefined();
    await act(async () => { await result.current.submitTranscript('yes'); });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    await act(async () => { await result.current.restoreSession(); });
    expect(fetchMock.mock.calls[3][1].method).toBeUndefined();
    expect(result.current.isUncertain).toBe(false); expect(result.current.turnResult.savedBatchId).toBe('persisted-synthetic-batch');
  });
  it('reports a natural empty recognition end and clears it for typed recovery', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true, session: { id: 'empty', revision: 0 }, revision: 1, responseText: 'फिर बताएं' }) }));
    const { result } = renderHook(() => useVoiceSession({ autoSpeak: false }));
    act(() => result.current.startMic()); act(() => recognitions[0].onend());
    expect(result.current.stt.errorCode).toBe('no-speech'); expect(result.current.stt.isListening).toBe(false);
    await act(async () => { await result.current.submitTranscript('food 100'); });
    expect(result.current.stt.error).toBeNull(); expect(result.current.stt.errorCode).toBeNull();
  });
  it('handles recognition construction failures without throwing or claiming capture', () => {
    window.SpeechRecognition = class { constructor() { throw new Error('unavailable'); } };
    const { result } = renderHook(() => useSpeechRecognition());
    act(() => result.current.startListening());
    expect(result.current.errorCode).toBe('start-failed'); expect(result.current.isListening).toBe(false); expect(result.current.isRequesting).toBe(false);
  });
  it('delivers a final transcript once, aborts recognition and ignores late events', () => {
    const callback = vi.fn();
    const { result } = renderHook(() => useSpeechRecognition({ onFinalTranscript: callback }));
    act(() => result.current.startListening());
    const first = recognitions[0];
    act(() => first.onresult(final('डीजल 3000')));
    expect(callback).toHaveBeenCalledTimes(1); expect(first.abort).toHaveBeenCalledTimes(1);
    expect(first.onresult).toBeNull(); expect(result.current.isListening).toBe(false);
  });
  it('isolates replaced recognition callbacks and aborts on unmount', () => {
    const { result, unmount } = renderHook(() => useSpeechRecognition());
    act(() => result.current.startListening()); const first = recognitions[0];
    act(() => result.current.startListening());
    expect(first.onend).toBeNull(); expect(first.onresult).toBeNull();
    expect(result.current.isListening).toBe(true);
    unmount(); expect(recognitions[1].abort).toHaveBeenCalledTimes(1);
  });
  it('reports no speech timeout and microphone permission errors', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useSpeechRecognition({ timeoutMs: 10 }));
    act(() => result.current.startListening());
    act(() => vi.advanceTimersByTime(11));
    expect(result.current.error).toContain('timeout'); expect(result.current.isListening).toBe(false);
    act(() => result.current.startListening());
    act(() => recognitions[1].onerror({ error: 'not-allowed' }));
    expect(result.current.error).toContain('denied');
  });
  it('reports unsupported STT and absent Hindi TTS honestly', () => {
    delete window.SpeechRecognition; delete window.webkitSpeechRecognition;
    const { result } = renderHook(() => useSpeechRecognition());
    act(() => result.current.startListening()); expect(result.current.supported).toBe(false);
    expect(browserSpeechProvider.speak('नमस्ते', { hindiVoices: [] }).reason).toBe('HINDI_VOICE_UNAVAILABLE');
    expect(synth.speak).not.toHaveBeenCalled();
  });
  it('stops STT before TTS, submits once, and blocks reset and mic while processing', async () => {
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, session: { id: 'test', revision: 0 } }) })
      .mockImplementationOnce(async () => { await gate; return { ok: true, json: async () => ({ success: true, revision: 1, state: 'awaiting_confirmation', responseText: 'सेव कर दूँ?', persistenceSkipped: true }) }; });
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useVoiceSession());
    await waitFor(() => expect(result.current.tts.hasHindiVoice).toBe(true));
    act(() => result.current.startMic());
    act(() => recognitions[0].onresult(final('डीजल 3000')));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    act(() => result.current.startMic());
    await act(async () => { await result.current.resetSession(); await result.current.submitTranscript('डीजल 3000'); });
    expect(recognitions).toHaveLength(1); expect(fetchMock).toHaveBeenCalledTimes(2);
    await act(async () => { release(); await gate; });
    await waitFor(() => expect(synth.speak).toHaveBeenCalledTimes(1));
    expect(recognitions[0].onresult).toBeNull(); expect(result.current.revision).toBe(1);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toMatchObject({ revision: 0, transcript: 'डीजल 3000' });
  });
  it('reuses a request ID after a lost response so retry cannot add the draft twice', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, session: { id: 'retry', revision: 0 } }) })
      .mockRejectedValueOnce(new Error('Response lost'))
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, revision: 1, replayed: true }) });
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useVoiceSession({ autoSpeak: false }));
    await act(async () => { await result.current.submitTranscript('diesel 100'); });
    await act(async () => { await result.current.submitTranscript('diesel 100'); });
    const first = JSON.parse(fetchMock.mock.calls[1][1].body);
    const retry = JSON.parse(fetchMock.mock.calls[2][1].body);
    expect(retry.requestId).toBe(first.requestId); expect(result.current.revision).toBe(1);
  });
  it('sends opaque authentication headers and recovers a durable pending session', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true, session: { id: 'durable', revision: 5, state: 'awaiting_confirmation', pendingAction: { expenses: [], totalPaise: 1250 } } }) });
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useVoiceSession({ apiBase: '/api/v1/voice', token: 'dummy-test-token', autoSpeak: false }));
    await act(async () => { await result.current.restoreSession('durable'); });
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer dummy-test-token');
    expect(result.current.revision).toBe(5); expect(result.current.turnResult.pendingAction.totalPaise).toBe(1250);
    await act(async () => { await result.current.resetSession(); });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).revision).toBe(5);
  });
  it('selects an exact Hindi voice, slows playback and ignores interrupted utterance callbacks', () => {
    const ended = vi.fn();
    const voices = [{ lang: 'hi', name: 'generic' }, { lang: 'hi-IN', name: 'Hindi India' }];
    browserSpeechProvider.speak('10,250 रुपये', { hindiVoices: voices, onEnd: ended });
    const first = synth.speak.mock.calls[0][0];
    expect(first.voice.name).toBe('Hindi India'); expect(first.rate).toBe(0.9); expect(first.text).toBe('10250 रुपये');
    browserSpeechProvider.stopSpeaking(); first.onend(); expect(ended).not.toHaveBeenCalled();
  });
  it('loads a stale draft before adopting its new revision', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, session: { id: 'cas', revision: 0 } }) })
      .mockResolvedValueOnce({ ok: false, status: 409, json: async () => ({ success: false, error: { code: 'STALE_REVISION', currentRevision: 2, message: 'Draft changed' } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, session: { id: 'cas', revision: 2, state: 'awaiting_confirmation', pendingAction: { expenses: [{ category: 'fuel', amountPaise: 20000 }], totalPaise: 20000 } } }) }));
    const { result } = renderHook(() => useVoiceSession({ autoSpeak: false }));
    await act(async () => { await result.current.submitTranscript('yes'); });
    expect(result.current.revision).toBe(2); expect(result.current.turnResult.pendingAction.totalPaise).toBe(20000);
    expect(result.current.apiError).toBe('Draft changed');
  });
  it('honors an explicitly selected Hindi playback voice', () => {
    browserSpeechProvider.speak('100 रुपये', { hindiVoices: [{ lang: 'hi-IN', name: 'Microsoft' }, { lang: 'hi-IN', name: 'Google हिन्दी' }], preferredVoiceName: 'Google हिन्दी' });
    expect(synth.speak.mock.calls[0][0].voice.name).toBe('Google हिन्दी');
  });
  it('does not play late speech after leaving a financial voice view', async () => {
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, session: { id: 'leave', revision: 0 } }) })
      .mockImplementationOnce(async () => { await gate; return { ok: true, json: async () => ({ success: true, revision: 1, responseText: '100 रुपये' }) }; }));
    const { result, unmount } = renderHook(() => useVoiceSession());
    await waitFor(() => expect(result.current.tts.hasHindiVoice).toBe(true));
    let pending;
    act(() => { pending = result.current.submitTranscript('diesel 100'); });
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    unmount();
    await act(async () => { release(); await pending; });
    expect(synth.speak).not.toHaveBeenCalled();
  });
  it('exposes network failures and discards expired session IDs for retry', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, session: { id: 'expired', revision: 0 } }) })
      .mockResolvedValueOnce({ ok: false, status: 404, json: async () => ({ success: false, error: { message: 'Session expired' } }) })
      .mockRejectedValueOnce(new Error('Network offline')));
    const { result } = renderHook(() => useVoiceSession({ autoSpeak: false }));
    await act(async () => { await result.current.submitTranscript('डीजल 3000'); });
    expect(result.current.sessionId).toBeNull(); expect(result.current.apiError).toBe('Session expired');
    await act(async () => { await result.current.submitTranscript('डीजल 3000'); });
    expect(result.current.apiError).toBe('Network offline');
  });
});
