// Calls to the Operartis backend. Requests go through operartis-api.js (session
// cookie, CSRF token, re-authentication); the fallback covers a page that loads
// without it.

const unsafeMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const isLocalDevelopment = () => typeof window !== 'undefined' && ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/** Turn a FastAPI error body into one readable sentence. */
export function apiErrorMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== 'object') return fallback;
  const detail = (payload as { detail?: unknown }).detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail.map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object') return String((item as { msg?: unknown }).msg || (item as { message?: unknown }).message || '');
      return '';
    }).filter(Boolean).join(' ') || fallback;
  }
  if (detail && typeof detail === 'object') {
    const value = detail as { message?: unknown; msg?: unknown; errors?: Array<{ message?: string }> };
    if (typeof value.message === 'string') return value.message;
    if (typeof value.msg === 'string') return value.msg;
    if (Array.isArray(value.errors)) return value.errors.map((item) => item.message).filter(Boolean).join(' ') || fallback;
  }
  return fallback;
}

async function fallbackFetch(path: string, init: RequestInit): Promise<Response> {
  const method = String(init.method || 'GET').toUpperCase();
  const headers = new Headers(init.headers || {});
  if (unsafeMethods.has(method) && !headers.has('X-CSRF-Token')) {
    let token = sessionStorage.getItem('operartis_csrf_token') || '';
    if (!token) {
      const me = await fetch('/auth/me', { credentials: 'include' });
      if (me.ok) {
        token = ((await me.json()) as { csrf_token?: string }).csrf_token || '';
        if (token) sessionStorage.setItem('operartis_csrf_token', token);
      }
    }
    if (token) headers.set('X-CSRF-Token', token);
  }
  return fetch(path, { ...init, headers, credentials: 'include' });
}

/**
 * An API client for one module. `prefix` is the module's first path segment
 * (for example "/inventory"). On a local dev server those paths are sent as
 * "/api/inventory/…" so they do not collide with the page's own address; the
 * dev server strips "/api" again. Without a prefix every path is sent as it is.
 */
export function createApi(prefix?: string) {
  const endpoint = (path: string) => (prefix && isLocalDevelopment() && path.startsWith(prefix) ? `/api${path}` : path);

  async function send(path: string, init: RequestInit = {}): Promise<Response> {
    const resolved = endpoint(path);
    const response = window.OperartisApi?.apiFetch
      ? await window.OperartisApi.apiFetch(resolved, init)
      : await fallbackFetch(resolved, init);
    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      throw new ApiError(apiErrorMessage(payload, `${response.status} ${response.statusText || 'Request failed'}`), response.status);
    }
    return response;
  }

  return {
    get: async <T>(path: string): Promise<T> => (await send(path)).json() as Promise<T>,
    post: async <T>(path: string, body?: unknown): Promise<T> => (await send(path, {
      method: 'POST',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })).json() as Promise<T>,
    patch: async <T>(path: string, body: unknown): Promise<T> => (await send(path, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })).json() as Promise<T>,
    delete: async <T>(path: string): Promise<T> => (await send(path, { method: 'DELETE' })).json() as Promise<T>,
    /** GET that answers with a file; saves it under the server's filename. */
    getForDownload: async (path: string, fallbackFilename: string): Promise<void> => {
      const response = await send(path);
      const disposition = response.headers.get('Content-Disposition') || '';
      saveBlob(await response.blob(), disposition.match(/filename="?([^";]+)"?/i)?.[1] || fallbackFilename);
    },
    /** POST of a form with files; the browser sets the multipart content type itself. */
    postForm: async <T>(path: string, form: FormData): Promise<T> => (await send(path, { method: 'POST', body: form })).json() as Promise<T>,
    /** POST that answers with a file; saves it under the server's filename. */
    postForDownload: async (path: string, body: unknown, fallbackFilename: string): Promise<void> => {
      const response = await send(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const disposition = response.headers.get('Content-Disposition') || '';
      const filename = disposition.match(/filename="?([^";]+)"?/i)?.[1] || fallbackFilename;
      saveBlob(await response.blob(), filename);
    },
  };
}

export function saveBlob(blob: Blob, filename: string): void {
  if (window.OperartisSecurity?.downloadBlob) {
    window.OperartisSecurity.downloadBlob(blob, filename);
    return;
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

export const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

/**
 * Asks how a calculation is doing. It goes on on the server whether or not we hear from it, so half a minute of
 * silence is ridden out: a new version going live, a lost connection, or too many requests from this network (429),
 * which is why the waits get longer. Any other refusal (4xx) counts at once.
 */
export async function askAgain<T>(ask: () => Promise<T>, wait: (ms: number) => Promise<void> = sleep): Promise<T> {
  for (let pause = 1000; ; pause *= 2) {
    try {
      return await ask();
    } catch (error) {
      const refused = error instanceof ApiError && error.status < 500 && error.status !== 429;
      if (refused || pause > 16_000) throw error;
      await wait(pause);
    }
  }
}
