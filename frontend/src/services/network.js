export const REQUEST_TIMEOUT_MS = 20000;
export const RATE_LIMIT_MESSAGE = 'अभी थोड़ी ज़्यादा रिक्वेस्ट हो गई हैं। कुछ सेकंड बाद फिर कोशिश करें। आपका हिसाब सुरक्षित है।';
const cooldowns = new Map();
const identity = options => options.headers?.Authorization || 'anonymous';
const bucket = (url, options) => `${identity(options)}:${(options.method || 'GET') === 'GET' ? 'reads' : String(url).includes('/voice/') ? 'voice' : String(url).includes('/auth/demo') ? 'demo' : 'reads'}`;
export function rateLimitError(response, data = {}) {
  const retry = response.headers?.get?.('Retry-After');
  const seconds = retry && /^\d+$/.test(retry) ? Number(retry) : retry ? Math.max(1, Math.ceil((Date.parse(retry) - Date.now()) / 1000)) : data.error?.retryAfterSeconds || 30;
  const retryAfterSeconds = Number.isFinite(seconds) ? Math.max(1, seconds) : 30;
  return Object.assign(new Error(data.error?.code === 'SESSION_TURN_LIMIT' ? 'इस बातचीत की सीमा पूरी हुई। सेव किया हिसाब सुरक्षित है। लंबित सूची जाँचकर नई बातचीत शुरू करें।' : RATE_LIMIT_MESSAGE), { status: 429, code: data.error?.code || 'RATE_LIMITED', retryAfterSeconds, retryAt: Date.now() + retryAfterSeconds * 1000 });
}

// Bound headers AND JSON-body reads. Aborting a request never proves a write failed.
export async function fetchJSON(url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  for (const [key, until] of cooldowns) if (until <= Date.now()) cooldowns.delete(key);
  const key = bucket(url, options), allKey = `${identity(options)}:all`, until = Math.max(cooldowns.get(key) || 0, cooldowns.get(allKey) || 0);
  if (until > Date.now()) throw Object.assign(new Error(RATE_LIMIT_MESSAGE), { status: 429, code: 'RATE_LIMITED', retryAt: until, retryAfterSeconds: Math.ceil((until - Date.now()) / 1000) });
  const controller = new AbortController();
  const signal = options.signal;
  const aborted = () => controller.abort(signal.reason);
  if (signal?.aborted) aborted();
  else signal?.addEventListener('abort', aborted, { once: true });
  let timer;
  const timeoutError = Object.assign(new Error('सर्वर से जवाब आने में देर हुई। सेव की स्थिति जाँचें।'), { code: 'REQUEST_TIMEOUT' });
  try {
    // Race as well as abort: browser/provider implementations must not hold the UI forever.
    const request = (async () => {
      const response = await fetch(url, { ...options, signal: controller.signal });
      if (response.status === 429) {
        // Middleware rejects before a turn executes. Never schedule an automatic
        // write retry, and keep the original request identity for explicit retry.
        let body = {};
        try { body = await response.json(); } catch { /* Proxy may return plain text. */ }
        const error = rateLimitError(response, body);
        if (error.code !== 'SESSION_TURN_LIMIT') cooldowns.set(['authenticated', 'public'].includes(body.error?.policy) ? allKey : key, error.retryAt);
        throw error;
      }
      let data;
      try { data = await response.json(); }
      catch { throw Object.assign(new Error('सर्वर से सही जवाब नहीं मिला। फिर कोशिश करें।'), { status: response.status }); }
      return { response, data };
    })();
    const deadline = new Promise((_, reject) => {
      timer = setTimeout(() => { reject(timeoutError); controller.abort(); }, timeoutMs);
    });
    return await Promise.race([request, deadline]);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', aborted);
  }
}
