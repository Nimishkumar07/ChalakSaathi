import { normalizeTranscript } from '../parsers/transcriptNormalizer.js';
import { parseWithRules } from './rulesProvider.js';
import { parseWithGemini, isGeminiConfigured } from './geminiProvider.js';

/**
 * Routes a transcript through deterministic rules first, escalating to Gemini
 * only if rules cannot completely resolve the transcript and Gemini is configured.
 *
 * @param {string} rawTranscript
 * @param {{ state?: string, pendingItems?: Array }} context
 * @param {{ geminiClient?: any, forceGemini?: boolean, timeoutMs?: number }} options
 */
export async function routeVoiceTranscript(rawTranscript, context = {}, options = {}) {
  const normalizedTranscript = normalizeTranscript(rawTranscript);
  const rulesResult = parseWithRules(rawTranscript, context);

  const hasUnresolvedParts = Boolean(rulesResult.unresolvedText && rulesResult.unresolvedText.length > 0);
  const needsSemanticFallback =
    rulesResult.intent === 'UNKNOWN' ||
    hasUnresolvedParts;

  // Confirmation authority comes only from exact deterministic utterances.
  if (['CONFIRM', 'CANCEL', 'HELP', 'REVIEW_PENDING'].includes(rulesResult.intent) || (rulesResult.ambiguities.length && !rulesResult.unresolvedText)) {
    return { provider: 'rules', normalizedTranscript, intentData: rulesResult, fallbackReason: null };
  }

  // 1. If rules resolved the command cleanly, use rules immediately
  if (!needsSemanticFallback && !options.forceGemini) {
    return {
      provider: 'rules',
      normalizedTranscript,
      intentData: rulesResult,
      fallbackReason: null,
    };
  }

  // 2. Escalate to Gemini if configured (or if a mock client is injected for tests)
  const canUseGemini = options.allowGemini !== false && (Boolean(options.geminiClient) || isGeminiConfigured());
  if (canUseGemini) {
    const geminiRes = await parseWithGemini(normalizedTranscript, context, {
      client: options.geminiClient,
      timeoutMs: options.timeoutMs,
    });

    if (geminiRes.ok && ['CONFIRM', 'CANCEL'].includes(geminiRes.data.intent)) {
      geminiRes.ok = false;
      geminiRes.errorCode = 'GEMINI_UNAUTHORIZED_CONTROL';
    }
    if (geminiRes.ok) {
      return {
        provider: 'gemini',
        normalizedTranscript,
        intentData: geminiRes.data,
        fallbackReason: null,
      };
    }

    // Gemini failed / timed out / returned invalid schema:
    // Never accept a partial rules result if meaningful parts were unresolved.
    return {
      provider: 'rules',
      normalizedTranscript,
      intentData: hasUnresolvedParts
        ? {
            ...rulesResult,
            intent: 'UNKNOWN',
            expenses: [],
            ambiguities: [
              ...rulesResult.ambiguities,
              {
                type: 'UNRESOLVED_FRAGMENT',
                message: 'Could not completely understand the command. Please repeat clearly.',
              },
            ],
          }
        : rulesResult,
      fallbackReason: geminiRes.errorCode,
      providerError: geminiRes.message,
    };
  }

  // 3. Keyless mode (Gemini not configured):
  // Do not accept a partial rules result as a complete interpretation if unresolved text remains.
  if (hasUnresolvedParts && rulesResult.expenses.length > 0) {
    return {
      provider: 'rules',
      normalizedTranscript,
      intentData: {
        ...rulesResult,
        intent: 'UNKNOWN',
        expenses: [],
        ambiguities: [
          ...rulesResult.ambiguities,
          {
            type: 'UNRESOLVED_FRAGMENT',
            message: `Some parts could not be understood ("${rulesResult.unresolvedText}"). Please repeat clearly.`,
          },
        ],
      },
      fallbackReason: 'GEMINI_UNAVAILABLE',
    };
  }

  return {
    provider: 'rules',
    normalizedTranscript,
    intentData: rulesResult,
    fallbackReason: needsSemanticFallback ? 'GEMINI_UNAVAILABLE' : null,
  };
}
