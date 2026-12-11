// Thin fetch wrapper: cookie auth (httpOnly) + CSRF header on every unsafe request.
export const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
let csrfToken = '';
export const setCsrf = (t: string) => { csrfToken = t; };

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

type Opts = { method?: string; body?: unknown; form?: FormData; query?: Record<string, string | number | undefined | null> };

export async function api<T = any>(path: string, opts: Opts = {}): Promise<T> {
  const { method = 'GET', body, form, query } = opts;
  const qs = query ? '?' + new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => [k, String(v)])).toString() : '';
  const headers: Record<string, string> = {};
  if (method !== 'GET') headers['X-CSRF-Token'] = csrfToken;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${API_BASE}/api${path}${qs === '?' ? '' : qs}`, { method, headers, credentials: 'include', body: form ?? (body !== undefined ? JSON.stringify(body) : undefined) });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error || `Request failed (${res.status})`);
  return data as T;
}

/** Uploaded images may be relative (/uploads/...) when Cloudinary isn't configured. */
export const assetUrl = (u?: string | null) => (!u ? '' : u.startsWith('/uploads') ? API_BASE + u : u);
export const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');
