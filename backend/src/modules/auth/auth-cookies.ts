import type { Request, Response } from 'express';
import type { NewSession } from './session-store.js';
import type { AccessTokens } from './access-token.js';

export function authCookies(secure: boolean, access: AccessTokens) {
  const refreshName = secure ? '__Host-metalearn-session' : 'metalearn-session';
  const accessName = secure ? '__Host-metalearn-access' : 'metalearn-access';
  const options = { httpOnly: true, secure, sameSite: 'lax' as const, path: '/' };
  const get = (req: Request, name: string) => typeof req.cookies?.[name] === 'string' ? req.cookies[name] as string : '';
  return {
    refresh: (req: Request) => get(req, refreshName),
    access: (req: Request) => get(req, accessName),
    async set(res: Response, session: NewSession) {
      const jwt = await access.issue(session);
      res.cookie(refreshName, session.token, { ...options, expires: session.expiresAt });
      res.cookie(accessName, jwt.token, { ...options, expires: jwt.expiresAt });
      return Math.max(0, jwt.expiresAt.getTime() - Date.now());
    },
    clear(res: Response) { res.clearCookie(refreshName, options); res.clearCookie(accessName, options); }
  };
}
