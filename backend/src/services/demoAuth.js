import crypto from 'node:crypto';
import mongoose from 'mongoose';
import config from '../config/index.js';
import { AuthSession, DemoWorkspace, User, Vehicle, Trip, ensureFinancialIndexes } from '../models/index.js';
import { fail } from '../utils/http.js';

export const hashToken = token => crypto.createHash('sha256').update(token).digest('hex');
export async function initializeWorkspace(workspace) {
  // Preallocated IDs and setOnInsert make retries safe without resetting any financial data.
  const { _id: workspaceId, ownerId, driverId, vehicleId, tripId } = workspace;
  await User.updateOne({ _id: ownerId, workspaceId }, { $setOnInsert: { name: 'Demo fleet owner', role: 'owner', workspaceId } }, { upsert: true, runValidators: true });
  await User.updateOne({ _id: driverId, workspaceId }, { $setOnInsert: { name: 'Demo driver', role: 'driver', ownerId, workspaceId } }, { upsert: true, runValidators: true });
  await Vehicle.updateOne({ _id: vehicleId, workspaceId }, { $setOnInsert: { workspaceId, ownerId, assignedDriverId: driverId, registrationNumber: 'DEMO-TRUCK-01' } }, { upsert: true, runValidators: true });
  await Trip.updateOne({ _id: tripId, workspaceId }, { $setOnInsert: { workspaceId, vehicleId, driverId, ownerId, origin: 'Delhi (demo)', destination: 'Jaipur (demo)', advancePaise: 1500000, status: 'active', startedAt: new Date() } }, { upsert: true, runValidators: true });
  await DemoWorkspace.updateOne({ _id: workspaceId }, { $set: { status: 'ready' } });
  return DemoWorkspace.findById(workspaceId).lean();
}
export async function authenticate(header) {
  const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(header || '');
  if (!match) throw fail(401, 'UNAUTHORIZED', 'A valid demo session is required.');
  const session = await AuthSession.findOne({ tokenHash: hashToken(match[1]), expiresAt: { $gt: new Date() } }).lean();
  if (!session) throw fail(401, 'SESSION_EXPIRED', 'Demo session is invalid or expired.');
  const [workspace, user] = await Promise.all([
    DemoWorkspace.findOne({ _id: session.workspaceId, status: 'ready' }).lean(),
    User.findOne({ _id: session.userId, workspaceId: session.workspaceId, role: session.role }).lean(),
  ]);
  if (!workspace || !user || String(user._id) !== String(workspace[`${session.role}Id`])) throw fail(401, 'UNAUTHORIZED', 'Demo identity is unavailable.');
  return { workspaceId: workspace._id, userId: user._id, role: user.role, workspace, user, expiresAt: session.expiresAt };
}
export async function createDemo(role, previous) {
  if (!config.demoMode) throw fail(403, 'DEMO_DISABLED', 'Demo authentication is disabled.');
  await ensureFinancialIndexes();
  let workspace = previous?.workspace;
  if (!workspace) {
    const id = () => new mongoose.Types.ObjectId();
    workspace = await DemoWorkspace.create({ ownerId: id(), driverId: id(), vehicleId: id(), tripId: id() });
    workspace = await initializeWorkspace(workspace);
  }
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await AuthSession.create({ tokenHash: hashToken(token), workspaceId: workspace._id, userId: workspace[`${role}Id`], role, expiresAt });
  return { token, expiresAt, workspaceId: workspace._id, user: { id: workspace[`${role}Id`], role }, tripId: workspace.tripId };
}
export function requireRole(auth, role) {
  if (auth.role !== role) throw fail(403, 'FORBIDDEN', `${role} demo role is required.`);
}
