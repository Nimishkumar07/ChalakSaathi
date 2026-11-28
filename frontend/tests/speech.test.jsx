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
