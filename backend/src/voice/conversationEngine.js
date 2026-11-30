import crypto from 'node:crypto';
import { MAX_BATCH_ITEMS } from './schemas/intentSchema.js';
import { routeVoiceTranscript } from './providers/providerRouter.js';
import { compareRecognitionAlternatives } from './parsers/recognitionAlternatives.js';
import { moneyEvidence } from './parsers/moneyEvidence.js';
import { transcriptCategories } from './providers/rulesProvider.js';
import { normalizeTranscript } from './parsers/transcriptNormalizer.js';

export const SESSION_STATES = {
  IDLE: 'idle',
  CLARIFYING: 'clarifying',
  AWAITING_CONFIRMATION: 'awaiting_confirmation',
  COMMITTING: 'committing',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};

const SESSION_TTL_MS = 15 * 60 * 1000;

const CATEGORY_LABELS_HI = {
  fuel: 'डीजल/ईंधन',
  toll: 'टोल',
  food: 'खाना',
  maintenance: 'मरम्मत/पंचर',
  loading: 'लोडिंग',
  parking: 'पार्किंग',
  other: 'अन्य',
};

/**
 * Formats integer paise to clean rupee string (e.g. 450000 -> "4500", 12550 -> "125.5").
 */
export function formatPaiseAsRupees(paise) {
  const rupees = paise / 100;
  return Number.isInteger(rupees) ? String(rupees) : rupees.toFixed(2).replace(/\.?0+$/, '');
}

/**
 * Creates a fresh in-memory conversation session state object.
 */
export function createSessionState(sessionId = crypto.randomUUID()) {
  const now = Date.now();
  return {
    id: sessionId,
    state: SESSION_STATES.IDLE,
    revision: 0,
    commitId: crypto.randomUUID(),
    pendingAction: null, // { expenses: [{ id, category, amountPaise, description }], totalPaise }
    clarificationContext: null, // { field: 'amount'|'category', category?, amountPaise? }
    lastRequestId: null,
    lastResponse: null,
    expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
  };
}

/**
 * Deterministic server-side conversation engine.
 *
 * @param {object} session - Current session state
 * @param {{ transcript: string, language?: string, requestId: string, revision: number }} turnInput
 * @param {{ actionExecutor?: { commitExpenses?: Function, executeQuery?: Function }, routerOptions?: object }} deps
 */
const turnQueues = new WeakMap();
const replayCaches = new WeakMap();

// Serialize the complete async parse/transition, then check revision inside the lock.
export async function processConversationTurn(session, turnInput, deps = {}) {
  const previous = turnQueues.get(session) || Promise.resolve();
  const next = previous.catch(() => {}).then(() => processTurn(session, turnInput, deps));
  turnQueues.set(session, next);
  try { return await next; }
  finally { if (turnQueues.get(session) === next) turnQueues.delete(session); }
}

async function processTurn(session, turnInput, deps = {}) {
  const { transcript, requestId, revision, alternatives } = turnInput;
  const { actionExecutor = null, routerOptions = {} } = deps;

  // 1. Check expiry
  if (session.expiresAt && new Date(session.expiresAt).getTime() < Date.now()) {
    return {
      ok: false,
      statusCode: 400,
      error: { code: 'SESSION_EXPIRED', message: 'Voice session expired. Please start a new session.' },
    };
  }

  const cache = replayCaches.get(session) || new Map();
  replayCaches.set(session, cache);
  if (cache.has(requestId)) {
    const cached = cache.get(requestId);
    if (cached.transcript !== transcript || cached.alternatives !== JSON.stringify(alternatives || [])) return { ok: false, statusCode: 409, error: { code: 'REQUEST_ID_CONFLICT', message: 'Request ID was already used for another transcript.' } };
    return { ok: true, statusCode: 200, session, result: { ...structuredClone(cached.result), replayed: true } };
  }

  if (cache.size >= 100) return { ok: false, statusCode: 429, error: { code: 'SESSION_TURN_LIMIT', message: 'Start a new diagnostic session after 100 turns.' } };

  // 3. Revision CAS check
  if (typeof revision === 'number' && revision !== session.revision) {
    return {
      ok: false,
      statusCode: 409,
      error: {
        code: 'STALE_REVISION',
        message: `Stale revision ${revision}. Current revision is ${session.revision}.`,
        currentState: session.state,
        currentRevision: session.revision,
      },
    };
  }

  // 4. Route transcript through rules / Gemini
  const context = {
    state: session.state,
    pendingItems: session.pendingAction?.expenses || [],
    missingField: session.clarificationContext?.field,
    missingCategory: session.clarificationContext?.category,
    missingAmountPaise: session.clarificationContext?.amountPaise,
    clarificationContext: session.clarificationContext,
    alternatives: alternatives || [],
  };

  const recognitionConflict = compareRecognitionAlternatives(transcript, alternatives, context);
  const disagreement = recognitionConflict.conflict;
  const routed = await routeVoiceTranscript(transcript, context, disagreement ? { allowGemini: false } : routerOptions);
  if (disagreement) routed.intentData = { ...routed.intentData, intent: 'UNKNOWN', ambiguities: [{ type: 'AMBIGUOUS_AMOUNT', message: 'आवाज़ के विकल्पों में रकम या बात अलग मिली। श्रेणी और रकम फिर बताइए, या लिखकर जाँचें।' }] };
  const active = session.clarificationContext, parsed = routed.intentData;
  if (active && !/^(?:और|aur|and|फिर|also)\s+/i.test(normalizeTranscript(transcript)) && parsed.intent === 'ADD_EXPENSE' && parsed.expenses.length === 1 && !parsed.missingFields.length && !parsed.ambiguities.length) {
    const item = parsed.expenses[0];
    if ((active.field === 'amount' && active.category === item.category) || (active.field === 'category' && active.amountPaise === item.amountPaise)) {
      routed.intentData = { ...parsed, intent: 'PROVIDE_MISSING_INFO', expenses: [], missingFields: [{ field: 'category', category: item.category, amountPaise: item.amountPaise }] };
    }
  }
  const { provider, normalizedTranscript, intentData, fallbackReason } = routed;

  // 5. Execute deterministic state transition
  const transition = await applyIntentTransition(session, intentData, {
    actionExecutor,
    provider, transcript, recognitionConflict,
  });

  // Update session TTL and request tracking
  session.expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  if (requestId) {
    session.lastRequestId = requestId;
  }

  const responsePayload = {
    success: true,
    sessionId: session.id,
    state: session.state,
    intent: intentData.intent,
    revision: session.revision,
    provider,
    ...(fallbackReason ? { fallbackReason } : {}),
    normalizedTranscript,
    structuredIntent: intentData,
    pendingAction: session.pendingAction,
    clarificationContext: session.clarificationContext,
    responseText: transition.responseText,
    requiresConfirmation: session.state === SESSION_STATES.AWAITING_CONFIRMATION,
    ...(transition.savedBatchId ? { savedBatchId: transition.savedBatchId } : {}),
    ...(transition.persistenceSkipped ? { persistenceSkipped: true } : {}),
    ...(transition.error ? { validationError: transition.error } : {}),
  };

  session.lastResponse = structuredClone(responsePayload);
  if (requestId) cache.set(requestId, { transcript, alternatives: JSON.stringify(alternatives || []), result: structuredClone(responsePayload) });


  return {
    ok: true,
    statusCode: 200,
    session,
    result: responsePayload,
  };
}

async function applyIntentTransition(session, intentData, { actionExecutor, provider, transcript = '', recognitionConflict = {} }) {
  const { intent, expenses, corrections, removeTargets, missingFields, ambiguities } = intentData;

  if (recognitionConflict.field === 'control') return { responseText: 'सेव करना है या रद्द करना है? कृपया हां सेव कर दो या रहने दो फिर बोलें।', error: 'Conflicting recognition control.' };
  if (recognitionConflict.field === 'operation') return { responseText: 'यह नया खर्च है या पहले वाले खर्च में सुधार? सुधार के लिए नहीं बोलकर श्रेणी और सही रकम बताइए।', error: 'Conflicting add/correction evidence.' };
  if (recognitionConflict.needsRestatement) return { responseText: 'किस खर्च की रकम अलग है, स्पष्ट नहीं हुआ। पूरी नई सूची श्रेणी और रकम सहित फिर बताइए। अभी इस बात से नया खर्च नहीं जोड़ा है। पिछली सूची बनी हुई है।', error: 'Unlocalized multi-expense disagreement.' };
  if (ambiguities?.length) {
    const ambiguity = ambiguities[0];
    if (['AMBIGUOUS_AMOUNT', 'AMBIGUOUS_CATEGORY'].includes(ambiguity.type)) {
      const categories = recognitionConflict.conflict ? recognitionConflict.categories : transcriptCategories(normalizeTranscript(ambiguity.fragment || transcript));
      const field = recognitionConflict.field === 'category' || ambiguity.type === 'AMBIGUOUS_CATEGORY' ? 'category' : 'amount';
      const evidence = moneyEvidence(transcript);
      const active = session.clarificationContext;
      const newAddition = /^(?:और|aur|and|फिर|also)\s+/i.test(normalizeTranscript(transcript));
      // An amount-only conflicting answer is still an answer to the active
      // question, not another incomplete expense. Retain its category/target.
      const answeringActive = active?.field === field && !newAddition && categories.length === 0;
      const category = recognitionConflict.category || (categories.length === 1 ? categories[0] : answeringActive ? active.category : undefined);
      const candidates = recognitionConflict.candidates || [];
      const correction = answeringActive ? active.operation === 'correction' : intent === 'CORRECT_EXPENSE' || /(?:^|\s)(?:नहीं|nahi|था|थी|tha|कर दो|kar do)(?=\s|$|,)/i.test(normalizeTranscript(transcript));
      const matches = category ? (session.pendingAction?.expenses || []).filter(i => i.category === category) : [];
      const ctx = { field, ...(field === 'amount' && category ? { category } : {}),
        ...(field === 'category' && !evidence.invalid && evidence.amounts.length === 1 ? { amountPaise: evidence.amounts[0] } : answeringActive && active.amountPaise ? { amountPaise: active.amountPaise } : {}),
        ...(recognitionConflict.conflict ? { candidates, candidateCategories: categories } : {}),
        ...(correction && category ? { operation: 'correction', targetCategory: category, ...(matches.length === 1 ? { targetItemId: matches[0].id } : {}) } : {}),
        deferredItems: recognitionConflict.conflict ? recognitionConflict.deferredItems || [] : expenses || [] };
      return retainClarification(session, ctx, ambiguity.message);
    }
    return { responseText: 'पूरी बात समझ नहीं आई। खर्च की श्रेणी और रकम फिर बताइए। आपकी पिछली सूची नहीं बदली है।', error: ambiguity.message };
  }

  switch (intent) {
    case 'ADD_EXPENSE': {
      if (missingFields.length > 1 || (missingFields.length && expenses.length)) {
        if (session.clarificationContext && missingFields.length === 1) return retainClarification(session, { ...missingFields[0], deferredItems: expenses });
        // Retain a mixed utterance outside the confirmable list until its one
        // missing field is resolved. Existing pending items remain unchanged.
        if (missingFields.length === 1 && !session.clarificationContext && (session.pendingAction?.expenses.length || 0) + expenses.length + 1 <= MAX_BATCH_ITEMS) {
          if (!session.pendingAction) session.commitId = crypto.randomUUID();
          session.clarificationContext = { ...missingFields[0], deferredItems: expenses };
          session.state = SESSION_STATES.CLARIFYING;
          session.revision += 1;
          return { responseText: expenses.map(e => `${CATEGORY_LABELS_HI[e.category]} ${formatPaiseAsRupees(e.amountPaise)} रुपये समझे हैं, अभी सेव नहीं हुए। `).join('') + 'पूरी सूची से पहले एक जानकारी चाहिए। ' + (missingFields[0].field === 'amount' ? `${CATEGORY_LABELS_HI[missingFields[0].category]} में कितने रुपये लगे?` : 'ये पैसे किस चीज़ में खर्च हुए?'), error: 'Incomplete draft retained for clarification.' };
        }
        return { responseText: 'कुछ खर्च अधूरे हैं। कृपया प्रत्येक खर्च की श्रेणी और रकम अलग-अलग बताएं।', error: 'Incomplete multi-expense command; draft unchanged.' };
      }
      if (session.clarificationContext && missingFields.length) return retainClarification(session, { ...missingFields[0], deferredItems: expenses || [] });
      // Check if missing amount or category
      if (missingFields && missingFields.length > 0 && expenses.length === 0) {
        if (!session.pendingAction && !session.clarificationContext) session.commitId = crypto.randomUUID();
        const mf = missingFields[0];
        session.state = SESSION_STATES.CLARIFYING;
        session.clarificationContext = {
          field: mf.field,
          category: mf.category,
          amountPaise: mf.amountPaise,
        };
        session.revision += 1;
        const prompt = mf.field === 'amount'
          ? `${CATEGORY_LABELS_HI[mf.category] || mf.category} में कितने रुपये लगे?`
          : `${formatPaiseAsRupees(mf.amountPaise)} रुपये किस खर्च के लिए थे? (जैसे डीजल, खाना, टोल, पंचर)`;
        return { responseText: prompt };
      }

      if (!expenses || expenses.length === 0) {
        return {
          responseText: 'कोई मान्य खर्च नहीं मिला। कृपया श्रेणी और रकम दोनों बोलें।',
          error: 'No valid expense items extracted.',
        };
      }

      const existingItems = session.pendingAction?.expenses || [];
      if (existingItems.length + expenses.length + clarificationSize(session.clarificationContext) > MAX_BATCH_ITEMS) return { responseText: 'एक बार में अधिकतम 20 खर्च बोलें।', error: 'Batch item limit exceeded.' };
      if (existingItems.length === 0 && !session.clarificationContext) session.commitId = crypto.randomUUID();
      const newItems = expenses.map((e) => ({
        id: crypto.randomUUID(),
        category: e.category,
        amountPaise: e.amountPaise,
        description: e.description || '',
      }));

      const merged = [...existingItems, ...newItems];
      const totalPaise = merged.reduce((sum, item) => sum + item.amountPaise, 0);

      session.pendingAction = { expenses: merged, totalPaise };
      session.state = session.clarificationContext ? SESSION_STATES.CLARIFYING : SESSION_STATES.AWAITING_CONFIRMATION;
      session.revision += 1;

      return { responseText: buildConfirmationText(merged, totalPaise, { addedItems: newItems, clarifying: Boolean(session.clarificationContext) }) + (session.clarificationContext ? ' ' + clarificationPrompt(session.clarificationContext) : '') };
    }

    case 'PROVIDE_MISSING_INFO': {
      if (session.state !== SESSION_STATES.CLARIFYING || !session.clarificationContext) {
        return {
          responseText: 'अभी कोई अधूरा खर्च नहीं है। नया खर्च बोलें।',
        };
      }

      const ctx = session.clarificationContext;
      if ((session.pendingAction?.expenses.length || 0) + clarificationSize(ctx) > MAX_BATCH_ITEMS) return { responseText: 'एक बार में अधिकतम 20 खर्च बोलें।', error: 'Batch item limit exceeded.' };
      const mf = missingFields?.[0];
      if ((ctx.category && mf?.category && ctx.category !== mf.category) || (ctx.amountPaise && mf?.amountPaise && ctx.amountPaise !== mf.amountPaise)) return { responseText: 'अधूरे खर्च की जानकारी अलग मिली। उसी खर्च की श्रेणी और रकम फिर बताइए।', error: 'Conflicting clarification.' };
      const category = ctx.category || mf?.category;
      const amountPaise = ctx.amountPaise || mf?.amountPaise;

      if (!category || !amountPaise) {
        session.clarificationContext = { ...ctx, field: category ? 'amount' : 'category', category, amountPaise };
        session.revision += 1;
        return { responseText: clarificationPrompt(session.clarificationContext) };
      }

      if (ctx.operation === 'correction') {
        const matches = (session.pendingAction?.expenses || []).filter(i => ctx.targetItemId ? i.id === ctx.targetItemId : i.category === ctx.targetCategory);
        if (matches.length !== 1) return { responseText: 'एक से ज्यादा खर्च हैं। किस खर्च को बदलना है, स्पष्ट बताइए।', error: 'Ambiguous clarification target.' };
        matches[0].amountPaise = amountPaise;
        session.pendingAction.totalPaise = session.pendingAction.expenses.reduce((sum, i) => sum + i.amountPaise, 0);
        session.clarificationContext = nextClarification(ctx);
        session.state = session.clarificationContext ? SESSION_STATES.CLARIFYING : SESSION_STATES.AWAITING_CONFIRMATION;
        session.revision += 1;
        return { responseText: buildConfirmationText(session.pendingAction.expenses, session.pendingAction.totalPaise, { clarifying: Boolean(session.clarificationContext) }) + (session.clarificationContext ? ' ' + clarificationPrompt(session.clarificationContext) : '') };
      }


      const existingItems = session.pendingAction?.expenses || [];
      const newItem = {
        id: crypto.randomUUID(),
        category,
        amountPaise,
        description: '',
      };
      const merged = [...existingItems, ...(ctx.deferredItems || []).map(e => ({ ...e, id: crypto.randomUUID() })), newItem];
      const totalPaise = merged.reduce((sum, item) => sum + item.amountPaise, 0);

      session.pendingAction = { expenses: merged, totalPaise };
      session.clarificationContext = nextClarification(ctx);
      session.state = session.clarificationContext ? SESSION_STATES.CLARIFYING : SESSION_STATES.AWAITING_CONFIRMATION;
      session.revision += 1;

      return { responseText: buildConfirmationText(merged, totalPaise, { clarifying: Boolean(session.clarificationContext) }) + (session.clarificationContext ? ' ' + clarificationPrompt(session.clarificationContext) : '') };
    }

    case 'CORRECT_EXPENSE': {
      if (ambiguities && ambiguities.length > 0) {
        return {
          responseText: 'किस खर्च को बदलना है? उस खर्च की श्रेणी और सही रकम फिर बताइए।',
          error: ambiguities[0].message,
        };
      }

      if (!session.pendingAction || session.pendingAction.expenses.length === 0) {
        return {
          responseText: 'सुधार करने के लिए अभी कोई लंबित खर्च नहीं है। पहले खर्च बोलें।',
          error: 'No pending expense to correct.',
        };
      }

      const items = [...session.pendingAction.expenses];
      for (const corr of corrections) {
        let targetIdx = -1;
        if (corr.targetItemId) {
          const target = items.find(i => i.id === corr.targetItemId);
          if (target && ((corr.targetCategory && corr.targetCategory !== target.category) || items.filter(i => i.category === target.category).length > 1)) {
            return { responseText: 'कृपया स्पष्ट करें कि किस खर्च को बदलना है।', error: 'Ambiguous or inconsistent correction target.' };
          }
          targetIdx = items.findIndex((i) => i.id === corr.targetItemId);
        } else if (corr.targetCategory) {
          const matches = items.filter((i) => i.category === corr.targetCategory);
          if (matches.length > 1) {
            return {
              responseText: `एक से अधिक ${CATEGORY_LABELS_HI[corr.targetCategory] || corr.targetCategory} खर्च हैं। कृपया स्पष्ट करें कि किसे बदलना है।`,
              error: 'Ambiguous correction target.',
            };
          }
          if (matches.length === 1) {
            targetIdx = items.findIndex((i) => i.id === matches[0].id);
          }
        }

        if (targetIdx === -1) {
          return {
            responseText: 'वह खर्च लंबित सूची में नहीं मिला। कृपया फिर से बताएं।',
            error: 'Correction target not found in pending expenses.',
          };
        }

        items[targetIdx] = {
          ...items[targetIdx],
          ...(corr.newCategory ? { category: corr.newCategory } : {}),
          ...(corr.newAmountPaise !== undefined ? { amountPaise: corr.newAmountPaise } : {}),
          ...(corr.newDescription !== undefined ? { description: corr.newDescription } : {}),
        };
      }

      const totalPaise = items.reduce((sum, item) => sum + item.amountPaise, 0);
      session.pendingAction = { expenses: items, totalPaise };
      session.state = session.clarificationContext ? SESSION_STATES.CLARIFYING : SESSION_STATES.AWAITING_CONFIRMATION;
      session.revision += 1;
      if (session.clarificationContext) return { responseText: 'सुधार हो गया। ' + clarificationPrompt(session.clarificationContext) };

      return { responseText: buildConfirmationText(items, totalPaise, { correctedItems: items.filter(i => corrections.some(c => c.targetItemId === i.id || c.targetCategory === i.category)) }) };
    }

    case 'REMOVE_PENDING_EXPENSE': {
      if (!session.pendingAction || session.pendingAction.expenses.length === 0) {
        return { responseText: 'हटाने के लिए कोई लंबित खर्च नहीं है।' };
      }

      let items = [...session.pendingAction.expenses];
      for (const target of removeTargets) {
        if (target.targetItemId) {
          items = items.filter((i) => i.id !== target.targetItemId);
        } else if (target.targetCategory) {
          if (items.filter(i => i.category === target.targetCategory).length !== 1) return { responseText: 'कृपया स्पष्ट करें कि कौन सा खर्च हटाना है।', error: 'Ambiguous or missing removal target.' };
          const idx = items.findIndex((i) => i.category === target.targetCategory);
          if (idx !== -1) items.splice(idx, 1);
        }
      }

      session.revision += 1;
      if (items.length === 0) {
        session.pendingAction = null;
        session.state = session.clarificationContext ? SESSION_STATES.CLARIFYING : SESSION_STATES.IDLE;
        if (session.clarificationContext) return { responseText: 'वह खर्च हटा दिया। अधूरे खर्च की जानकारी अभी बाकी है।' };
        return { responseText: 'सभी लंबित खर्च हटा दिए गए हैं।' };
      }

      const totalPaise = items.reduce((sum, item) => sum + item.amountPaise, 0);
      session.pendingAction = { expenses: items, totalPaise };
      session.state = session.clarificationContext ? SESSION_STATES.CLARIFYING : SESSION_STATES.AWAITING_CONFIRMATION;
      if (session.clarificationContext) return { responseText: 'वह खर्च हटा दिया। अधूरे खर्च की रकम या श्रेणी बताइए।' };
      return { responseText: buildConfirmationText(items, totalPaise) };
    }

    case 'CONFIRM': {
      if (session.state !== SESSION_STATES.AWAITING_CONFIRMATION || !session.pendingAction || session.clarificationContext) {
        return {
          responseText: session.clarificationContext ? clarificationPrompt(session.clarificationContext) : 'सेव करने के लिए अभी कोई लंबित खर्च नहीं है। पहले खर्च बोलें।',
          error: 'Nothing pending to confirm.',
        };
      }

      // If no real persistence executor is wired (M1 diagnostic mode), NEVER report saved!
      if (!actionExecutor || typeof actionExecutor.commitExpenses !== 'function') {
        return {
          responseText: 'कन्फर्मेशन प्राप्त हुआ। M1 डायग्नोस्टिक मोड में डेटाबेस सेव सक्रिय नहीं है (M2 में जुड़ेगा)।',
          persistenceSkipped: true,
        };
      }

      session.state = SESSION_STATES.COMMITTING;
      try {
        const commitResult = await actionExecutor.commitExpenses({
          sessionId: session.id,
          commitId: session.commitId,
          expenses: session.pendingAction.expenses,
          totalPaise: session.pendingAction.totalPaise,
          provider,
        });

        if (!commitResult?.success || !commitResult.batchId) {
          // Preserve draft on recoverable commit failure
          session.state = SESSION_STATES.AWAITING_CONFIRMATION;
          return {
            responseText: 'डेटाबेस में सेव नहीं हो सका। आपका खर्च सुरक्षित है, कृपया दोबारा "हां सेव कर दो" बोलें।',
            error: commitResult?.error || 'Persistence failed.',
          };
        }

        const savedTotal = session.pendingAction.totalPaise;
        session.state = SESSION_STATES.COMPLETED;
        session.pendingAction = null;
        session.revision += 1;
        return {
          responseText: `${formatPaiseAsRupees(savedTotal)} रुपये के खर्च सेव हो गए।`,
          savedBatchId: commitResult.batchId,
        };
      } catch (err) {
        session.state = SESSION_STATES.AWAITING_CONFIRMATION;
        return {
          responseText: 'सेव करते समय तकनीकी त्रुटि आई। कृपया दोबारा प्रयास करें।',
          error: 'Persistence executor failed.',
        };
      }
    }

    case 'CANCEL': {
      if (session.clarificationContext && /^(?:नहीं|ना|no|nahi|अभी नहीं)$/i.test(normalizeTranscript(transcript).replace(/[,!?]/g, '').trim())) {
        const ctx = session.clarificationContext;
        const items = [...(session.pendingAction?.expenses || []), ...(ctx.deferredItems || []).map(e => ({ ...e, id: crypto.randomUUID() }))];
        session.pendingAction = items.length ? { expenses: items, totalPaise: items.reduce((sum, i) => sum + i.amountPaise, 0) } : null;
        session.clarificationContext = nextClarification(ctx);
        session.state = session.clarificationContext ? SESSION_STATES.CLARIFYING : items.length ? SESSION_STATES.AWAITING_CONFIRMATION : SESSION_STATES.IDLE;
        session.revision += 1;
        return { responseText: 'ठीक है, वह अधूरा खर्च छोड़ दिया। बाकी सूची बनी हुई है। ' + (session.clarificationContext ? clarificationPrompt(session.clarificationContext) : items.length ? buildConfirmationText(items, session.pendingAction.totalPaise) : 'नया खर्च बोल सकते हैं।') };
      }
      const hadPending = Boolean(session.pendingAction || session.clarificationContext);
      if (!hadPending) return { responseText: 'अभी कोई लंबित खर्च नहीं है। सेव किया हिसाब नहीं बदला है।' };
      session.pendingAction = null;
      session.clarificationContext = null;
      session.state = SESSION_STATES.CANCELLED;
      session.commitId = crypto.randomUUID();
      session.revision += 1;
      return {
        responseText: hadPending ? 'ठीक है, यह खर्च रद्द कर दिया गया है।' : 'अभी कोई लंबित खर्च नहीं है।',
      };
    }

    case 'REVIEW_PENDING': {
      return { responseText: session.pendingAction ? buildConfirmationText(session.pendingAction.expenses, session.pendingAction.totalPaise, { full: true }) : 'अभी कोई लंबित खर्च नहीं है।' };
    }

    case 'QUERY_EXPENSES':
    case 'QUERY_BALANCE':
    case 'QUERY_LAST_EXPENSE': {
      // Read-only queries MUST NOT mutate pending drafts or state
      if (actionExecutor && typeof actionExecutor.executeQuery === 'function') {
        const queryRes = await actionExecutor.executeQuery(intent, intentData.queryFilters);
        return { responseText: queryRes.responseText };
      }
      return {
        responseText: 'यह रीड-ओनली क्वेरी पहचान ली गई है। वास्तविक ट्रिप बैलेंस और इतिहास M2 में जुड़ेगा।',
      };
    }

    case 'HELP': {
      return {
        responseText: 'आप ऐसे बोल सकते हैं: "डीजल में 3000 और खाना में 200 लगे", "डीजल 4200 था", "हां सेव कर दो", या "कितना पैसा बचा है?"।',
      };
    }

    default: {
      return {
        responseText: 'माफ़ कीजिए, समझ नहीं आया। कृपया दोबारा स्पष्ट बोलें, जैसे "डीजल 3000 रुपये"।',
        error: 'Intent could not be resolved.',
      };
    }
  }
}

function buildConfirmationText(items, totalPaise, { addedItems = [], correctedItems = [], full = false, clarifying = false } = {}) {
  if (clarifying) return `${items.map(i => `${CATEGORY_LABELS_HI[i.category]} ${formatPaiseAsRupees(i.amountPaise)}`).join(' और ')}। कुल ${formatPaiseAsRupees(totalPaise)} रुपये अभी लंबित हैं।`;
  if (correctedItems.length) {
    const changes = correctedItems.map(i => `${CATEGORY_LABELS_HI[i.category]} ${formatPaiseAsRupees(i.amountPaise)}`).join(' और ');
    return `${changes} कर दिया। नया कुल ${formatPaiseAsRupees(totalPaise)} रुपये। सेव कर दूँ?`;
  }
  if (items.length > 3 && !full) {
    const added = addedItems.length === 1 ? `${CATEGORY_LABELS_HI[addedItems[0].category]} ${formatPaiseAsRupees(addedItems[0].amountPaise)} रुपये जोड़े। ` : addedItems.length ? `${addedItems.length} खर्च जोड़े। ` : '';
    return `${added}${items.length} लंबित खर्च, कुल ${formatPaiseAsRupees(totalPaise)} रुपये। पूरी सूची के लिए "पूरा लंबित हिसाब" बोलें। सेव कर दूँ?`;
  }
  const parts = items.map(
    (item) => `${CATEGORY_LABELS_HI[item.category] || item.category} ${formatPaiseAsRupees(item.amountPaise)}`
  );
  return `${parts.join(' और ')}। कुल ${formatPaiseAsRupees(totalPaise)} रुपये। सेव कर दूँ? और खर्च हो तो बोलें।`;
}

function clarificationSize(ctx) {
  return ctx ? (ctx.operation === 'correction' ? 0 : 1) + (ctx.deferredItems?.length || 0) + (ctx.queue || []).reduce((sum, item) => sum + clarificationSize(item), 0) : 0;
}
function nextClarification(ctx) {
  const [next, ...queue] = ctx.queue || [];
  return next ? { ...next, queue } : null;
}
function clarificationPrompt(ctx) {
  if (ctx.field === 'category') return `${ctx.amountPaise ? formatPaiseAsRupees(ctx.amountPaise) + ' रुपये ' : 'ये पैसे '}किस चीज़ में खर्च हुए?${ctx.candidateCategories?.length ? ' ' + ctx.candidateCategories.map(c => CATEGORY_LABELS_HI[c]).join(' या ') + '?' : ''}`;
  const label = ctx.category ? CATEGORY_LABELS_HI[ctx.category] + ' का खर्च समझ आया। ' : '';
  return label + (ctx.candidates?.length > 1 ? 'आवाज़ के विकल्पों में ' + ctx.candidates.map(formatPaiseAsRupees).join(' या ') + ' रुपये मिले। सही रकम बोलें।' : 'सही रकम बताइए। कितने रुपये लगे?');
}
function retainClarification(session, ctx, error) {
  const current = session.clarificationContext;
  const same = current && current.field === ctx.field && current.category === ctx.category && current.amountPaise === ctx.amountPaise;
  if ((session.pendingAction?.expenses.length || 0) + (same ? clarificationSize(current) : clarificationSize(current) + clarificationSize(ctx)) > MAX_BATCH_ITEMS) return { responseText: 'एक बार में अधिकतम 20 खर्च बोलें।', error: 'Batch item limit exceeded.' };
  if (!current && !session.pendingAction) session.commitId = crypto.randomUUID();
  session.clarificationContext = same ? { ...current, ...ctx, deferredItems: current.deferredItems || ctx.deferredItems, queue: current.queue || [] }
    : current ? { ...current, queue: [...(current.queue || []), ctx] } : ctx;
  session.state = SESSION_STATES.CLARIFYING; session.revision += 1;
  return { responseText: clarificationPrompt(session.clarificationContext), ...(error ? { error } : {}) };
}
