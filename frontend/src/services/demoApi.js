export const AUTH_KEY = 'chalaksaathi-m2-demo';
export const voiceStorageKey = workspaceId => `chalaksaathi-m2-voice-${workspaceId}`;
export function readDemoAuth() {
  try {
    const value = JSON.parse(sessionStorage.getItem(AUTH_KEY));
    return value?.token && value?.workspaceId && ['driver', 'owner'].includes(value?.user?.role) ? value : null;
  } catch { return null; }
}
export function saveDemoAuth(auth) {
  sessionStorage.setItem(AUTH_KEY, JSON.stringify(auth));
  window.dispatchEvent(new Event('chalaksaathi:auth'));
}
export async function demoApi(auth, path, options = {}) {
  const response = await fetch(`/api/v1${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: `Bearer ${auth.token}` } : {}), ...options.headers },
  });
  let data;
  try { data = await response.json(); } catch { throw Object.assign(new Error('सर्वर से जवाब नहीं मिला। कनेक्शन जाँचकर फिर कोशिश करें।'), { status: response.status }); }
  if (!response.ok || !data.success) throw Object.assign(new Error(data?.error?.message || 'Request failed.'), { status: response.status, code: data?.error?.code });
  return data;
}
