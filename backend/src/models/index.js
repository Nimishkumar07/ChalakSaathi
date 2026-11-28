import mongoose from 'mongoose';
import { EXPENSE_CATEGORIES, MAX_AMOUNT_PAISE, MAX_BATCH_ITEMS } from '../voice/schemas/intentSchema.js';

const { Schema } = mongoose;
const options = { timestamps: true, strict: 'throw' };
const ref = name => ({ type: Schema.Types.ObjectId, ref: name, required: true });
const money = (max = MAX_AMOUNT_PAISE, min = 0) => ({ type: Number, required: true, min, max, validate: Number.isSafeInteger });
const text = max => ({ type: String, required: true, maxlength: max });
const workspace = () => ref('DemoWorkspace');
const model = (name, schema) => mongoose.models[name] || mongoose.model(name, schema);

export const DemoWorkspace = model('DemoWorkspace', new Schema({
  ownerId: ref('User'), driverId: ref('User'), vehicleId: ref('Vehicle'), tripId: ref('Trip'),
  status: { type: String, enum: ['initializing', 'ready'], default: 'initializing' },
}, options));
const userSchema = new Schema({ workspaceId: workspace(), name: text(80), role: { type: String, enum: ['driver', 'owner'], required: true }, ownerId: { type: Schema.Types.ObjectId, ref: 'User' }, preferredLanguage: { type: String, default: 'hi-IN' }, demoScope: { type: Boolean, default: true } }, options);
userSchema.index({ workspaceId: 1, role: 1 }, { unique: true });
export const User = model('User', userSchema);
export const Vehicle = model('Vehicle', new Schema({ workspaceId: workspace(), registrationNumber: text(30), ownerId: ref('User'), assignedDriverId: ref('User') }, options));
const tripSchema = new Schema({ workspaceId: workspace(), vehicleId: ref('Vehicle'), driverId: ref('User'), ownerId: ref('User'), origin: text(80), destination: text(80), advancePaise: money(1_000_000_000), status: { type: String, enum: ['active', 'completed'], required: true }, startedAt: { type: Date, required: true }, completedAt: Date }, options);
tripSchema.index({ workspaceId: 1, driverId: 1, status: 1 });
tripSchema.index({ workspaceId: 1, ownerId: 1, startedAt: -1 });
export const Trip = model('Trip', tripSchema);
export const itemSchema = new Schema({ id: text(100), category: { type: String, enum: EXPENSE_CATEGORIES, required: true }, amountPaise: money(MAX_AMOUNT_PAISE, 1), description: { type: String, maxlength: 200, default: '' } }, { _id: false, strict: 'throw' });
const items = { type: [itemSchema], required: true, validate: v => v.length > 0 && v.length <= MAX_BATCH_ITEMS && new Set(v.map(i => i.id)).size === v.length };
const batchSchema = new Schema({ workspaceId: workspace(), tripId: ref('Trip'), driverId: ref('User'), ownerId: ref('User'), voiceSessionId: text(100), commitId: text(100), payloadHash: text(64), items, totalPaise: money(MAX_BATCH_ITEMS * MAX_AMOUNT_PAISE, 1), source: { type: String, enum: ['voice'], required: true }, provider: { type: String, enum: ['rules', 'gemini'], required: true }, confirmedAt: { type: Date, required: true } }, options);
batchSchema.pre('validate', function () { if (this.items?.length) this.totalPaise = this.items.reduce((sum, i) => sum + i.amountPaise, 0); });
batchSchema.index({ workspaceId: 1, commitId: 1 }, { unique: true, name: 'workspace_commit_unique' });
batchSchema.index({ workspaceId: 1, tripId: 1, confirmedAt: -1, _id: -1 });
export const ExpenseBatch = model('ExpenseBatch', batchSchema);

const authSchema = new Schema({ tokenHash: text(64), workspaceId: workspace(), userId: ref('User'), role: { type: String, enum: ['driver', 'owner'], required: true }, expiresAt: { type: Date, required: true } }, options);
authSchema.index({ tokenHash: 1 }, { unique: true });
authSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const AuthSession = model('AuthSession', authSchema);
const pendingSchema = new Schema({ expenses: items, totalPaise: money(MAX_BATCH_ITEMS * MAX_AMOUNT_PAISE, 1) }, { _id: false, strict: 'throw' });
const replaySchema = new Schema({ requestId: text(100), fingerprint: text(64), response: { type: Schema.Types.Mixed, required: true } }, { _id: false, strict: 'throw' });
const voiceSchema = new Schema({
  _id: String, workspaceId: workspace(), driverId: ref('User'), ownerId: ref('User'), tripId: ref('Trip'),
  state: { type: String, enum: ['idle', 'clarifying', 'awaiting_confirmation', 'committing', 'completed', 'cancelled'], required: true },
  revision: { type: Number, required: true, min: 0, validate: Number.isSafeInteger }, commitId: text(100),
  savedBatchId: { type: Schema.Types.ObjectId, ref: 'ExpenseBatch', default: null },
  provider: { type: String, enum: ['rules', 'gemini'], default: 'rules' },
  pendingAction: { type: pendingSchema, default: null }, clarificationContext: { type: Schema.Types.Mixed, default: null },
  replays: { type: [replaySchema], default: [], validate: v => v.length <= 100 },
  operation: { type: Schema.Types.Mixed, default: null },
  expiresAt: { type: Date, required: true }, purgeAt: Date,
}, options);
voiceSchema.index({ workspaceId: 1, driverId: 1, expiresAt: 1 });
// A committing session has no purgeAt: unresolved confirmed operations must survive TTL.
voiceSchema.index({ purgeAt: 1 }, { expireAfterSeconds: 0 });
export const VoiceSession = model('VoiceSession', voiceSchema);

let indexPromise;
export function ensureFinancialIndexes() {
  if (!indexPromise) indexPromise = (async () => {
    for (const entity of [DemoWorkspace, User, Vehicle, Trip, ExpenseBatch, AuthSession, VoiceSession]) await entity.createIndexes();
    const indexes = await ExpenseBatch.collection.indexes();
    if (!indexes.some(i => i.name === 'workspace_commit_unique' && i.unique && i.key.workspaceId === 1 && i.key.commitId === 1)) throw new Error('Required financial unique index is missing');
  })().catch(err => { indexPromise = null; throw err; });
  return indexPromise;
}
