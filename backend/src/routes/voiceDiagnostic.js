import { Router } from 'express';
import { z } from 'zod';
import { createSessionState, processConversationTurn } from '../voice/conversationEngine.js';

const router = Router();

/**
 * In-memory session store for M1 diagnostic testing only.
 * Actual persistent VoiceSession & ExpenseBatch models belong to M2.
 */
const diagnosticSessions = new Map();

// Bound the ephemeral store and enforce expiry even on reads.
router.use((_req, res, next) => {
  for (const [id, session] of diagnosticSessions) {
    if (Date.parse(session.expiresAt) <= Date.now()) diagnosticSessions.delete(id);
  }
  next();
});

const TurnRequestSchema = z.strictObject({
  transcript: z.string().trim().min(1, 'Transcript is required').max(1000, 'Transcript too long'),
  alternatives: z.array(z.string().trim().min(1).max(1000)).max(2).optional(),
  language: z.enum(['hi-IN', 'en-IN']).optional().default('hi-IN'),
  requestId: z.string().trim().min(1).max(100),
  revision: z.number().int().nonnegative(),
});

/**
 * POST /api/v1/diagnostics/voice-engine/sessions
 * Creates a temporary M1 diagnostic voice session.
 */
router.post('/sessions', (_req, res) => {
  if (diagnosticSessions.size >= 1000) return res.status(503).json({ success: false, error: { code: 'CAPACITY_REACHED', message: 'Diagnostic session capacity reached. Retry later.' } });
  const session = createSessionState();
  diagnosticSessions.set(session.id, session);

  res.status(201).json({
    success: true,
    session: {
      id: session.id,
      state: session.state,
      revision: session.revision,
      expiresAt: session.expiresAt,
    },
  });
});

/**
 * GET /api/v1/diagnostics/voice-engine/sessions/:id
 * Returns current diagnostic session state.
 */
router.get('/sessions/:id', (req, res) => {
  const session = diagnosticSessions.get(req.params.id);
  if (!session) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Diagnostic voice session not found' },
    });
  }

  return res.json({
    success: true,
    session,
  });
});

/**
 * POST /api/v1/diagnostics/voice-engine/sessions/:id/turn
 * Runs a transcript through the real normalizer, provider router, Zod validator, and conversation engine.
 * Does NOT persist expenses to MongoDB (M1 diagnostic mode).
 */
router.post('/sessions/:id/turn', async (req, res, next) => {
  try {
    const session = diagnosticSessions.get(req.params.id);
    if (!session) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Diagnostic voice session not found' },
      });
    }

    const parsed = TurnRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues.map((i) => i.message).join('; '),
        },
      });
    }

    const turnResult = await processConversationTurn(session, {
      transcript: parsed.data.transcript,
      alternatives: parsed.data.alternatives,
      language: parsed.data.language,
      requestId: parsed.data.requestId,
      revision: parsed.data.revision,
    }, { routerOptions: { allowGemini: false } });

    if (!turnResult.ok) {
      return res.status(turnResult.statusCode).json({
        success: false,
        error: turnResult.error,
      });
    }

    return res.json(turnResult.result);
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/v1/diagnostics/voice-engine/sessions/:id
 * Resets/deletes a diagnostic session.
 */
router.delete('/sessions/:id', (req, res) => {
  diagnosticSessions.delete(req.params.id);
  res.json({ success: true });
});

export default router;
