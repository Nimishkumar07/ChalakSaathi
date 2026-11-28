import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Trip, ExpenseBatch, ensureFinancialIndexes } from '../models/index.js';
import { ParsedExpenseItemSchema, EXPENSE_CATEGORIES, MAX_BATCH_ITEMS } from '../voice/schemas/intentSchema.js';
import { formatPaiseAsRupees } from '../voice/conversationEngine.js';
import { requireRole } from './demoAuth.js';
import { fail, parse } from '../utils/http.js';

const Item = ParsedExpenseItemSchema.extend({ id: z.string().min(1).max(100) });
export const BatchItems = z.array(Item).min(1).max(MAX_BATCH_ITEMS).refine(items => new Set(items.map(i => i.id)).size === items.length, 'Duplicate expense item IDs');
export function tripScope(auth) {
  return { workspaceId: auth.workspaceId, [auth.role === 'driver' ? 'driverId' : 'ownerId']: auth.userId };
}
export async function authorizedTrip(auth, id, active = false) {
  if (!mongoose.isValidObjectId(id)) throw fail(404, 'NOT_FOUND', 'Trip not found.');
  const trip = await Trip.findOne({ _id: id, ...tripScope(auth) }).lean();
  if (!trip) throw fail(404, 'NOT_FOUND', 'Trip not found.');
  if (active && trip.status !== 'active') throw fail(409, 'TRIP_INACTIVE', 'The trip is no longer active.');
  return trip;
}
export function canonicalPayload(auth, session, provider) {
  const items = parse(BatchItems, session.pendingAction?.expenses);
  return { workspaceId: String(auth.workspaceId), tripId: String(session.tripId), driverId: String(auth.userId), ownerId: String(session.ownerId), voiceSessionId: session._id, commitId: session.commitId, items, totalPaise: items.reduce((sum, item) => sum + item.amountPaise, 0), source: 'voice', provider };
}
export const payloadHash = payload => crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
export async function findCommitted(auth, session, payload) {
  const existing = await ExpenseBatch.findOne({ workspaceId: auth.workspaceId, commitId: session.commitId }).lean();
  if (existing && (String(existing.driverId) !== String(auth.userId) || String(existing.tripId) !== String(session.tripId) || existing.payloadHash !== payloadHash(payload))) throw fail(409, 'COMMIT_CONFLICT', 'Commit ID already belongs to a different financial payload.');
  return existing;
}
export async function commitExpenses(auth, session, provider) {
  requireRole(auth, 'driver');
  await ensureFinancialIndexes();
  const payload = canonicalPayload(auth, session, provider);
  // Recover an acknowledged batch even if the trip was completed since confirmation.
  const existing = await findCommitted(auth, session, payload);
  if (existing) return existing;
  await authorizedTrip(auth, session.tripId, true);
  try {
    return (await ExpenseBatch.create({ ...payload, payloadHash: payloadHash(payload), confirmedAt: session.operation.confirmedAt })).toObject();
  } catch (err) {
    // Duplicate key and ambiguous network outcomes are resolved against the same stable ID.
    const recovered = await findCommitted(auth, session, payload);
    if (recovered) return recovered;
    throw err;
  }
}

const FilterSchema = z.strictObject({
  metric: z.enum(['advance', 'balance']).optional(),
  category: z.enum(EXPENSE_CATEGORIES).optional(), period: z.enum(['today', 'trip', 'all']).optional(),
  from: z.string().optional(), to: z.string().optional(),
  page: z.coerce.number().int().min(1).max(10000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});
export function dateStart(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(`${date}T00:00:00Z`)) || new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date) throw fail(400, 'VALIDATION_ERROR', 'Dates must be valid YYYY-MM-DD values.');
  return new Date(Date.parse(`${date}T00:00:00Z`) - 330 * 60000);
}
export function filters(raw = {}, now = new Date()) {
  const f = parse(FilterSchema, raw);
  if (f.period === 'today') {
    const day = new Date(now.getTime() + 330 * 60000).toISOString().slice(0, 10);
    f.from = day; f.to = day;
  }
  const confirmedAt = {};
  if (f.from) confirmedAt.$gte = dateStart(f.from);
  if (f.to) confirmedAt.$lt = new Date(dateStart(f.to).getTime() + 86400000);
  if (confirmedAt.$gte && confirmedAt.$lt && confirmedAt.$gte >= confirmedAt.$lt) throw fail(400, 'VALIDATION_ERROR', 'Date range is reversed.');
  return { ...f, ...(Object.keys(confirmedAt).length ? { confirmedAt } : {}) };
}
function batchMatch(auth, trip, f) {
  return { workspaceId: auth.workspaceId, tripId: trip._id, ...(f.confirmedAt ? { confirmedAt: f.confirmedAt } : {}) };
}
export async function financialSummary(auth, tripId, raw = {}) {
  const trip = await authorizedTrip(auth, tripId);
  const f = filters(raw);
  const result = await ExpenseBatch.aggregate([
    { $match: batchMatch(auth, trip, f) }, { $unwind: '$items' },
    ...(f.category ? [{ $match: { 'items.category': f.category } }] : []),
    { $group: { _id: '$items.category', totalPaise: { $sum: '$items.amountPaise' }, count: { $sum: 1 } } },
  ]);
  const categoryTotals = Object.fromEntries(EXPENSE_CATEGORIES.map(c => [c, 0]));
  let totalPaise = 0; let expenseCount = 0;
  for (const row of result) { categoryTotals[row._id] = row.totalPaise; totalPaise += row.totalPaise; expenseCount += row.count; }
  if (!Number.isSafeInteger(totalPaise)) throw fail(503, 'TOTAL_OUT_OF_RANGE', 'Financial total exceeds supported integer range.');
  return { trip, advancePaise: trip.advancePaise, totalPaise, balancePaise: trip.advancePaise - totalPaise, expenseCount, categoryTotals, settlement: { direction: trip.advancePaise > totalPaise ? 'driver_returns' : trip.advancePaise < totalPaise ? 'owner_reimburses' : 'balanced', amountPaise: Math.abs(trip.advancePaise - totalPaise) } };
}
export async function expenseHistory(auth, tripId, raw = {}) {
  const trip = await authorizedTrip(auth, tripId); const f = filters(raw);
  const match = { ...batchMatch(auth, trip, f), ...(f.category ? { 'items.category': f.category } : {}) };
  const [records, batchCount] = await Promise.all([
    ExpenseBatch.find(match).sort({ confirmedAt: -1, _id: -1 }).skip((f.page - 1) * f.limit).limit(f.limit).lean(),
    ExpenseBatch.countDocuments(match),
  ]);
  return { batches: records.map(batch => {
    const items = f.category ? batch.items.filter(i => i.category === f.category) : batch.items;
    return { ...batch, items, batchTotalPaise: batch.totalPaise, totalPaise: items.reduce((s, i) => s + i.amountPaise, 0) };
  }), page: f.page, limit: f.limit, batchCount };
}
export async function executeFinancialQuery(auth, tripId, intent, queryFilters = {}) {
  const summary = await financialSummary(auth, tripId, queryFilters);
  const amount = n => Number(formatPaiseAsRupees(n)).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  if (intent === 'QUERY_BALANCE') {
    if (queryFilters.metric === 'advance') return { responseText: `इस ट्रिप का एडवांस ${amount(summary.advancePaise)} रुपये है।` };
    return { responseText: summary.balancePaise < 0 ? `एडवांस से ${amount(-summary.balancePaise)} रुपये अधिक खर्च हुए हैं।` : `आपके पास अभी ${amount(summary.balancePaise)} रुपये बचे हैं।` };
  }
  if (intent === 'QUERY_LAST_EXPENSE') {
    const history = await expenseHistory(auth, tripId, { ...queryFilters, limit: 1 });
    const item = history.batches[0]?.items.at(-1);
    const labels = { fuel: 'डीजल', toll: 'टोल', food: 'खाना', maintenance: 'मरम्मत', loading: 'लोडिंग', parking: 'पार्किंग', other: 'अन्य' };
    return { responseText: item ? `पिछला खर्च ${labels[item.category]} में ${amount(item.amountPaise)} रुपये था।` : 'अभी कोई सेव किया हुआ खर्च नहीं है।' };
  }
  return { responseText: `${queryFilters.period === 'today' ? 'आज' : 'इस ट्रिप में'} कुल ${amount(summary.totalPaise)} रुपये के खर्च सेव हुए हैं।` };
}
