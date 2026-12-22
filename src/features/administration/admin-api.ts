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
