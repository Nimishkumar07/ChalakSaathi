import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import config from './config/index.js';
import healthRouter from './routes/health.js';
import financialRouter from './routes/financial.js';
import voiceDiagnosticRouter from './routes/voiceDiagnostic.js';
import speechRouter from './routes/speech.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';
import { sameOriginOnly, demoCreationLimiter } from './middleware/demoSecurity.js';
import { authenticate } from './services/demoAuth.js';
import { publicLimit, authenticatedLimit } from './middleware/requestLimits.js';

const app = express();

// Trust the Nginx reverse proxy (1 hop) for accurate client IP & rate limiting
app.set('trust proxy', 1);

// --------------- Security & parsing ---------------
app.use(helmet());
app.use(sameOriginOnly);
app.use(cors({ origin: true }));
app.use(express.json({ limit: '16kb' }));

// --------------- Logging ---------------
if (config.nodeEnv !== 'test') {
  morgan.token('safe-route', req => req.route?.path || 'unmatched');
  app.use(morgan(':method :safe-route :status :response-time ms'));
}

// --------------- Rate limiting ---------------
app.use(async (req, _res, next) => {
  if (req.headers.authorization) {
    try { req.auth = await authenticate(req.headers.authorization); }
    catch (error) { req.authError = error; }
  }
  next();
});
// Invalid bearer strings still consume the anonymous IP bucket; only verified
// identities receive separate workspace/user limits. Token rotation cannot reset them.
app.use(publicLimit);
app.use((req, _res, next) => next(req.authError));
app.use(authenticatedLimit);
app.post('/api/v1/auth/demo', demoCreationLimiter());

// --------------- Routes ---------------
app.use('/api/v1', healthRouter);
app.use('/api/v1/diagnostics/voice-engine', voiceDiagnosticRouter);
app.use('/api/v1/speech', speechRouter);
app.use('/api/v1', financialRouter);

// --------------- Error handling ---------------
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
