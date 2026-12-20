/** All externally configured values are integer seconds. */
export interface TokenLifetimes { accessSeconds: number; sessionSeconds: number; refreshIdleSeconds: number; }
export const DEFAULT_TOKEN_LIFETIMES: Readonly<TokenLifetimes> = Object.freeze({ accessSeconds: 600, sessionSeconds: 2592000, refreshIdleSeconds: 604800 });

export function readTokenLifetimes(env: NodeJS.ProcessEnv = process.env): TokenLifetimes {
  function seconds(name: string, fallback: number, max: number): number {
    const raw = env[name];
    if (raw === undefined) return fallback;
    if (!/^\d+$/.test(raw)) throw new Error(`${name} must be a whole number of seconds between 1 and ${max}.`);
    const value = Number(raw);
    if (!Number.isSafeInteger(value) || value < 1 || value > max) throw new Error(`${name} must be a whole number of seconds between 1 and ${max}.`);
    return value;
  }
  const accessSeconds = seconds('ACCESS_TOKEN_TTL_SECONDS', DEFAULT_TOKEN_LIFETIMES.accessSeconds, 86400);
  const sessionSeconds = seconds('REFRESH_SESSION_TTL_SECONDS', DEFAULT_TOKEN_LIFETIMES.sessionSeconds, 31536000);
  const refreshIdleSeconds = seconds('REFRESH_IDLE_TTL_SECONDS', DEFAULT_TOKEN_LIFETIMES.refreshIdleSeconds, 31536000);
  if (accessSeconds > sessionSeconds || refreshIdleSeconds > sessionSeconds) throw new Error('Access and refresh idle lifetimes must not exceed REFRESH_SESSION_TTL_SECONDS.');
  return { accessSeconds, sessionSeconds, refreshIdleSeconds };
}
