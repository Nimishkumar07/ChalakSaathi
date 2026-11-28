import { z } from 'zod';

/**
 * Canonical expense categories from PRD.md & ARCHITECTURE.md
 */
export const EXPENSE_CATEGORIES = [
  'fuel',
  'toll',
  'food',
  'maintenance',
  'loading',
  'parking',
  'other',
];

/**
 * Documented intents from API_SPEC.md
 */
export const VOICE_INTENTS = [
  'ADD_EXPENSE',
  'CORRECT_EXPENSE',
  'REMOVE_PENDING_EXPENSE',
  'CONFIRM',
  'CANCEL',
  'PROVIDE_MISSING_INFO',
  'QUERY_EXPENSES',
  'QUERY_BALANCE',
  'QUERY_LAST_EXPENSE',
  'HELP',
  'REVIEW_PENDING',
  'UNKNOWN',
];

/**
 * Business limits for monetary validation (integer paise).
 * Max single expense: ₹10,00,000 (100,000,000 paise) — prevents accidental or absurd amounts.
 */
export const MAX_AMOUNT_PAISE = 100_000_000;
export const MAX_BATCH_ITEMS = 20;

export const CategorySchema = z.enum(EXPENSE_CATEGORIES);
export const IntentTypeSchema = z.enum(VOICE_INTENTS);

export const PositivePaiseSchema = z
  .number()
  .int('Amount must be an integer in paise')
  .positive('Amount must be greater than zero')
  .max(MAX_AMOUNT_PAISE, 'Amount exceeds maximum allowed limit');

export const ParsedExpenseItemSchema = z.strictObject({
  category: CategorySchema,
  amountPaise: PositivePaiseSchema,
  description: z.string().trim().max(200).optional().default(''),
});

export const CorrectionItemSchema = z.strictObject({
  targetItemId: z.string().trim().min(1).max(100).optional(),
  targetCategory: CategorySchema.optional(),
  newCategory: CategorySchema.optional(),
  newAmountPaise: PositivePaiseSchema.optional(),
  newDescription: z.string().trim().max(200).optional(),
}).refine(
  (c) => c.newAmountPaise !== undefined || c.newCategory !== undefined || c.newDescription !== undefined,
  { message: 'Correction must specify at least one updated field' }
);

export const MissingFieldSchema = z.strictObject({
  field: z.enum(['amount', 'category']),
  category: CategorySchema.optional(),
  amountPaise: PositivePaiseSchema.optional(),
  fragment: z.string().trim().max(200).optional(),
}).refine(m => m.field === 'amount' ? Boolean(m.category) : m.amountPaise !== undefined, { message: 'Missing field must include its known category or amount' });

export const AmbiguitySchema = z.strictObject({
  type: z.enum(['AMBIGUOUS_CORRECTION_TARGET', 'AMBIGUOUS_AMOUNT', 'AMBIGUOUS_CATEGORY', 'UNRESOLVED_FRAGMENT']),
  message: z.string().trim().max(300),
  candidateIds: z.array(z.string().max(100)).max(MAX_BATCH_ITEMS).optional(),
  fragment: z.string().trim().max(200).optional(),
});

export const QueryFiltersSchema = z.strictObject({
  metric: z.enum(['advance', 'balance']).optional(),
  period: z.enum(['today', 'trip', 'all']).optional(),
  category: CategorySchema.optional(),
});

/**
 * Strict structured output contract shared by both Rules and Gemini providers.
 */
export const VoiceIntentOutputSchema = z.strictObject({
  intent: IntentTypeSchema,
  expenses: z.array(ParsedExpenseItemSchema).max(MAX_BATCH_ITEMS).default([]),
  corrections: z.array(CorrectionItemSchema).max(MAX_BATCH_ITEMS).default([]),
  removeTargets: z.array(z.strictObject({
    targetItemId: z.string().trim().min(1).max(100).optional(),
    targetCategory: CategorySchema.optional(),
  })).max(MAX_BATCH_ITEMS).default([]),
  missingFields: z.array(MissingFieldSchema).max(MAX_BATCH_ITEMS).default([]),
  ambiguities: z.array(AmbiguitySchema).max(MAX_BATCH_ITEMS).default([]),
  queryFilters: QueryFiltersSchema.optional(),
  confidence: z.number().min(0).max(1).optional().default(1),
  unresolvedText: z.string().trim().max(500).optional(),
});

/**
 * Validates raw provider output against VoiceIntentOutputSchema.
 * Returns { ok: true, data } or { ok: false, error }.
 */
export function validateProviderOutput(raw) {
  const result = VoiceIntentOutputSchema.safeParse(raw);
  if (!result.success) {
    return {
      ok: false,
      error: result.error.issues.map((i) => `${i.path.join('.') || 'root'}: ${i.message}`).join('; '),
    };
  }
  return { ok: true, data: result.data };
}
