import { SignJWT, jwtVerify } from 'jose';
import type { NewSession } from '../repositories/session-store.js';
import { DEFAULT_TOKEN_LIFETIMES } from '../../../config/token-lifetimes.js';

const ISSUER = 'metalearn-auth';
const AUDIENCE = 'metalearn-api';
const TYPE = 'at+jwt';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export interface AccessClaims { userId: string; sessionId: string; expiresAt: Date; }
export interface AccessTokens {
  issue(session: NewSession, now?: Date): Promise<{ token: string; expiresAt: Date }>;
  verify(token: string, now?: Date): Promise<AccessClaims | null>;
}
/** Independent random key, stored in the backend environment, never sent to the browser. */
export function createAccessTokens(encoded: string | undefined, maxAgeSeconds = DEFAULT_TOKEN_LIFETIMES.accessSeconds): AccessTokens {
  if (!Number.isSafeInteger(maxAgeSeconds) || maxAgeSeconds < 1 || maxAgeSeconds > 86400) throw new Error('Invalid access token lifetime.');
  if (!encoded || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw new Error('JWT_ACCESS_SECRET must be a base64 key of at least 32 bytes.');
  const key = Buffer.from(encoded, 'base64');
  if (key.length < 32 || key.toString('base64') !== encoded) throw new Error('JWT_ACCESS_SECRET must be a base64 key of at least 32 bytes.');
  return {
    async issue(session, now = new Date()) {
      if (!UUID.test(session.userId) || !UUID.test(session.sessionId)) throw new Error('Invalid access token subject.');
      const issued = Math.floor(now.getTime() / 1000);
      const expires = Math.min(issued + maxAgeSeconds, Math.floor(session.expiresAt.getTime() / 1000));
      if (!Number.isFinite(issued) || expires <= issued) throw new Error('Session expired.');
      const token = await new SignJWT({ sid: session.sessionId }).setProtectedHeader({ alg: 'HS256', typ: TYPE }).setIssuer(ISSUER).setAudience(AUDIENCE).setSubject(session.userId).setIssuedAt(issued).setExpirationTime(expires).sign(key);
      return { token, expiresAt: new Date(expires * 1000) };
    },
    async verify(token, now = new Date()) {
      if (!token || token.length > 4096 || !Number.isFinite(now.getTime())) return null;
      try {
        const { payload, protectedHeader } = await jwtVerify(token, key, { algorithms: ['HS256'], issuer: ISSUER, audience: AUDIENCE, typ: TYPE, requiredClaims: ['iss', 'aud', 'sub', 'sid', 'iat', 'exp'], maxTokenAge: `${maxAgeSeconds}s`, currentDate: now });
        if (protectedHeader.typ !== TYPE || typeof payload.sub !== 'string' || !UUID.test(payload.sub) || typeof payload.sid !== 'string' || !UUID.test(payload.sid) || typeof payload.iat !== 'number' || payload.iat > Math.floor(now.getTime() / 1000)) return null;
        return { userId: payload.sub, sessionId: payload.sid, expiresAt: new Date((payload.exp as number) * 1000) };
      } catch { return null; }
    }
  };
}
