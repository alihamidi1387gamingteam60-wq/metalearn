/** Browser traffic is same-origin; Next proxies /api/v1 to the server-side backend. */
export class AuthApiError extends Error {
  constructor(readonly status: number, readonly stage: 'csrf' | 'request' | 'unknown' = 'unknown', readonly code?: string) { super('Authentication request failed.'); this.name = 'AuthApiError'; }
}
let renewalTimer: ReturnType<typeof setTimeout> | undefined;
function clearRenewal() { if (renewalTimer !== undefined) clearTimeout(renewalTimer); renewalTimer = undefined; }
function scheduleRenewal(result: unknown) {
  const duration = (result as { data?: { accessExpiresInMs?: unknown } })?.data?.accessExpiresInMs;
  if (typeof window === 'undefined' || typeof duration !== 'number' || !Number.isFinite(duration) || duration < 0 || duration > 86400000) return;
  clearRenewal();
  renewalTimer = setTimeout(() => { renewalTimer = undefined; void refreshSession().catch(() => { /* A future request may retry; never retry a lost rotation automatically. */ }); }, duration + 1000);
}
export type AuthRole = 'user' | 'teacher' | 'admin' | 'owner';
export interface AuthUser { createdAt?: string | null; roles?: AuthRole[]; id: string; displayName: string; avatarId?: number | null; avatarPhotoKey?: string | null; email: string | null; phone: string | null; emailVerified: boolean; phoneVerified: boolean; }

async function postOnce<T>(path: string, body: unknown): Promise<T> {
  let csrfResponse: Response;
  try { csrfResponse = await fetch('/api/v1/auth/csrf', { credentials: 'same-origin', cache: 'no-store' }); }
  catch { throw new AuthApiError(0, 'csrf'); }
  if (!csrfResponse.ok) throw new AuthApiError(csrfResponse.status, 'csrf');
  const payload: unknown = await csrfResponse.json();
  const token = (payload as { data?: { csrfToken?: unknown } })?.data?.csrfToken;
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw new AuthApiError(0, 'csrf');
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  let response: Response;
  try { response = await fetch(`/api/v1/auth/${path}`, { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: isForm ? { 'X-CSRF-Token': token } : { 'Content-Type': 'application/json', 'X-CSRF-Token': token }, body: isForm ? body : JSON.stringify(body) }); }
  catch { throw new AuthApiError(0, 'request'); }
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const code = (body as { error?: { code?: unknown } } | null)?.error?.code;
    throw new AuthApiError(response.status, 'request', typeof code === 'string' ? code : undefined);
  }
  if (response.status === 204) { if (path === 'logout' || path === 'logout-all' || path === 'recovery/reset-password') clearRenewal(); return undefined as T; }
  const result: unknown = await response.json();
  scheduleRenewal(result);
  return result as T;
}

async function readCurrentUser(): Promise<AuthUser | null> {
  const response = await fetch('/api/v1/me', { credentials: 'same-origin', cache: 'no-store' });
  if (response.status === 401 || response.status === 404) return null;
  if (!response.ok) throw new AuthApiError(response.status);
  const result: unknown = await response.json();
  scheduleRenewal(result);
  const user = (result as { data?: { user?: Partial<AuthUser> } })?.data?.user;
  if (!user || typeof user.id !== 'string' || typeof user.displayName !== 'string') throw new AuthApiError(0);
  const roleData = (result as { data?: { roles?: unknown } })?.data?.roles;
  const allowedRoles = new Set<AuthRole>(['user', 'teacher', 'admin', 'owner']);
  const roles = Array.isArray(roleData) ? roleData.filter((value): value is AuthRole => typeof value === 'string' && allowedRoles.has(value as AuthRole)) : [];
  return { roles, createdAt: typeof user.createdAt === 'string' ? user.createdAt : null, id: user.id, displayName: user.displayName, avatarId: typeof user.avatarId === 'number' && Number.isInteger(user.avatarId) && user.avatarId >= 1 && user.avatarId <= 8 ? user.avatarId : null, avatarPhotoKey: typeof user.avatarPhotoKey === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(user.avatarPhotoKey) ? user.avatarPhotoKey : null, email: typeof user.email === 'string' ? user.email : null, phone: typeof user.phone === 'string' ? user.phone : null, emailVerified: user.emailVerified === true, phoneVerified: user.phoneVerified === true };
}

let refreshing: Promise<AuthUser | null> | undefined;
async function refreshSession(): Promise<AuthUser | null> {
  if (!refreshing) {
    const work = async () => {
      // Another tab may have rotated while this tab waited for the lock.
      const existing = await readCurrentUser();
      if (existing) return existing;
      try { await postOnce('refresh', {}); }
      catch (error) { if (error instanceof AuthApiError && error.stage === 'request' && error.status === 401) return null; throw error; }
      return readCurrentUser();
    };
    // Browser without Web Locks must fail closed instead of risking simultaneous rotations.
    const result = typeof navigator === 'undefined' ? work() : navigator.locks
      ? navigator.locks.request<Promise<AuthUser | null>>('metalearn-auth-refresh', { mode: 'exclusive' }, work).then(async value => await value)
      : Promise.resolve(null);
    refreshing = result.finally(() => { refreshing = undefined; });
  }
  return refreshing;
}
export async function authPost<T>(path: string, body: unknown): Promise<T> {
  try { return await postOnce<T>(path, body); }
  catch (error) {
    // Only endpoints authenticated with access cookies are retried; never replay a login or one-use code.
    if (!(path.startsWith('email/') || path.startsWith('contact/') || path.startsWith('profile/') || path.startsWith('wallet/')) || !(error instanceof AuthApiError) || error.stage !== 'request' || error.status !== 401) throw error;
    if (!await refreshSession()) throw error;
    return postOnce<T>(path, body);
  }
}
export async function currentUser(): Promise<AuthUser | null> {
  return await readCurrentUser() ?? await refreshSession();
}

/** Authenticated read, with the same serialized refresh behavior as the rest of the account UI. */
export async function authGet<T>(path: string): Promise<T> {
  async function read() {
    let response: Response;
    try { response = await fetch(`/api/v1/auth/${path}`, { credentials: 'same-origin', cache: 'no-store' }); }
    catch { throw new AuthApiError(0, 'request'); }
    if (!response.ok) throw new AuthApiError(response.status, 'request');
    return await response.json() as T;
  }
  try { return await read(); }
  catch (error) {
    if (!(error instanceof AuthApiError) || error.status !== 401 || !await refreshSession()) throw error;
    return read();
  }
}
