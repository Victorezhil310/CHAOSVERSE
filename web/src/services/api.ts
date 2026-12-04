const ACCESS_KEY = 'cv_access_token';
const REFRESH_KEY = 'cv_refresh_token';
const API_BASE_KEY = 'cv_api_base';

const ENV_API_BASE = (import.meta.env?.VITE_API_BASE || '').replace(/\/+$/, '');

export function getApiBase(): string {
  const stored = localStorage.getItem(API_BASE_KEY);
  return (stored ? stored.trim() : ENV_API_BASE).replace(/\/+$/, '');
}

export function setApiBase(url: string) {
  const clean = url.trim().replace(/\/+$/, '');
  if (clean) localStorage.setItem(API_BASE_KEY, clean);
  else localStorage.removeItem(API_BASE_KEY);
}

// Auto-resolves via Vite dev proxy (/api -> 127.0.0.1:8000) or configurable VITE_API_BASE
export const API_BASE = ENV_API_BASE;

export function getTokens() {
  return {
    access: localStorage.getItem(ACCESS_KEY),
    refresh: localStorage.getItem(REFRESH_KEY)
  };
}

export function setTokens(access: string, refresh: string) {
  localStorage.setItem(ACCESS_KEY, access);
  localStorage.setItem(REFRESH_KEY, refresh);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

async function rawFetch(path: string, init: RequestInit = {}, auth = true): Promise<Response> {
  const headers = new Headers(init.headers || {});
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (auth) {
    const { access } = getTokens();
    if (access) headers.set('Authorization', `Bearer ${access}`);
  }
  return fetch(`${getApiBase()}${path}`, { ...init, headers });
}

export async function apiRequest<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
  let res = await rawFetch(path, init, auth);
  if (res.status === 401 && auth) {
    const { refresh } = getTokens();
    if (refresh) {
      const refRes = await rawFetch(
        '/api/auth/refresh',
        { method: 'POST', body: JSON.stringify({ refresh_token: refresh }) },
        false
      );
      if (refRes.ok) {
        const pair = (await refRes.json()) as { access_token: string; refresh_token: string };
        setTokens(pair.access_token, pair.refresh_token);
        res = await rawFetch(path, init, true);
      } else {
        clearTokens();
      }
    }
  }
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const j = await res.json();
      msg = j.detail || msg;
    } catch {
      // ignore parse failure
    }
    throw new Error(msg);
  }
  return (await res.json()) as T;
}
