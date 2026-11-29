import { Router } from 'express';
import { z } from 'zod';
import { authenticate, createDemo, requireRole } from '../services/demoAuth.js';
import { Trip, Vehicle, User, ExpenseBatch } from '../models/index.js';
import { authorizedTrip, tripScope, financialSummary, expenseHistory } from '../services/expenses.js';
import { createFinancialSession, getFinancialSession, financialTurn, sessionView } from '../services/financialVoice.js';
import { parse, asyncRoute, fail } from '../utils/http.js';
import { readLimit, voiceLimit, sessionLimit, roleLimit } from '../middleware/requestLimits.js';

const router = Router();
const turnSchema = z.strictObject({ transcript: z.string().trim().min(1).max(1000), alternatives: z.array(z.string().trim().min(1).max(1000)).max(2).optional(), language: z.enum(['hi-IN', 'en-IN']).default('hi-IN'), requestId: z.string().trim().min(1).max(100), revision: z.number().int().nonnegative() });
router.post('/auth/demo', roleLimit, asyncRoute(async (req, res) => {
  const body = parse(z.strictObject({ role: z.enum(['driver', 'owner']).default('driver') }), req.body || {});
  const previous = req.auth || null;
  res.status(201).json({ success: true, ...await createDemo(body.role, previous) });
}));
router.use(['/auth/me', '/trips', '/voice', '/owner'], (req, _res, next) => req.auth ? next() : authenticate(req.headers.authorization).then(auth => { req.auth = auth; next(); }).catch(next));
router.get('*', readLimit);
router.get('/auth/me', (req, res) => res.json({ success: true, workspaceId: req.auth.workspaceId, user: { id: req.auth.userId, role: req.auth.role, name: req.auth.user.name }, expiresAt: req.auth.expiresAt }));
router.get('/trips/active', asyncRoute(async (req, res) => {
  const trip = await Trip.findOne({ ...tripScope(req.auth), status: 'active' }).sort({ startedAt: -1 }).lean();
  if (!trip) throw fail(404, 'NOT_FOUND', 'No active trip.');
  const vehicle = await Vehicle.findOne({ _id: trip.vehicleId, workspaceId: req.auth.workspaceId }).select('registrationNumber').lean();
  res.json({ success: true, trip, vehicle: vehicle ? { id: vehicle._id, registrationNumber: vehicle.registrationNumber } : null });
}));
router.get('/trips/:id', asyncRoute(async (req, res) => {
  const trip = await authorizedTrip(req.auth, req.params.id);
  const vehicle = await Vehicle.findOne({ _id: trip.vehicleId, workspaceId: req.auth.workspaceId }).select('registrationNumber').lean();
  res.json({ success: true, trip, vehicle: vehicle ? { id: vehicle._id, registrationNumber: vehicle.registrationNumber } : null });
}));
router.get('/trips/:id/summary', asyncRoute(async (req, res) => res.json({ success: true, ...await financialSummary(req.auth, req.params.id, req.query) })));
router.get('/trips/:id/expenses', asyncRoute(async (req, res) => res.json({ success: true, ...await expenseHistory(req.auth, req.params.id, req.query) })));
router.post('/voice/sessions', sessionLimit, asyncRoute(async (req, res) => {
  const body = parse(z.strictObject({ tripId: z.string().regex(/^[a-fA-F0-9]{24}$/).optional() }), req.body || {});
  const session = await createFinancialSession(req.auth, body.tripId);
  res.status(201).json({ success: true, session: sessionView(session.toObject()) });
}));
router.get('/voice/sessions/:id', asyncRoute(async (req, res) => res.json({ success: true, session: await getFinancialSession(req.auth, req.params.id) })));
router.post('/voice/sessions/:id/turn', voiceLimit, asyncRoute(async (req, res) => res.json(await financialTurn(req.auth, req.params.id, parse(turnSchema, req.body)))));
router.delete('/voice/sessions/:id', voiceLimit, asyncRoute(async (req, res) => {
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
  const [summaries, vehicles, drivers, recentBatches, totalTripCount, batchCount] = await Promise.all([
    Promise.all(trips.map(t => financialSummary(req.auth, t._id))),
    Vehicle.find({ workspaceId: req.auth.workspaceId, ownerId: req.auth.userId, _id: { $in: trips.map(t => t.vehicleId) } }).select('registrationNumber').lean(),
    User.find({ workspaceId: req.auth.workspaceId, ownerId: req.auth.userId, _id: { $in: trips.map(t => t.driverId) }, role: 'driver' }).select('name').lean(),
    ExpenseBatch.find({ workspaceId: req.auth.workspaceId, ownerId: req.auth.userId, tripId: { $in: trips.map(t => t._id) } }).sort({ confirmedAt: -1, _id: -1 }).limit(5).lean(),
    Trip.countDocuments(tripScope(req.auth)),
    ExpenseBatch.countDocuments({ workspaceId: req.auth.workspaceId, ownerId: req.auth.userId, tripId: { $in: trips.map(t => t._id) } }),
  ]);
  const vehicleById = new Map(vehicles.map(v => [String(v._id), { id: v._id, registrationNumber: v.registrationNumber }]));
  const driverById = new Map(drivers.map(d => [String(d._id), { id: d._id, name: d.name }]));
  const entries = summaries.map(s => ({ ...s, vehicle: vehicleById.get(String(s.trip.vehicleId)) || null, driver: driverById.get(String(s.trip.driverId)) || null }));
  const categoryTotals = {};
  let advancePaise = 0; let totalPaise = 0; let expenseCount = 0;
  for (const s of summaries) {
    advancePaise += s.advancePaise; totalPaise += s.totalPaise; expenseCount += s.expenseCount;
    for (const [c, value] of Object.entries(s.categoryTotals)) categoryTotals[c] = (categoryTotals[c] || 0) + value;
  }
  if (![advancePaise, totalPaise, advancePaise - totalPaise].every(Number.isSafeInteger)) throw fail(503, 'TOTAL_OUT_OF_RANGE', 'Financial total exceeds supported integer range.');
  res.json({ success: true, batchCount, advancePaise, totalPaise, balancePaise: advancePaise - totalPaise, expenseCount, categoryTotals, trips: entries, recentBatches, activeTripCount: trips.filter(t => t.status === 'active').length, totalTripCount, truncated: totalTripCount > trips.length });
}));
export default router;
