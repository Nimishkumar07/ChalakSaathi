import { AUTH_KEY, demoApi } from './demoApi.js';

export async function openOwnerWindow(auth) {
  const child = window.open('about:blank', '_blank');
  if (!child) throw new Error('Allow this site to open a new tab, then try again.');
  try {
    const owner = await demoApi(auth, '/auth/demo', { method: 'POST', body: JSON.stringify({ role: 'owner' }) });
    if (child.closed) return;
    if (child.location.href !== 'about:blank') throw new Error('The new tab changed. Please try again.');
    // Same-origin blank window only. No URL credentials, localStorage or message listener.
    child.sessionStorage.setItem(AUTH_KEY, JSON.stringify(owner));
    child.opener = null;
    child.location.replace(new URL('/owner', window.location.origin).href);
  } catch (error) {
    try { if (child.location.href === 'about:blank') child.close(); } catch { /* User navigated the tab elsewhere. */ }
    throw error;
  }
}
