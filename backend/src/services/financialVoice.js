import crypto from 'node:crypto';
import { VoiceSession } from '../models/index.js';
import { createSessionState, processConversationTurn, formatPaiseAsRupees } from '../voice/conversationEngine.js';
import { authorizedTrip, canonicalPayload, commitExpenses, executeFinancialQuery, findCommitted } from './expenses.js';
import { requireRole } from './demoAuth.js';
import { fail } from '../utils/http.js';
import { notifyExpenseCreated } from '../socket/financialEvents.js';

const TTL = 15 * 60000;
const LEASE = 30000;
const scope = auth => ({ workspaceId: auth.workspaceId, driverId: auth.userId });
const fingerprint = input => crypto.createHash('sha256').update(JSON.stringify({ transcript: input.transcript, language: input.language, revision: input.revision, ...(input.alternatives?.length ? { alternatives: input.alternatives } : {}) })).digest('hex');
const expiry = () => ({ expiresAt: new Date(Date.now() + TTL), purgeAt: new Date(Date.now() + TTL + 86400000) });
export function sessionView(s) {
  return { id: s._id, savedBatchId: s.savedBatchId ? String(s.savedBatchId) : undefined, state: s.state, revision: s.revision, commitId: s.commitId, tripId: s.tripId, pendingAction: s.pendingAction, clarificationContext: s.clarificationContext, expiresAt: s.expiresAt };
}
export async function createFinancialSession(auth, tripId) {
  requireRole(auth, 'driver');
  const trip = await authorizedTrip(auth, tripId || auth.workspace.tripId, true);
  const state = createSessionState();
  return VoiceSession.create({ _id: state.id, ...scope(auth), ownerId: trip.ownerId, tripId: trip._id, state: state.state, revision: 0, commitId: state.commitId, ...expiry() });
}
async function load(auth, id) {
  requireRole(auth, 'driver');
  const session = await VoiceSession.findOne({ _id: id, ...scope(auth) }).lean();
  if (!session) throw fail(404, 'NOT_FOUND', 'Voice session not found.');
  return session;
}
function stale(s) {
  return fail(409, 'STALE_REVISION', 'The draft changed. Refresh the voice session before continuing.', { currentRevision: s.revision, currentState: s.state });
}
function replay(s, input) {
  const previous = s.replays.find(r => r.requestId === input.requestId);
  if (!previous) return null;
  if (previous.fingerprint !== fingerprint(input)) throw fail(409, 'REQUEST_ID_CONFLICT', 'Request ID was already used with different input.');
  return { ...previous.response, replayed: true };
}
function assertLive(s) {
  if (new Date(s.expiresAt).getTime() <= Date.now()) throw fail(400, 'SESSION_EXPIRED', 'Voice session expired. Create a new session.');
}
async function completedResponse(auth, s, batch) {
  const op = s.operation;
  const response = { ...op.response, state: 'completed', revision: s.revision + 1, pendingAction: null, clarificationContext: null, requiresConfirmation: false, savedBatchId: String(batch._id), responseText: `${formatPaiseAsRupees(batch.totalPaise)} रुपये के खर्च सेव हो गए।` };
  delete response.persistenceSkipped;
  delete response.validationError;
  const updated = await VoiceSession.findOneAndUpdate({ _id: s._id, ...scope(auth), revision: s.revision, state: 'committing', 'operation.requestId': op.requestId }, {
    $set: { savedBatchId: batch._id, state: 'completed', pendingAction: null, clarificationContext: null, operation: null, ...expiry() },
    $inc: { revision: 1 }, $push: { replays: { requestId: op.requestId, fingerprint: op.fingerprint, response } },
  }, { new: true, runValidators: true }).lean();
  if (updated) { notifyExpenseCreated(batch); return response; }
  // Another recovery worker may have completed and even started the next draft.
  const latest = await load(auth, s._id);
  const previous = latest.replays.find(r => r.requestId === op.requestId);
  if (previous) return previous.response;
  throw stale(latest);
}
export async function recoverCommit(auth, original, ownedLease = false) {
  let s = original;
  if (s.state !== 'committing') return null;
  const payload = canonicalPayload(auth, s, s.operation.provider);
  let batch = await findCommitted(auth, s, payload);
  if (batch) return completedResponse(auth, s, batch);
  if (!ownedLease) {
    if (new Date(s.operation.leaseUntil).getTime() > Date.now()) throw fail(409, 'COMMIT_IN_PROGRESS', 'Confirmation is being processed. Refresh shortly.', { currentRevision: s.revision, currentState: s.state });
    s = await VoiceSession.findOneAndUpdate({ _id: s._id, ...scope(auth), revision: s.revision, state: 'committing', 'operation.leaseUntil': { $lte: new Date() } }, {
      $set: { 'operation.leaseUntil': new Date(Date.now() + LEASE) },
    }, { new: true }).lean();
    if (!s) throw fail(409, 'COMMIT_IN_PROGRESS', 'Another worker is recovering this confirmation.');
  }
  try {
    batch = await commitExpenses(auth, s, s.operation.provider);
  } catch (err) {
    // Never reset an ambiguous outcome: if the DB cannot answer, keep committing.
    batch = await findCommitted(auth, s, payload);
    if (!batch) {
      if (err.code === 'COMMIT_CONFLICT') throw err;
      // A missing read after a network/write-concern timeout does not prove that
      // the server cannot finish the insertion later. Keep the confirmed payload
      // immutable until recovery resolves it under the same unique commit ID.
      const definitelyRejected = err.name === 'ValidationError' || err.code === 121 || (err.statusCode >= 400 && err.statusCode < 500);
      if (!definitelyRejected) throw fail(503, 'COMMIT_OUTCOME_UNKNOWN', 'Save outcome is being recovered. Your confirmed draft is retained; retry or recover this session.');
      const response = { ...s.operation.response, revision: s.revision + 1, state: 'awaiting_confirmation', requiresConfirmation: true, responseText: 'सेव नहीं हुआ। खर्च लंबित है। दोबारा पुष्टि करें।', validationError: 'Financial write failed; draft preserved.' };
      delete response.persistenceSkipped;
      const restored = await VoiceSession.findOneAndUpdate({ _id: s._id, ...scope(auth), revision: s.revision, state: 'committing', 'operation.requestId': s.operation.requestId }, {
        $set: { state: 'awaiting_confirmation', operation: null, ...expiry() }, $inc: { revision: 1 },
        $push: { replays: { requestId: s.operation.requestId, fingerprint: s.operation.fingerprint, response } },
      }, { new: true, runValidators: true }).lean();
      if (!restored) throw stale(await load(auth, s._id));
      return response;
    }
  }
  // Keep finalization outside the insertion catch: a successful insertion is never rolled back.
  return completedResponse(auth, s, batch);
}
export async function getFinancialSession(auth, id) {
  let s = await load(auth, id);
  if (s.state === 'committing') { await recoverCommit(auth, s); s = await load(auth, id); }
  assertLive(s);
  return sessionView(s);
}
export async function financialTurn(auth, id, input) {
  let s = await load(auth, id);
  if (s.state === 'committing') {
    const op = s.operation;
    // A reused in-flight request ID must not disguise different input.
    if (op.requestId === input.requestId && op.fingerprint !== fingerprint(input)) throw fail(409, 'REQUEST_ID_CONFLICT', 'Request ID was already used with different input.');
    // A cancellation/query/new turn must never cause an unresolved confirmation
    // to write. Only its original request or explicit session recovery may resume it.
    if (op.requestId !== input.requestId) throw fail(409, 'COMMIT_IN_PROGRESS', 'Recover the existing confirmation before sending another turn.', { currentRevision: s.revision, currentState: s.state });
    return { ...await recoverCommit(auth, s), replayed: true };
  }
  const cached = replay(s, input);
  if (cached) return cached;
  assertLive(s);
  if (s.revision !== input.revision) throw stale(s);
  if (s.replays.length >= 100 && !(s.replays.length === 100 && input.transcript === 'cancel')) throw fail(429, 'SESSION_TURN_LIMIT', 'Create a new voice session after 100 turns.');
  await authorizedTrip(auth, s.tripId);
  const working = { ...sessionView(s), expiresAt: new Date(s.expiresAt).toISOString() };
  const planned = await processConversationTurn(working, input, { actionExecutor: { executeQuery: (intent, queryFilters) => executeFinancialQuery(auth, s.tripId, intent, queryFilters) } });
  if (!planned.ok) throw fail(planned.statusCode, planned.error.code, planned.error.message);
  const response = { ...planned.result, revision: s.revision + 1 };
  if (response.persistenceSkipped) {
    // Persist explicit confirmation BEFORE insertion. Immutable pending items and stable
    // commit ID remain on this document while any worker/restart recovers the operation.
    canonicalPayload(auth, s, s.provider || response.provider);
    await authorizedTrip(auth, s.tripId, true);
    const locked = await VoiceSession.findOneAndUpdate({ _id: id, ...scope(auth), revision: s.revision, state: 'awaiting_confirmation' }, {
      $set: { state: 'committing', operation: { requestId: input.requestId, fingerprint: fingerprint(input), provider: s.provider || response.provider, confirmedAt: new Date(), leaseUntil: new Date(Date.now() + LEASE), response } },
      $inc: { revision: 1 }, $unset: { purgeAt: 1 },
    }, { new: true, runValidators: true }).lean();
    if (!locked) {
      const latest = await load(auth, id);
      const previous = replay(latest, input);
      if (previous) return previous;
      throw stale(latest);
    }
    return recoverCommit(auth, locked, true);
  }
  if (['ADD_EXPENSE', 'PROVIDE_MISSING_INFO', 'CORRECT_EXPENSE', 'REMOVE_PENDING_EXPENSE'].includes(response.intent)) await authorizedTrip(auth, s.tripId, true);
  const updated = await VoiceSession.findOneAndUpdate({ _id: id, ...scope(auth), revision: s.revision, state: { $ne: 'committing' } }, {
    $set: { savedBatchId: working.state === 'completed' ? s.savedBatchId : null, provider: working.pendingAction ? (response.provider === 'gemini' || (s.pendingAction && s.provider === 'gemini') ? 'gemini' : 'rules') : 'rules', state: working.state, commitId: working.commitId, pendingAction: working.pendingAction, clarificationContext: working.clarificationContext, ...expiry() },
    $inc: { revision: 1 }, $push: { replays: { requestId: input.requestId, fingerprint: fingerprint(input), response } },
  }, { new: true, runValidators: true }).lean();
  if (!updated) {
    const latest = await load(auth, id); const previous = replay(latest, input);
    if (previous) return previous;
    throw stale(latest);
  }
  return response;
}
