import { fetchJSON } from './network.js';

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
  const { response, data } = await fetchJSON(`/api/v1${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: `Bearer ${auth.token}` } : {}), ...options.headers },
  });
  if (!response.ok || !data.success) throw Object.assign(new Error(data?.error?.message || 'Request failed.'), { status: response.status, code: data?.error?.code });
  return data;
}
