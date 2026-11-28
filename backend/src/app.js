import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import config from './config/index.js';
import healthRouter from './routes/health.js';
import financialRouter from './routes/financial.js';
import voiceDiagnosticRouter from './routes/voiceDiagnostic.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

const app = express();

// Trust the Nginx reverse proxy (1 hop) for accurate client IP & rate limiting
app.set('trust proxy', 1);

// --------------- Security & parsing ---------------
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// --------------- Logging ---------------
if (config.nodeEnv !== 'test') {
  app.use(morgan(config.nodeEnv === 'production' ? 'combined' : 'dev'));
}

// --------------- Rate limiting ---------------
const limiter = rateLimit({
  skip: () => config.nodeEnv === 'test',
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { code: 'RATE_LIMITED', message: 'Too many requests, please try again later' },
  },
});
app.use(limiter);

// --------------- Routes ---------------
app.use('/api/v1', healthRouter);
app.use('/api/v1/diagnostics/voice-engine', voiceDiagnosticRouter);
app.use('/api/v1', financialRouter);

// --------------- Error handling ---------------
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
