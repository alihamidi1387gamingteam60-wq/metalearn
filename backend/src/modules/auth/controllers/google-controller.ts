import {reportHandledException} from '../../../observability/error-logger.js';
import { AccountSuspendedError } from '../repositories/session-store.js';
import type { Request, Response } from 'express';
import type { GoogleDiagnostic, GoogleService } from '../services/google-service.js';
import type { AccessTokens } from '../support/access-token.js';
import type { SessionMetadataWriter } from '../repositories/session-metadata.js';
import { authCookies } from '../support/auth-cookies.js';

/** Redirect targets are fixed at server startup; never accept a return URL from the browser. */
export function createGoogleController(
  service: GoogleService,
  secure: boolean,
  frontendOrigin: string,
  access: AccessTokens,
  metadata?: SessionMetadataWriter,
  diagnostic?: (stage: GoogleDiagnostic) => void
) {
  const flowName = secure ? '__Host-metalearn-google' : 'metalearn-google';
  const pendingName = secure ? '__Host-metalearn-google-pending' : 'metalearn-google-pending';
  const auth = authCookies(secure, access, metadata);
  const cookie = { httpOnly: true, secure, sameSite: 'lax' as const, path: '/' };
  const fail = new URL('/login?oauth=error', frontendOrigin).href;
  const success = new URL('/', frontendOrigin).href;
  return {
    start: async (req: Request, res: Response) => {
      const flow = await service.start(req.ip ?? 'unknown');
      if (!flow)
        return res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Too many requests.' } });
      res.cookie(flowName, flow.token, { ...cookie, maxAge: 600000 });
      return res.redirect(302, flow.url);
    },
    callback: async (req: Request, res: Response) => {
      const token = typeof req.cookies?.[flowName] === 'string' ? req.cookies[flowName] : '';
      res.clearCookie(flowName, cookie);
      try {
        if (req.originalUrl.length > 4096) return res.redirect(303, fail);
        const query = new URL(req.originalUrl, 'http://internal.invalid').searchParams;
        const state = query.get('state') ?? '';
        const session = await service.callback(token, state, query);
        if (!session) return res.redirect(303, fail);
        if ('pendingToken' in session) {
          res.cookie(pendingName, session.pendingToken, { ...cookie, maxAge: 600000 });
          return res.redirect(303, new URL('/google-complete', frontendOrigin).href);
        }
        await auth.set(res, session);
        return res.redirect(303, success);
      } catch (error) {
        if (error instanceof AccountSuspendedError) return res.redirect(303, new URL('/login?oauth=suspended', frontendOrigin).href);
        // Record only allowlisted diagnostics; provider messages can contain credentials.
        reportHandledException(req,res,error,'google_callback');
        return res.redirect(303, fail);
      }
    },
    complete: async (req: Request, res: Response) => {
      const body = req.body;
      if (
        !body ||
        typeof body !== 'object' ||
        Array.isArray(body) ||
        Object.keys(body).some((key) => !['termsAccepted', 'termsVersion'].includes(key)) ||
        body.termsAccepted !== true
      ) {
        diagnostic?.('complete_bad_request');
        return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      }
      const token = typeof req.cookies?.[pendingName] === 'string' ? req.cookies[pendingName] : '';
      let session;
      try { session = await service.complete(token, body.termsAccepted); }
      catch (error) {
        if (error instanceof AccountSuspendedError) return res.status(403).json({ error: { code: 'ACCOUNT_SUSPENDED', message: 'Account suspended.' } });
        throw error;
      }
      if (!session)
        return res
          .status(400)
          .json({ error: { code: 'INVALID_FLOW', message: 'Invalid or expired request.' } });
      res.clearCookie(pendingName, cookie);
      let accessExpiresInMs: number;
      try { accessExpiresInMs = await auth.set(res, session); }
      catch (error) { diagnostic?.('complete_cookie_issue'); throw error; }
      return res.json({ data: { completed: true, accessExpiresInMs } });
    }
  };
}
