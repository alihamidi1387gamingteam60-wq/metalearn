import { currentUser, AuthApiError } from '@/features/auth/auth-api';
/** Authenticated, uncached owner API reads. */
export async function adminGet<T>(path: string): Promise<T> {
  async function read() {
    const response = await fetch(`/api/v1/admin/${path}`, { credentials: 'same-origin', cache: 'no-store' });
    if (!response.ok) {
      const body:unknown=await response.json().catch(()=>null);
      const code=(body as {error?:{code?:unknown}} | null)?.error?.code;
      throw new AuthApiError(response.status, 'request', typeof code==='string'&&/^[A-Z_]{1,40}$/.test(code)?code:undefined);
    }
    return response.json() as Promise<{ data: T }>;
  }
  try { return (await read()).data; }
  catch (error) {
    if (!(error instanceof AuthApiError) || error.status !== 401 || !await currentUser()) throw error;
    return (await read()).data;
  }
}

/** Privileged writes require CSRF and are never replayed automatically. */
async function adminWrite<T>(path: string, method:'PUT'|'DELETE'|'POST', body: unknown): Promise<T> {
  const csrf = await fetch('/api/v1/admin/csrf', { credentials:'same-origin', cache:'no-store' });
  if (!csrf.ok) throw new AuthApiError(csrf.status, 'csrf');
  const token: unknown = (await csrf.json())?.data?.csrfToken;
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw new AuthApiError(0, 'csrf');
  const response = await fetch(`/api/v1/admin/${path}`, { method, credentials:'same-origin', cache:'no-store', headers:{'Content-Type':'application/json','X-CSRF-Token':token}, body:JSON.stringify(body) });
  if (!response.ok) throw new AuthApiError(response.status, 'request');
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
export function adminPost<T>(path:string, body:unknown):Promise<T> { return adminWrite<T>(path, 'POST', body); }
export function adminPut<T>(path:string, body:unknown):Promise<T> { return adminWrite<T>(path, 'PUT', body); }
export function adminDelete(path:string, body:unknown):Promise<void> { return adminWrite<void>(path, 'DELETE', body); }

/** Returns the response for operations that can partially complete after committing. */
export function adminDeleteResult<T>(path:string, body:unknown):Promise<{data:T}> { return adminWrite<{data:T}>(path, 'DELETE', body); }
