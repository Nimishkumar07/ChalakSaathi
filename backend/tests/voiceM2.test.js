import { describe, it, expect } from 'vitest';
import { parseWithRules } from '../src/voice/providers/rulesProvider.js';
import { createSessionState, processConversationTurn } from '../src/voice/conversationEngine.js';
import { filters } from '../src/services/expenses.js';

const phrases = ['रहने दो', 'छोड़ो', 'जाने दो', 'मत सेव करो', 'नहीं सेव मत करो', 'रद्द कर दो', 'rehne do', 'chhodo', 'jane do', 'cancel kar do', "don't save"];
describe('M2 manual-acceptance regressions', () => {
  it.each(phrases)('cancels safely for %s', async transcript => {
    expect(parseWithRules(transcript).intent).toBe('CANCEL');
    const s = createSessionState();
    await processConversationTurn(s, { transcript: 'diesel 100', requestId: 'add', revision: 0 });
    const oldCommit = s.commitId;
    const result = await processConversationTurn(s, { transcript, requestId: 'cancel', revision: 1 });
    expect(result.result.state).toBe('cancelled'); expect(s.pendingAction).toBeNull();
    expect(result.result.savedBatchId).toBeUndefined(); expect(s.commitId).not.toBe(oldCommit);
    expect((await processConversationTurn(s, { transcript: 'yes', requestId: 'stale', revision: 1 })).statusCode).toBe(409);
    await processConversationTurn(s, { transcript: 'food 50', requestId: 'new', revision: 2 });
    expect(s.pendingAction.expenses.map(i => i.category)).toEqual(['food']);
  });
  it('keeps contextual correction separate from cancellation', () => {
    expect(parseWithRules('नहीं डीजल 4200 था', { pendingItems: [{ id: 'fuel', category: 'fuel', amountPaise: 450000 }] }).intent).toBe('CORRECT_EXPENSE');
  });
  it('extends only pending entries and offers a full breakdown without mutating the draft', async () => {
    const s = createSessionState();
    await processConversationTurn(s, { transcript: 'diesel 100 aur food 50 aur toll 10', requestId: 'first', revision: 0 });
    const result = await processConversationTurn(s, { transcript: 'parking 20', requestId: 'second', revision: 1 });
    expect(result.result.responseText).toContain('4 लंबित खर्च');
    expect(result.result.responseText).toContain('पूरा लंबित हिसाब');
    expect(result.result.responseText).not.toContain('डीजल/ईंधन 100');
    const before = structuredClone(s.pendingAction);
    const reviewed = await processConversationTurn(s, { transcript: 'पूरा लंबित हिसाब', requestId: 'review', revision: 2 });
    expect(reviewed.result.responseText).toContain('डीजल/ईंधन 100');
    expect(s.pendingAction).toEqual(before);
    const correction = await processConversationTurn(s, { transcript: 'diesel 90 tha', requestId: 'correct', revision: 2 });
    expect(correction.result.responseText).toContain('नया कुल 170');
    expect(correction.result.responseText).not.toContain('खाना 50');
  });
  it('interprets today at IST midnight and rejects reversed ranges', () => {
    const range = filters({ period: 'today' }, new Date('2026-11-27T20:00:00Z')).confirmedAt;
    expect(range.$gte.toISOString()).toBe('2026-11-27T18:30:00.000Z');
    expect(range.$lt.toISOString()).toBe('2026-11-28T18:30:00.000Z');
    expect(() => filters({ from: '2026-11-29', to: '2026-11-27' })).toThrow();
  });
});
