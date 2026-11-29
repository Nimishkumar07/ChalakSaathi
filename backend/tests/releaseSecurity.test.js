import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import app from '../src/app.js';
import { allowedOrigin, demoCreationLimiter } from '../src/middleware/demoSecurity.js';
import { routeVoiceTranscript } from '../src/voice/providers/providerRouter.js';

describe('M5 public prototype boundaries', () => {
  it('accepts CLI and same-host browser requests, rejects foreign and opaque origins', () => {
    const check = origin => allowedOrigin({ headers: { host: 'localhost:3005', ...(origin ? { origin } : {}) } });
    expect(check()).toBe(true); expect(check('http://localhost:3005')).toBe(true);
    for (const origin of ['http://evil.example', 'http://localhost:3000', 'null', 'file://localhost:3005']) expect(check(origin)).toBe(false);
  });
  it('rejects cross-origin API requests before any workspace can be created', async () => {
    const res = await request(app).post('/api/v1/auth/demo').set('Origin', 'https://evil.example').send({ role: 'driver' });
    expect(res.status).toBe(403); expect(res.body.error.code).toBe('ORIGIN_NOT_ALLOWED');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
  it('returns sanitized JSON for malformed and oversized bodies', async () => {
    const bad = await request(app).post('/api/v1/auth/demo').type('json').send('{"secret":"SYNTHETIC_DO_NOT_REFLECT"');
    expect(bad.status).toBe(400); expect(bad.body.error.code).toBe('INVALID_JSON');
    expect(JSON.stringify(bad.body)).not.toContain('SYNTHETIC_DO_NOT_REFLECT');
    const big = await request(app).post('/api/v1/auth/demo').send({ data: 'x'.repeat(17000) });
    expect(big.status).toBe(413); expect(big.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
  it('limits anonymous demo creation independently of general requests', async () => {
    const isolated = express(); isolated.post('/demo', demoCreationLimiter({ max: 2, skip: () => false }), (_req, res) => res.json({ success: true }));
    expect((await request(isolated).post('/demo')).status).toBe(200);
    expect((await request(isolated).post('/demo')).status).toBe(200);
    const third = await request(isolated).post('/demo');
    expect(third.status).toBe(429); expect(third.body.error.code).toBe('DEMO_CREATION_LIMIT');
  });
  it('cannot use Gemini when anonymous diagnostic routing disables it', async () => {
    const client = { models: { generateContent: () => { throw new Error('Must not call paid provider'); } } };
    const parsed = await routeVoiceTranscript('something unfamiliar', {}, { allowGemini: false, forceGemini: true, geminiClient: client });
    expect(parsed.provider).toBe('rules'); expect(parsed.intentData.intent).toBe('UNKNOWN');
  });
});
