/** Browser traffic is same-origin; Next proxies /api/v1 to the server-side backend. */
export class AuthApiError extends Error {
  constructor(readonly status: number) { super('Authentication request failed.'); this.name = 'AuthApiError'; }
}
export interface AuthUser { id: string; displayName: string; email: string | null; phone: string | null; emailVerified: boolean; phoneVerified: boolean; }

export async function authPost<T>(path: string, body: unknown): Promise<T> {
  const csrfResponse = await fetch('/api/v1/auth/csrf', { credentials: 'same-origin', cache: 'no-store' });
  if (!csrfResponse.ok) throw new AuthApiError(csrfResponse.status);
  const payload: unknown = await csrfResponse.json();
  const token = (payload as { data?: { csrfToken?: unknown } })?.data?.csrfToken;
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw new AuthApiError(0);
  const response = await fetch(`/api/v1/auth/${path}`, { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token }, body: JSON.stringify(body) });
  if (!response.ok) throw new AuthApiError(response.status);
  if (response.status === 204) return undefined as T;
  return await response.json() as T;
}
export async function currentUser(): Promise<AuthUser | null> {
  const response = await fetch('/api/v1/me', { credentials: 'same-origin', cache: 'no-store' });
  if (response.status === 401 || response.status === 404) return null;
  if (!response.ok) throw new AuthApiError(response.status);
  const result: unknown = await response.json();
  const user = (result as { data?: { user?: Partial<AuthUser> } })?.data?.user;
  if (!user || typeof user.id !== 'string' || typeof user.displayName !== 'string') throw new AuthApiError(0);
  return { id: user.id, displayName: user.displayName, email: typeof user.email === 'string' ? user.email : null, phone: typeof user.phone === 'string' ? user.phone : null, emailVerified: user.emailVerified === true, phoneVerified: user.phoneVerified === true };
}
