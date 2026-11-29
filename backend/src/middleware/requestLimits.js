import rateLimit from 'express-rate-limit';
import config from '../config/index.js';

const identity = req => `${req.auth.workspaceId}:${req.auth.role}:${req.auth.userId}`;
export function requestLimit(policy, { max, windowMs = 60000, authenticated = true, skip = () => config.nodeEnv === 'test' } = {}) {
  return rateLimit({ windowMs, max, standardHeaders: true, legacyHeaders: false,
    skip: req => skip(req) || (authenticated && !req.auth),
    ...(authenticated ? { keyGenerator: identity } : {}),
    handler: (req, res) => {
      const retryAfterSeconds = Math.max(1, Math.ceil((req.rateLimit.resetTime.getTime() - Date.now()) / 1000));
      res.set('Retry-After', String(retryAfterSeconds));
      res.set('X-RateLimit-Policy', policy);
      res.status(429).json({ success: false, error: { code: 'RATE_LIMITED', policy, retryAfterSeconds,
        message: 'अभी थोड़ी ज़्यादा रिक्वेस्ट हो गई हैं। कुछ सेकंड बाद फिर कोशिश करें। आपका हिसाब सुरक्षित है।' } });
    },
  });
}
export const publicLimit = requestLimit('public', { authenticated: false, max: 200, windowMs: 15 * 60000,
  skip: req => config.nodeEnv === 'test' || Boolean(req.auth) });
export const authenticatedLimit = requestLimit('authenticated', { max: 600 });
export const readLimit = requestLimit('reads', { max: 240 });
export const voiceLimit = requestLimit('voice-turns', { max: 60 });
export const sessionLimit = requestLimit('voice-sessions', { max: 20 });
export const roleLimit = requestLimit('role-switch', { max: 20 });
