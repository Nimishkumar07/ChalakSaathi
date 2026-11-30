import { z } from 'zod';
import mongoose from 'mongoose';
import { fail } from '../utils/http.js';

export const MAX_AUDIO_SECONDS = 12;
export const MAX_AUDIO_BYTES = 44 + 16000 * 2 * MAX_AUDIO_SECONDS;
export const MAX_TTS_CHARACTERS = 600;
// Fixed deployment-wide lifetime counter: restart/token/workspace rotation cannot
// replenish the budget. Never stores audio, text, identities or credentials.
const usageSchema = new mongoose.Schema({ _id: String, reservedPaise: { type: Number, default: 0 } }, { versionKey: false });
const Usage = mongoose.models.SpeechUsage || mongoose.model('SpeechUsage', usageSchema);
export async function reserveSpeechCost(cost, budget) {
  if (!Number.isSafeInteger(cost) || cost <= 0 || !Number.isSafeInteger(budget) || budget <= 0) throw fail(503, 'SPEECH_DISABLED', 'Enhanced speech is not enabled. Use browser speech or typing.');
  try { await Usage.updateOne({ _id: 'sarvam-lifetime' }, { $setOnInsert: { reservedPaise: 0 } }, { upsert: true }); }
  catch (e) { if (e.code !== 11000) throw e; }
  const result = await Usage.updateOne({ _id: 'sarvam-lifetime', reservedPaise: { $lte: budget - cost } }, { $inc: { reservedPaise: cost } });
  if (!result.modifiedCount) throw fail(429, 'SPEECH_BUDGET_EXHAUSTED', 'Enhanced speech budget reached. Use browser speech or typing.');
}

export function speechEnabled(config, auth, kind) {
  return config[`${kind}Provider`] === 'sarvam' && Boolean(config.sarvamApiKey) &&
    config.sarvamAllowedWorkspaces.includes(String(auth.workspaceId)) && Number.isSafeInteger(config.sarvamGlobalBudgetPaise) && config.sarvamGlobalBudgetPaise > 0;
}
export function validateWav(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 46 || buffer.length > MAX_AUDIO_BYTES ||
      buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.readUInt32LE(4) !== buffer.length - 8 ||
      buffer.toString('ascii', 8, 12) !== 'WAVE' || buffer.toString('ascii', 12, 16) !== 'fmt ' || buffer.readUInt32LE(16) !== 16 ||
      buffer.readUInt16LE(20) !== 1 || buffer.readUInt16LE(22) !== 1 || buffer.readUInt32LE(24) !== 16000 ||
      buffer.readUInt32LE(28) !== 32000 || buffer.readUInt16LE(32) !== 2 || buffer.readUInt16LE(34) !== 16 ||
      buffer.toString('ascii', 36, 40) !== 'data' || buffer.readUInt32LE(40) !== buffer.length - 44 || (buffer.length - 44) % 2) {
    throw fail(400, 'INVALID_AUDIO', 'Use a short mono 16 kHz PCM WAV recording.');
  }
  return (buffer.length - 44) / 32000;
}

async function readBoundedJSON(response, maxBytes) {
  const chunks = []; let length = 0;
  if (response.body?.getReader) {
    const reader = response.body.getReader();
    try { while (true) { const { value, done } = await reader.read(); if (done) break; length += value.byteLength; if (length > maxBytes) throw new Error('Response limit'); chunks.push(Buffer.from(value)); } }
    finally { await reader.cancel().catch(() => {}); }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  }
  const text = await response.text(); if (Buffer.byteLength(text) > maxBytes) throw new Error('Response limit'); return JSON.parse(text);
}
export async function callSarvam(kind, body, config, { fetchImpl = fetch, signal, timeoutMs = 15000 } = {}) {
  const controller = new AbortController(); const abort = () => controller.abort();
  if (signal?.aborted) abort(); else signal?.addEventListener('abort', abort, { once: true });
  let timer;
  try {
    const work = (async () => {
      const r = await fetchImpl(`https://api.sarvam.ai/${kind === 'stt' ? 'speech-to-text' : 'text-to-speech'}`, {
        method: 'POST', headers: { 'api-subscription-key': config.sarvamApiKey, ...(kind === 'tts' ? { 'Content-Type': 'application/json' } : {}) },
        body: kind === 'tts' ? JSON.stringify(body) : body, signal: controller.signal,
      });
      if (!r.ok) { void r.body?.cancel?.().catch(() => {}); throw fail(502, 'SPEECH_PROVIDER_ERROR', 'Enhanced speech is unavailable. Use browser speech or typing.'); }
      return readBoundedJSON(r, kind === 'tts' ? 1500000 : 16000);
    })();
    const cancelled = new Promise((_, reject) => {
      controller.signal.addEventListener('abort', () => reject(fail(504, 'SPEECH_TIMEOUT', 'Enhanced speech stopped or timed out. Use browser speech or typing.')), { once: true });
      if (controller.signal.aborted) reject(fail(504, 'SPEECH_TIMEOUT', 'Enhanced speech cancelled.'));
      timer = setTimeout(() => controller.abort(), timeoutMs);
    });
    return await Promise.race([work, cancelled]);
  } catch (e) {
    if (e.statusCode) throw e;
    throw fail(502, 'SPEECH_PROVIDER_ERROR', 'Enhanced speech failed. Use browser speech or typing.');
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
}

export async function transcribeAudio(buffer, config, options = {}) {
  if (config.sarvamSttModel !== 'saaras:v4' || !['transcribe', 'codemix', 'verbatim'].includes(config.sarvamSttMode) || !['hi-IN', 'en-IN'].includes(config.sarvamSttLanguage)) throw fail(503, 'SPEECH_CONFIGURATION', 'Enhanced recognition configuration is invalid.');
  validateWav(buffer);
  const form = new FormData(); form.set('file', new Blob([buffer], { type: 'audio/wav' }), 'capture.wav');
  form.set('model', config.sarvamSttModel); form.set('mode', config.sarvamSttMode); form.set('language_code', config.sarvamSttLanguage);
  const result = z.object({ transcript: z.string().trim().min(1).max(1000), language_code: z.string().nullable().optional() }).safeParse(await callSarvam('stt', form, config, options));
  if (!result.success) throw fail(502, 'SPEECH_INVALID_RESPONSE', 'No usable transcript. Repeat or type the command.');
  return { transcript: result.data.transcript, alternatives: [], provider: 'sarvam' };
}
export async function synthesizeAudio(text, config, options = {}) {
  if (config.sarvamTtsModel !== 'bulbul:v4-flash' || config.sarvamTtsLanguage !== 'hi-IN' ||
      !['aayan_hi_conversational', 'amit_hi_conversational', 'roopa_hi_conversational'].includes(config.sarvamTtsSpeaker) ||
      !Number.isFinite(config.sarvamTtsPace) || config.sarvamTtsPace < 0.5 || config.sarvamTtsPace > 2 || text.length > MAX_TTS_CHARACTERS) throw fail(503, 'SPEECH_CONFIGURATION', 'Enhanced playback configuration or response length is unsupported.');
  const body = { text, language_code: config.sarvamTtsLanguage, model: config.sarvamTtsModel, speaker: config.sarvamTtsSpeaker, pace: config.sarvamTtsPace, output_audio_codec: 'mp3', speech_sample_rate: 24000 };
  const result = z.object({ audios: z.array(z.string().min(4).max(1400000).regex(/^[A-Za-z0-9+/]+={0,2}$/)).length(1) }).safeParse(await callSarvam('tts', body, config, options));
  if (!result.success) throw fail(502, 'SPEECH_INVALID_RESPONSE', 'Enhanced audio was invalid. Use browser playback.');
  const audio = Buffer.from(result.data.audios[0], 'base64');
  if (!audio.length || audio.length > 1000000 || !(audio.subarray(0, 3).toString() === 'ID3' || audio[0] === 255 && (audio[1] & 224) === 224)) throw fail(502, 'SPEECH_INVALID_RESPONSE', 'Enhanced audio was invalid.');
  return audio;
}
