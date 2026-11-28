import { Router } from 'express';
import { z } from 'zod';
import { authenticate, createDemo, requireRole } from '../services/demoAuth.js';
import { Trip } from '../models/index.js';
import { authorizedTrip, tripScope, financialSummary, expenseHistory } from '../services/expenses.js';
import { createFinancialSession, getFinancialSession, financialTurn, sessionView } from '../services/financialVoice.js';
import { parse, asyncRoute, fail } from '../utils/http.js';

const router = Router();
const turnSchema = z.strictObject({ transcript: z.string().trim().min(1).max(1000), language: z.enum(['hi-IN', 'en-IN']).default('hi-IN'), requestId: z.string().trim().min(1).max(100), revision: z.number().int().nonnegative() });
router.post('/auth/demo', asyncRoute(async (req, res) => {
  const body = parse(z.strictObject({ role: z.enum(['driver', 'owner']).default('driver') }), req.body || {});
  const previous = req.headers.authorization ? await authenticate(req.headers.authorization) : null;
  res.status(201).json({ success: true, ...await createDemo(body.role, previous) });
}));
router.use(['/auth/me', '/trips', '/voice', '/owner'], (req, _res, next) => authenticate(req.headers.authorization).then(auth => { req.auth = auth; next(); }).catch(next));
router.get('/auth/me', (req, res) => res.json({ success: true, workspaceId: req.auth.workspaceId, user: { id: req.auth.userId, role: req.auth.role, name: req.auth.user.name }, expiresAt: req.auth.expiresAt }));
router.get('/trips/active', asyncRoute(async (req, res) => {
  const trip = await Trip.findOne({ ...tripScope(req.auth), status: 'active' }).sort({ startedAt: -1 }).lean();
  if (!trip) throw fail(404, 'NOT_FOUND', 'No active trip.');
  res.json({ success: true, trip });
}));
router.get('/trips/:id', asyncRoute(async (req, res) => res.json({ success: true, trip: await authorizedTrip(req.auth, req.params.id) })));
router.get('/trips/:id/summary', asyncRoute(async (req, res) => res.json({ success: true, ...await financialSummary(req.auth, req.params.id, req.query) })));
router.get('/trips/:id/expenses', asyncRoute(async (req, res) => res.json({ success: true, ...await expenseHistory(req.auth, req.params.id, req.query) })));
router.post('/voice/sessions', asyncRoute(async (req, res) => {
  const body = parse(z.strictObject({ tripId: z.string().regex(/^[a-fA-F0-9]{24}$/).optional() }), req.body || {});
  const session = await createFinancialSession(req.auth, body.tripId);
  res.status(201).json({ success: true, session: sessionView(session.toObject()) });
}));
router.get('/voice/sessions/:id', asyncRoute(async (req, res) => res.json({ success: true, session: await getFinancialSession(req.auth, req.params.id) })));
router.post('/voice/sessions/:id/turn', asyncRoute(async (req, res) => res.json(await financialTurn(req.auth, req.params.id, parse(turnSchema, req.body)))));
router.delete('/voice/sessions/:id', asyncRoute(async (req, res) => {
  const body = parse(z.strictObject({ revision: z.number().int().nonnegative(), requestId: z.string().min(1).max(100) }), req.body);
  res.json(await financialTurn(req.auth, req.params.id, { ...body, transcript: 'cancel', language: 'hi-IN' }));
}));
router.get('/owner/trips', asyncRoute(async (req, res) => {
  requireRole(req.auth, 'owner');
  res.json({ success: true, trips: await Trip.find(tripScope(req.auth)).sort({ startedAt: -1 }).limit(100).lean() });
}));
router.get('/owner/dashboard', asyncRoute(async (req, res) => {
  requireRole(req.auth, 'owner');
  const trips = await Trip.find(tripScope(req.auth)).sort({ startedAt: -1 }).limit(100).lean();
  const summaries = await Promise.all(trips.map(t => financialSummary(req.auth, t._id)));
  const categoryTotals = {};
  let advancePaise = 0; let totalPaise = 0; let expenseCount = 0;
  for (const s of summaries) {
    advancePaise += s.advancePaise; totalPaise += s.totalPaise; expenseCount += s.expenseCount;
    for (const [c, value] of Object.entries(s.categoryTotals)) categoryTotals[c] = (categoryTotals[c] || 0) + value;
  }
  res.json({ success: true, advancePaise, totalPaise, balancePaise: advancePaise - totalPaise, expenseCount, categoryTotals, trips: summaries });
}));
export default router;
