import { AccountSuspendedError } from '../repositories/session-store.js';
import { loginSchema, emptySchema } from '../validators/password-validators.js';
import type { Request, RequestHandler, Response } from 'express';
import type { PasswordAuth } from '../services/password-login.js';
import type { SessionMetadataWriter } from '../repositories/session-metadata.js';
import { authCookies } from '../support/auth-cookies.js';
import type { AccessTokens } from '../support/access-token.js';
import { principalFrom } from '../../authorization/middleware/authorization.js';

export function createPasswordController(
  auth: PasswordAuth,
  secure: boolean,
  access: AccessTokens,
  metadata?: SessionMetadataWriter
) {
  const cookies = authCookies(secure, access, metadata);
  const invalid = (res: Parameters<RequestHandler>[1]) =>
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid credentials or session.' } });
  return {
    login: async (req: Request, res: Response) => {
      const { error, value } = loginSchema.validate(req.body, { convert: false });
      if (error || Buffer.byteLength(value.password, 'utf8') > 512)
        return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      let result;
      try { result = await auth.login(value.identifier, value.password, req.ip ?? 'unknown'); }
      catch (error) { if (error instanceof AccountSuspendedError) return res.status(403).json({error:{code:'ACCOUNT_SUSPENDED',message:'Account is inactive. Contact support.'}}); throw error; }
      if (!result) return invalid(res);
      const accessExpiresInMs = await cookies.set(res, result.session);
      return res.json({ data: { user: result.user, accessExpiresInMs } });
    },
    // Renew proof without letting an authenticated browser switch to another account.
    reauth: async (req: Request, res: Response) => {
      const { error, value } = loginSchema.validate(req.body, { convert: false });
      if (error || Buffer.byteLength(value.password, 'utf8') > 512)
        return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      let result;
      try { result = await auth.login(value.identifier, value.password, req.ip ?? 'unknown'); }
      catch (error) { if (error instanceof AccountSuspendedError) return res.status(403).json({error:{code:'ACCOUNT_SUSPENDED',message:'Account is inactive. Contact support.'}}); throw error; }
      if (!result) return invalid(res);
      if (result.user.id !== principalFrom(res).user.id) {
        await auth.logout(result.session.token);
        return invalid(res);
      }
      const accessExpiresInMs = await cookies.set(res, result.session);
      return res.json({ data: { user: result.user, accessExpiresInMs } });
    },
    refresh: async (req: Request, res: Response) => {
      if (emptySchema.validate(req.body ?? {}).error)
        return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      const result = await auth.refresh(cookies.refresh(req));
      if (!result) {
        cookies.clear(res);
        return invalid(res);
      }
      const accessExpiresInMs = await cookies.set(res, result.session);
      return res.json({ data: { user: result.user, accessExpiresInMs } });
    },
    logout: async (req: Request, res: Response) => {
      if (emptySchema.validate(req.body ?? {}).error)
        return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      await auth.logout(cookies.refresh(req));
      cookies.clear(res);
      return res.status(204).end();
    },
    logoutAll: async (req: Request, res: Response) => {
      if (emptySchema.validate(req.body ?? {}).error)
        return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      await auth.logoutAll(cookies.refresh(req));
      cookies.clear(res);
      return res.status(204).end();
    },
    me: async (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      const principal = principalFrom(res);
      return res.json({
        data: {
          user: principal.user,
          roles: principal.roles,
          accessExpiresInMs: Math.max(0, principal.expiresAt.getTime() - Date.now())
        }
      });
    }
  };
}
