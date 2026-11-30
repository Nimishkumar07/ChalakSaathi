import { describe, it, expect, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import config from '../src/config/index.js';
import { createSpeechRouter } from '../src/routes/speech.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { validateWav, MAX_AUDIO_BYTES, transcribeAudio, synthesizeAudio, callSarvam, speechEnabled } from '../src/services/sarvamSpeech.js';
import { hindiSpeechText, numberToHindi } from '../src/voice/parsers/hindiSpeechText.js';
import { normalizeTranscript } from '../src/voice/parsers/transcriptNormalizer.js';
import { createSessionState, processConversationTurn } from '../src/voice/conversationEngine.js';

export function wav(seconds = 1) {
  const b = Buffer.alloc(44 + 32000 * seconds); b.write('RIFF'); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(16000, 24); b.writeUInt32LE(32000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(b.length - 44, 40); return b;
}
const settings = { ...config, sttProvider: 'sarvam', ttsProvider: 'sarvam', sarvamApiKey: 'injected-test-key-not-live', sarvamGlobalBudgetPaise: 1000, sarvamAllowedWorkspaces: ['private-test'] };
const turn = (s, transcript, alternatives = []) => processConversationTurn(s, { transcript, alternatives, revision: s.revision, requestId: crypto.randomUUID() }, { routerOptions: { allowGemini: false } });
const response = data => new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });
function harness(overrides = {}, identity = { workspaceId: 'private-test', role: 'driver' }) {
  const reserve = vi.fn().mockResolvedValue(), transcribe = vi.fn().mockResolvedValue({ transcript: 'डीजल 3000' }), synthesize = vi.fn().mockResolvedValue(Buffer.from('ID3mock'));
  const getResponse = vi.fn().mockResolvedValue('पंचर 450। कुल 3750 रुपये। सेव कर दूँ?');
  const app = express(); app.use(express.json()); app.use((req, _res, next) => { req.auth = identity; next(); });
  app.use(createSpeechRouter({ settings, reserve, transcribe, synthesize, getResponse, ...overrides })); app.use(errorHandler);
  return { app, reserve, transcribe, synthesize, getResponse };
}

describe('M5.3 contextual recovery: text fixtures, not acoustic observations', () => {
  it.each(['आरएस 400', 'आर एस 400', 'Rs. 400', 'INR 400', '₹400'])('normalizes safe currency %s without changing money', text => expect(normalizeTranscript(text)).toBe('400'));
  it('keeps the original maintenance question through repeated amount-only conflicts', async () => {
    const s = createSessionState(); await turn(s, 'पंचर बनाने में 450 लगे', ['पंचर बनाने में 400 लगे']);
    await turn(s, 'आरएस 400', ['450']); expect(s.clarificationContext).toMatchObject({ category: 'maintenance', field: 'amount', queue: [] });
    await turn(s, '400'); expect(s.clarificationContext).toBeNull(); expect(s.pendingAction.expenses).toMatchObject([{ category: 'maintenance', amountPaise: 40000 }]);
    const negative = createSessionState(); await turn(negative, 'पंचर 430 सौ'); await turn(negative, 'नहीं 400', ['450']);
    expect(negative.clarificationContext.operation).toBeUndefined(); await turn(negative, '400');
    expect(negative.clarificationContext).toBeNull(); expect(negative.pendingAction.totalPaise).toBe(40000);
  });
  it('retains an existing correction target, deferred items and independent draft rows', async () => {
    const s = createSessionState(); await turn(s, 'डीजल 3000 और पंचर 200');
    const target = s.pendingAction.expenses[1].id;
    await turn(s, 'नहीं पंचर 450 था', ['नहीं पंचर 400 था']);
    await turn(s, 'आर एस 400', ['450']); expect(s.clarificationContext).toMatchObject({ operation: 'correction', targetItemId: target });
    await turn(s, '400'); expect(s.clarificationContext).toBeNull(); expect(s.pendingAction.expenses).toHaveLength(2); expect(s.pendingAction.totalPaise).toBe(340000); expect(s.pendingAction.expenses[1].id).toBe(target);
    const mixed = createSessionState(); await turn(mixed, 'डीजल 3000'); await turn(mixed, 'पंचर 450 और खाना 200', ['पंचर 400']);
    await turn(mixed, 'आरएस 400', ['450']); await turn(mixed, '400'); expect(mixed.clarificationContext).toBeNull(); expect(mixed.pendingAction.totalPaise).toBe(360000); expect(mixed.pendingAction.expenses).toHaveLength(3);
  });
  it('still asks on malformed money, no control guess and no fuzzy repair', async () => {
    const s = createSessionState(); await turn(s, 'पंचर 430 सौ'); await turn(s, 'आरएस 4.500');
    expect(s.pendingAction).toBeNull(); expect(s.clarificationContext.category).toBe('maintenance'); await turn(s, 'हां'); expect(s.pendingAction).toBeNull();
    await turn(s, '450'); expect(s.pendingAction.totalPaise).toBe(45000);
  });
});

describe('Sarvam providers: injected HTTP only, no live key or audio claim', () => {
  it.each(['transcribe', 'codemix', 'verbatim'])('uses documented saaras:v4 multipart contract in %s', async mode => {
    const fetchImpl = vi.fn().mockResolvedValue(response({ transcript: 'पंचर 450', language_code: 'hi-IN' }));
    const result = await transcribeAudio(wav(), { ...settings, sarvamSttMode: mode }, { fetchImpl });
    expect(result).toMatchObject({ transcript: 'पंचर 450', alternatives: [] });
    const [url, options] = fetchImpl.mock.calls[0]; expect(url).toBe('https://api.sarvam.ai/speech-to-text'); expect(options.body.get('model')).toBe('saaras:v4'); expect(options.body.get('mode')).toBe(mode); expect(options.body.get('file').type).toBe('audio/wav');
  });
  it('rejects corrupt/disguised/oversized audio and duration before provider access', () => {
    expect(validateWav(wav(12))).toBe(12);
    for (const b of [Buffer.from('not audio'), Buffer.alloc(MAX_AUDIO_BYTES + 1), wav(13), Buffer.from(wav()).fill(0, 20, 24)]) expect(() => validateWav(b)).toThrow();
  });
  it('bounds provider/body timeout and cancellation even when fetch never settles', async () => {
    await expect(callSarvam('tts', {}, settings, { fetchImpl: () => new Promise(() => {}), timeoutMs: 5 })).rejects.toMatchObject({ code: 'SPEECH_TIMEOUT' });
    const controller = new AbortController(); controller.abort();
    await expect(callSarvam('stt', {}, settings, { fetchImpl: () => new Promise(() => {}), signal: controller.signal })).rejects.toMatchObject({ code: 'SPEECH_TIMEOUT' });
    await expect(callSarvam('tts', {}, settings, { fetchImpl: async () => ({ ok: true, text: () => new Promise(() => {}) }), timeoutMs: 5 })).rejects.toMatchObject({ code: 'SPEECH_TIMEOUT' });
  });
  it.each([402, 403, 429, 503])('sanitizes provider failure %s', async status => {
    await expect(transcribeAudio(wav(), settings, { fetchImpl: async () => ({ ok: false, status }) })).rejects.toMatchObject({ code: 'SPEECH_PROVIDER_ERROR' });
  });
  it('rejects empty, malformed or overlong transcript without submitting a turn', async () => {
    for (const data of [{ transcript: '' }, { transcript: 400 }, { transcript: 'a'.repeat(1001) }]) await expect(transcribeAudio(wav(), settings, { fetchImpl: async () => response(data) })).rejects.toMatchObject({ code: 'SPEECH_INVALID_RESPONSE' });
  });
  it('uses an official Hindi speaker, MP3 codec and bounded pace', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(response({ audios: [Buffer.from('ID3injected').toString('base64')] }));
    expect((await synthesizeAudio('कुल तीन हजार रुपये।', settings, { fetchImpl })).subarray(0, 3).toString()).toBe('ID3');
    expect(JSON.parse(fetchImpl.mock.calls[0][1].body)).toMatchObject({ model: 'bulbul:v4-flash', speaker: 'aayan_hi_conversational', output_audio_codec: 'mp3', pace: 0.95, language_code: 'hi-IN' });
    await expect(synthesizeAudio('test', { ...settings, sarvamTtsSpeaker: 'invented' }, { fetchImpl })).rejects.toMatchObject({ code: 'SPEECH_CONFIGURATION' });
  });
  it('rejects invalid binary audio rather than pretending playback succeeded', async () => {
    await expect(synthesizeAudio('test', settings, { fetchImpl: async () => response({ audios: [Buffer.from('not mp3').toString('base64')] }) })).rejects.toMatchObject({ code: 'SPEECH_INVALID_RESPONSE' });
  });
  it('formats Hindi money deterministically, including paise and negative balances', () => {
    expect(numberToHindi(11250)).toBe('ग्यारह हजार दो सौ पचास');
    expect(hindiSpeechText('मरम्मत/पंचर 450। कुल 3750 रुपये।')).toBe('पंचर चार सौ पचास। कुल तीन हजार सात सौ पचास रुपये।');
    expect(hindiSpeechText('बाकी -125.50 रुपये')).toBe('बाकी माइनस एक सौ पच्चीस रुपये और पचास पैसे');
    expect(numberToHindi(0)).toBe('शून्य'); expect(() => numberToHindi(1.5)).toThrow();
  });
});

describe('Authenticated, bounded speech endpoints', () => {
  it.each([null, { role: 'owner', workspaceId: 'private-test' }])('denies anonymous/owner access before audio allocation', async identity => {
    const h = harness({}, identity); expect((await request(h.app).post('/transcribe').type('audio/wav').send(wav())).status).toBe(identity ? 403 : 401); expect(h.reserve).not.toHaveBeenCalled();
  });
  it('keeps keyless, missing-key, unapproved workspace and zero-budget modes disabled', async () => {
    for (const extra of [{ sttProvider: 'browser' }, { sarvamApiKey: '' }, { sarvamAllowedWorkspaces: [] }, { sarvamGlobalBudgetPaise: 0 }]) {
      const h = harness({ settings: { ...settings, ...extra } }); expect((await request(h.app).post('/transcribe').type('audio/wav').send(wav())).status).toBe(503); expect(h.transcribe).not.toHaveBeenCalled();
    }
    expect(speechEnabled(settings, { workspaceId: 'foreign' }, 'tts')).toBe(false);
  });
  it('rejects MIME/header/size fraud before reserving paid usage', async () => {
    const h = harness(); expect((await request(h.app).post('/transcribe').type('audio/webm').send(Buffer.from('fake'))).status).toBe(415);
    expect((await request(h.app).post('/transcribe').type('audio/wav').send(Buffer.from('fake'))).status).toBe(400);
    expect((await request(h.app).post('/transcribe').type('audio/wav').send(Buffer.alloc(MAX_AUDIO_BYTES + 1))).status).toBe(413); expect(h.reserve).not.toHaveBeenCalled();
  });
  it('transcribes only after budget reservation and enforces per-workspace rate limits', async () => {
    const h = harness(); for (let i = 0; i < 12; i++) expect((await request(h.app).post('/transcribe').type('audio/wav').send(wav())).status).toBe(200);
    expect(h.reserve).toHaveBeenCalledWith(2, 1000); expect((await request(h.app).post('/transcribe').type('audio/wav').send(wav())).status).toBe(429); expect(h.transcribe).toHaveBeenCalledTimes(12);
  });
  it('fails closed when global budget is exhausted, without contacting the provider', async () => {
    const reserve = vi.fn().mockRejectedValue(Object.assign(new Error('Budget'), { statusCode: 429, code: 'SPEECH_BUDGET_EXHAUSTED' })); const h = harness({ reserve });
    expect((await request(h.app).post('/transcribe').type('audio/wav').send(wav())).status).toBe(429); expect(h.transcribe).not.toHaveBeenCalled();
  });
  it('bounds concurrent paid work before a third reservation/provider request', async () => {
    const releases = [], transcribe = vi.fn(() => new Promise(resolve => releases.push(resolve)));
    const h = harness({ transcribe });
    const first = request(h.app).post('/transcribe').type('audio/wav').send(wav()).then(r => r);
    const second = request(h.app).post('/transcribe').type('audio/wav').send(wav()).then(r => r);
    try {
      for (let i = 0; i < 100 && releases.length < 2; i++) await new Promise(resolve => setTimeout(resolve, 5));
      expect(releases).toHaveLength(2);
      expect((await request(h.app).post('/transcribe').type('audio/wav').send(wav())).status).toBe(429);
      expect(h.reserve).toHaveBeenCalledTimes(2);
    } finally { releases.forEach(resolve => resolve({ transcript: 'डीजल 3000' })); }
    expect((await first).status).toBe(200); expect((await second).status).toBe(200);
  });
  it('takes only response references and synthesizes server text with no-store headers', async () => {
    const h = harness(); const body = { sessionId: 'session', requestId: 'turn', revision: 1 };
    expect((await request(h.app).post('/synthesize').send({ ...body, text: 'arbitrary text' })).status).toBe(400); expect(h.getResponse).not.toHaveBeenCalled();
    const r = await request(h.app).post('/synthesize').send(body); expect(r.status).toBe(200); expect(r.headers['cache-control']).toBe('no-store'); expect(r.headers['content-type']).toContain('audio/mpeg');
    expect(h.synthesize.mock.calls[0][0]).toContain('तीन हजार सात सौ पचास');
  });
});
