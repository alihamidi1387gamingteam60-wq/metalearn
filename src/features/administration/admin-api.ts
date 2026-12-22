import { currentUser, AuthApiError } from '@/features/auth/auth-api';
/** Authenticated, uncached owner API reads. */
export async function adminGet<T>(path: string): Promise<T> {
  async function read() {
    const response = await fetch(`/api/v1/admin/${path}`, { credentials: 'same-origin', cache: 'no-store' });
    if (!response.ok) throw new AuthApiError(response.status, 'request');
    return response.json() as Promise<{ data: T }>;
  }
  try { return (await read()).data; }
  catch (error) {
    if (!(error instanceof AuthApiError) || error.status !== 401 || !await currentUser()) throw error;
    return (await read()).data;
  }
}

/** Privileged writes require CSRF and are never replayed automatically. */
export async function adminPut<T>(path: string, body: unknown): Promise<T> {
  const csrf = await fetch('/api/v1/admin/csrf', { credentials:'same-origin', cache:'no-store' });
  if (!csrf.ok) throw new AuthApiError(csrf.status, 'csrf');
  const token: unknown = (await csrf.json())?.data?.csrfToken;
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw new AuthApiError(0, 'csrf');
  const response = await fetch(`/api/v1/admin/${path}`, { method:'PUT', credentials:'same-origin', cache:'no-store', headers:{'Content-Type':'application/json','X-CSRF-Token':token}, body:JSON.stringify(body) });
  if (!response.ok) throw new AuthApiError(response.status, 'request');
  return response.json() as Promise<T>;
}
