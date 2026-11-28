import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { createSessionState, processConversationTurn, SESSION_STATES } from '../src/voice/conversationEngine.js';
import { parseWithGemini } from '../src/voice/providers/geminiProvider.js';
import { routeVoiceTranscript } from '../src/voice/providers/providerRouter.js';

describe('Conversation Engine State Machine', () => {
  it('handles multi-expense -> multi-turn correction -> cancel', async () => {
    const session = createSessionState();

    // Turn 1: Add expenses
    const t1 = await processConversationTurn(session, {
      transcript: 'डीजल में 4500 और पंचर में 350 लगे',
      requestId: 'req-1',
      revision: 0,
    });
    expect(t1.ok).toBe(true);
    expect(t1.result.state).toBe(SESSION_STATES.AWAITING_CONFIRMATION);
    expect(t1.result.revision).toBe(1);
    expect(t1.result.pendingAction.totalPaise).toBe(485000);

    // Turn 2: Correction
    const t2 = await processConversationTurn(session, {
      transcript: 'नहीं डीजल 4200 था',
      requestId: 'req-2',
      revision: 1,
    });
    expect(t2.ok).toBe(true);
    expect(t2.result.state).toBe(SESSION_STATES.AWAITING_CONFIRMATION);
    expect(t2.result.revision).toBe(2);
    expect(t2.result.pendingAction.totalPaise).toBe(455000);

    // Turn 3: Cancel
    const t3 = await processConversationTurn(session, {
      transcript: 'रद्द करो',
      requestId: 'req-3',
      revision: 2,
    });
    expect(t3.ok).toBe(true);
    expect(t3.result.state).toBe(SESSION_STATES.CANCELLED);
    expect(t3.result.pendingAction).toBeNull();
  });

  it('completes clarification flow across two turns', async () => {
    const session = createSessionState();

    const t1 = await processConversationTurn(session, {
      transcript: 'डीजल में लगे',
      requestId: 'c-1',
      revision: 0,
    });
    expect(t1.result.state).toBe(SESSION_STATES.CLARIFYING);
    expect(t1.result.clarificationContext).toMatchObject({ field: 'amount', category: 'fuel' });

    const t2 = await processConversationTurn(session, {
      transcript: 'डेढ़ हजार रुपए',
      requestId: 'c-2',
      revision: 1,
    });
    expect(t2.result.state).toBe(SESSION_STATES.AWAITING_CONFIRMATION);
    expect(t2.result.pendingAction.totalPaise).toBe(150000);
  });

  it('rejects confirmation when no pending action exists', async () => {
    const session = createSessionState();
    const res = await processConversationTurn(session, {
      transcript: 'हां सेव कर दो',
      requestId: 'conf-idle',
      revision: 0,
    });
    expect(res.result.state).toBe(SESSION_STATES.IDLE);
    expect(res.result.validationError).toBeDefined();
  });

  it('never reports expense as saved without a real persistence executor', async () => {
    const session = createSessionState();
    await processConversationTurn(session, {
      transcript: 'डीजल में ₹3000 लगे',
      requestId: 'dry-1',
      revision: 0,
    });

    const confirmRes = await processConversationTurn(session, {
      transcript: 'हां सेव कर दो',
      requestId: 'dry-2',
      revision: 1,
    });
    expect(confirmRes.result.persistenceSkipped).toBe(true);
    expect(confirmRes.result.savedBatchId).toBeUndefined();
    expect(confirmRes.result.state).not.toBe(SESSION_STATES.COMPLETED);
  });

  it('preserves draft when injected persistence executor fails, and completes when it succeeds', async () => {
    const session = createSessionState();
    await processConversationTurn(session, {
      transcript: 'डीजल में ₹3000 लगे',
      requestId: 'exec-1',
      revision: 0,
    });

    // Failing executor
    const failRes = await processConversationTurn(
      session,
      { transcript: 'हां सेव कर दो', requestId: 'exec-2', revision: 1 },
      { actionExecutor: { commitExpenses: async () => ({ success: false, error: 'DB down' }) } }
    );
    expect(failRes.result.state).toBe(SESSION_STATES.AWAITING_CONFIRMATION);
    expect(failRes.result.pendingAction.totalPaise).toBe(300000);

    // Succeeding executor
    const okRes = await processConversationTurn(
      session,
      { transcript: 'हां सेव कर दो', requestId: 'exec-3', revision: 1 },
      { actionExecutor: { commitExpenses: async () => ({ success: true, batchId: 'batch-123' }) } }
    );
    expect(okRes.result.state).toBe(SESSION_STATES.COMPLETED);
    expect(okRes.result.savedBatchId).toBe('batch-123');
    expect(okRes.result.pendingAction).toBeNull();
  });

  it('rejects stale revision with 409', async () => {
    const session = createSessionState();
    await processConversationTurn(session, {
      transcript: 'डीजल में ₹3000 लगे',
      requestId: 'rev-1',
      revision: 0,
    });

    const stale = await processConversationTurn(session, {
      transcript: 'हां सेव कर दो',
      requestId: 'rev-2',
      revision: 0, // stale! current is 1
    });
    expect(stale.ok).toBe(false);
    expect(stale.statusCode).toBe(409);
    expect(stale.error.code).toBe('STALE_REVISION');
  });
});

describe('Gemini Provider & Routing (Mocked)', () => {
  it('returns GEMINI_UNAVAILABLE in keyless mode without crashing', async () => {
    const res = await parseWithGemini('कुछ अजीब बोल दिया');
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe('GEMINI_UNAVAILABLE');
  });

  it('rejects invalid JSON and schema-invalid output from mocked Gemini', async () => {
    const badJsonClient = {
      models: { generateContent: async () => ({ text: 'not-json' }) },
    };
    const r1 = await parseWithGemini('test', {}, { client: badJsonClient });
    expect(r1.ok).toBe(false);
    expect(r1.errorCode).toBe('GEMINI_INVALID_JSON');

    const badSchemaClient = {
      models: {
        generateContent: async () => ({
          text: JSON.stringify({ intent: 'ADD_EXPENSE', expenses: [{ category: 'fuel', amountPaise: -50 }] }),
        }),
      },
    };
    const r2 = await parseWithGemini('test', {}, { client: badSchemaClient });
    expect(r2.ok).toBe(false);
    expect(r2.errorCode).toBe('GEMINI_SCHEMA_ERROR');
  });

  it('routes unknown transcripts to mocked Gemini and accepts valid structured output', async () => {
    const goodClient = {
      models: {
        generateContent: async () => ({
          text: JSON.stringify({
            intent: 'ADD_EXPENSE',
            expenses: [{ category: 'toll', amountPaise: 15000, description: 'highway naka' }],
          }),
        }),
      },
    };

    const routed = await routeVoiceTranscript(
      'कृपया खर्च जोड़िए और toll 150',
      {},
      { geminiClient: goodClient }
    );
    expect(routed.provider).toBe('gemini');
    expect(routed.intentData.intent).toBe('ADD_EXPENSE');
    expect(routed.intentData.expenses[0].amountPaise).toBe(15000);
  });

  it('handles unknown commands cleanly in keyless mode', async () => {
    const routed = await routeVoiceTranscript('आज मौसम बहुत अच्छा है');
    expect(routed.provider).toBe('rules');
    expect(routed.intentData.intent).toBe('UNKNOWN');
  });
});

describe('Diagnostic HTTP API (/api/v1/diagnostics/voice-engine)', () => {
  it('creates a session, processes a turn, and enforces stale revision', async () => {
    const createRes = await request(app).post('/api/v1/diagnostics/voice-engine/sessions');
    expect(createRes.status).toBe(201);
    const sid = createRes.body.session.id;

    const turn1 = await request(app)
      .post(`/api/v1/diagnostics/voice-engine/sessions/${sid}/turn`)
      .send({
        transcript: 'डीजल में 3000 पंचर में 400 नहीं 450 और खाने में ₹200 लगे',
        revision: 0,
        requestId: 'http-turn',
      });

    expect(turn1.status).toBe(200);
    expect(turn1.body.state).toBe('awaiting_confirmation');
    expect(turn1.body.pendingAction.totalPaise).toBe(365000);

    const staleTurn = await request(app)
      .post(`/api/v1/diagnostics/voice-engine/sessions/${sid}/turn`)
      .send({
        transcript: 'हां सेव कर दो',
        revision: 0,
        requestId: 'http-stale',
      });
    expect(staleTurn.status).toBe(409);
    expect(staleTurn.body.error.code).toBe('STALE_REVISION');
  });
});
