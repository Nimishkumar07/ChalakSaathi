import { Router } from 'express';
import mongoose from 'mongoose';

const router = Router();

/**
 * GET /api/v1/health
 * Returns 200 when DB is connected, 503 otherwise.
 */
router.get('/health', (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;

  res.status(dbReady ? 200 : 503).json({
    success: true,
    status: dbReady ? 'ok' : 'degraded',
    db: dbReady ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
});

export default router;
