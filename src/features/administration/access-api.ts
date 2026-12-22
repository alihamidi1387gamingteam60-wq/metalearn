import { AuthApiError, currentUser } from '@/features/auth/auth-api';

async function request<T>(path: string, method: 'GET' | 'POST' | 'PUT' = 'GET', data?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  if (method !== 'GET') {
    const csrf = await fetch('/api/v1/access/csrf', { credentials: 'same-origin', cache: 'no-store' });
    if (!csrf.ok) throw new AuthApiError(csrf.status, 'csrf');
    const token: unknown = (await csrf.json())?.data?.csrfToken;
    if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw new AuthApiError(0, 'csrf');
    headers['Content-Type'] = 'application/json'; headers['X-CSRF-Token'] = token;
  }
  const response = await fetch(`/api/v1/access/${path}`, { method, headers, credentials: 'same-origin', cache: 'no-store', ...(method !== 'GET' ? { body: JSON.stringify(data) } : {}) });
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const code = (body as { error?: { code?: unknown } } | null)?.error?.code;
    throw new AuthApiError(response.status, 'request', typeof code === 'string' ? code : undefined);
  }
  return response.json() as Promise<T>;
}
/** Reads can safely retry once after the shared session refresh. Writes are never replayed automatically. */
export async function accessGet<T>(path: string): Promise<T> {
  try { return await request<T>(path); }
  catch (error) {
    if (!(error instanceof AuthApiError) || error.status !== 401 || !await currentUser()) throw error;
    return request<T>(path);
  }
}
export function accessWrite<T>(path: string, method: 'POST' | 'PUT', data: unknown): Promise<T> { return request<T>(path, method, data); }

export type AdminDetail = { userId:string; displayName:string; version:string; permissions:string[]; appointedAt:string };
export type AdminListItem = { userId:string; displayName:string; permissionCount:number };
export async function getAdminDetail(id:string): Promise<AdminDetail> {
  return (await accessGet<{data:AdminDetail}>(`admins/${encodeURIComponent(id)}`)).data;
}
export function updateAdminPermissions(admin:AdminDetail, permissions:string[], reason:string) {
  return accessWrite(`admins/${encodeURIComponent(admin.userId)}/permissions`, 'PUT', {version:admin.version, permissions, confirmRemoval:permissions.length===0, reason});
}
export function adminChangeError(error:unknown, fa:boolean):string {
  return error instanceof AuthApiError && error.status===409 ? (fa?'اطلاعات تغییر کرده؛ فهرست را تازه و دوباره بررسی کن.':'Data changed; refresh and review again.') : (fa?'ثبت انجام نشد یا نتیجه نامشخص است؛ پیش از تلاش مجدد فهرست را تازه کن.':'Request failed or result is unknown; refresh before retrying.');
}
