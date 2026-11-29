import rateLimit from 'express-rate-limit';
import config from '../config/index.js';

// Browser requests stay same-origin through Nginx/Vite. CLI clients may omit Origin.
export function allowedOrigin(req) {
  const value = req.headers.origin;
  if (!value) return true;
  try {
    const origin = new URL(value);
    return ['http:', 'https:'].includes(origin.protocol) && origin.host === req.headers.host;
  } catch { return false; }
}

export function sameOriginOnly(req, res, next) {
  if (allowedOrigin(req)) return next();
  res.status(403).json({ success: false, error: { code: 'ORIGIN_NOT_ALLOWED', message: 'Use the application from its own origin.' } });
}

export function demoCreationLimiter({ max = 30, windowMs = 15 * 60000, skip = req => config.nodeEnv === 'test' || Boolean(req.headers.authorization) } = {}) {
  return rateLimit({ windowMs, max, skip, standardHeaders: true, legacyHeaders: false,
    message: { success: false, error: { code: 'DEMO_CREATION_LIMIT', message: 'Too many new demo workspaces. Continue an existing session or retry later.' } },
  });
}
