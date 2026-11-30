import express, { Router } from 'express';
import { z } from 'zod';
import config from '../config/index.js';
import { requireRole } from '../services/demoAuth.js';
import { VoiceSession } from '../models/index.js';
import { asyncRoute, parse, fail } from '../utils/http.js';
import { speechEnabled, validateWav, reserveSpeechCost, transcribeAudio, synthesizeAudio, MAX_AUDIO_BYTES, MAX_TTS_CHARACTERS } from '../services/sarvamSpeech.js';
import { hindiSpeechText } from '../voice/parsers/hindiSpeechText.js';

const synthesisSchema = z.strictObject({ sessionId: z.string().min(1).max(100), requestId: z.string().min(1).max(100), revision: z.number().int().nonnegative() });
async function assistantResponse(auth, body) {
  const session = await VoiceSession.findOne({ _id: body.sessionId, workspaceId: auth.workspaceId, driverId: auth.userId }).lean();
  if (!session) throw fail(404, 'NOT_FOUND', 'Response not found.');
  if (session.state === 'committing' || session.revision !== body.revision || new Date(session.expiresAt).getTime() <= Date.now()) throw fail(409, 'STALE_SPEECH', 'The response changed. Use the current response.');
  const response = session.replays.find(r => r.requestId === body.requestId)?.response;
  if (!response?.success || response.revision !== body.revision || typeof response.responseText !== 'string') throw fail(404, 'NOT_FOUND', 'Response not found.');
  return response.responseText;
}

// Exported factory permits injected providers/clock in tests without live quota.
export function createSpeechRouter({ settings = config, reserve = reserveSpeechCost, transcribe = transcribeAudio, synthesize = synthesizeAudio, getResponse = assistantResponse, now = Date.now } = {}) {
  const router = Router(); const windows = new Map(); let inFlight = 0;
  router.use((req, _res, next) => {
    if (!req.auth) return next(fail(401, 'UNAUTHORIZED', 'A driver session is required.'));
    try { requireRole(req.auth, 'driver'); next(); } catch (e) { next(e); }
  });
  router.get('/config', (req, res) => res.json({ success: true,
    stt: speechEnabled(settings, req.auth, 'stt') ? 'sarvam' : 'browser',
    tts: speechEnabled(settings, req.auth, 'tts') ? 'sarvam' : 'browser', maxAudioSeconds: 12,
  }));
  const guard = kind => (req, res, next) => {
    if (!speechEnabled(settings, req.auth, kind)) return next(fail(503, 'SPEECH_DISABLED', 'Enhanced speech is not enabled for this workspace. Use browser speech or typing.'));
    const time = now(); for (const [key, item] of windows) if (item.until <= time) windows.delete(key);
    const key = String(req.auth.workspaceId); const window = windows.get(key) || { count: 0, until: time + 60000 };
    if (window.count >= 12 || windows.size >= 1000 && !windows.has(key)) { res.set('Retry-After', '60'); return next(fail(429, 'SPEECH_RATE_LIMIT', 'Enhanced speech limit reached. Use browser speech or typing.')); }
    window.count++; windows.set(key, window); next();
  };
  async function bounded(req, res, work) {
    if (inFlight >= 2) throw fail(429, 'SPEECH_BUSY', 'Enhanced speech is busy. Use browser speech or typing.');
    const controller = new AbortController(); const abort = () => controller.abort();
    req.once('aborted', abort); res.once('close', abort); inFlight++;
    try { return await work(controller.signal); }
    finally { inFlight--; req.off('aborted', abort); res.off('close', abort); }
  }
  router.post('/transcribe', guard('stt'), express.raw({ type: 'audio/wav', limit: MAX_AUDIO_BYTES }), asyncRoute(async (req, res) => {
    if (req.headers['content-type']?.split(';')[0] !== 'audio/wav') throw fail(415, 'AUDIO_TYPE', 'Only PCM WAV uploads are accepted.');
    const seconds = validateWav(req.body);
    const result = await bounded(req, res, async signal => {
      // Conservative reservation:2 paise/started second, not a bill/refund.
      await reserve(Math.ceil(seconds) * 2, settings.sarvamGlobalBudgetPaise);
      return transcribe(req.body, settings, { signal });
    });
    res.set('Cache-Control', 'no-store').json({ success: true, ...result });
  }));
  router.post('/synthesize', guard('tts'), asyncRoute(async (req, res) => {
    const body = parse(synthesisSchema, req.body); // No arbitrary text is accepted.
    const text = hindiSpeechText(await getResponse(req.auth, body));
    if (!text.length || text.length > MAX_TTS_CHARACTERS) throw fail(400, 'SPEECH_TEXT_LIMIT', 'Use browser playback for long responses.');
    const audio = await bounded(req, res, async signal => {
      // Conservative1 paise/character; all requests count, including failures.
      await reserve(text.length, settings.sarvamGlobalBudgetPaise);
      return synthesize(text, settings, { signal });
    });
    res.set({ 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }).send(audio);
  }));
  return router;
}
export default createSpeechRouter();
