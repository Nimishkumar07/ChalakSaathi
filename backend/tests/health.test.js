import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';

describe('GET /api/v1/health', () => {
  it('returns 200 with status ok when database is connected', async () => {
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);

    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      success: true,
      status: 'ok',
      db: 'connected',
    });
    expect(res.body.timestamp).toBeDefined();

    vi.restoreAllMocks();
  });

  it('returns 503 with status degraded when database is disconnected', async () => {
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(0);

    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({
      success: true,
      status: 'degraded',
      db: 'disconnected',
    });

    vi.restoreAllMocks();
  });

  it('returns correct JSON shape with all required fields', async () => {
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);

    const res = await request(app).get('/api/v1/health');

    expect(res.headers['content-type']).toMatch(/json/);
    expect(res.body).toHaveProperty('success');
    expect(res.body).toHaveProperty('status');
    expect(res.body).toHaveProperty('db');
    expect(res.body).toHaveProperty('timestamp');

    vi.restoreAllMocks();
  });

  it('returns valid ISO timestamp', async () => {
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);

    const res = await request(app).get('/api/v1/health');
    const parsed = new Date(res.body.timestamp);

    expect(parsed.toISOString()).toBe(res.body.timestamp);

    vi.restoreAllMocks();
  });
});

describe('Error handling', () => {
  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/v1/nonexistent');

    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({
      success: false,
      error: {
        code: 'NOT_FOUND',
      },
    });
    expect(res.body.error.message).toContain('/api/v1/nonexistent');
  });

  it('returns 404 for root path', async () => {
    const res = await request(app).get('/');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});
