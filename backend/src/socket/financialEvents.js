import { EventEmitter } from 'node:events';

export const financialEvents = new EventEmitter();

// Notification is best effort and must never change a committed financial result.
export function notifyExpenseCreated(batch) {
  try { financialEvents.emit('persisted', batch); }
  catch { console.warn('Financial notification unavailable; clients can refresh.'); }
}
