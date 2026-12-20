import { Router } from 'express';
import type { GoogleService } from './google-service.js';

/** Redirect targets are fixed at server startup; never accept a return URL from the browser. */
export function createGoogleRoutes(service: GoogleService, secure: boolean, frontendOrigin: string) {
  const router = Router();
  const flowName = secure ? '__Host-metalearn-google' : 'metalearn-google';
  const pendingName = secure ? '__Host-metalearn-google-pending' : 'metalearn-google-pending';
  const sessionName = secure ? '__Host-metalearn-session' : 'metalearn-session';
  const cookie = { httpOnly: true, secure, sameSite: 'lax' as const, path: '/' };
  const fail = new URL('/login?oauth=error', frontendOrigin).href;
  const success = new URL('/', frontendOrigin).href;
  router.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); res.setHeader('Referrer-Policy', 'no-referrer'); next(); });
  router.get('/google', async (req, res) => {
    const flow = await service.start(req.ip ?? 'unknown');
    if (!flow) return res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Too many requests.' } });
    res.cookie(flowName, flow.token, { ...cookie, maxAge: 600000 });
    return res.redirect(302, flow.url);
  });
  router.get('/google/callback', async (req, res) => {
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
      res.cookie(sessionName, session.token, { ...cookie, expires: session.expiresAt });
      return res.redirect(303, success);
    } catch {
      // OAuth and provider errors may contain codes, tokens, PII or internal details.
      return res.redirect(303, fail);
    }
  });
  router.post('/google/complete', async (req, res) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).sort().join(',') !== 'termsAccepted,termsVersion' || body.termsAccepted !== true || typeof body.termsVersion !== 'string') return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    const token = typeof req.cookies?.[pendingName] === 'string' ? req.cookies[pendingName] : '';
    const session = await service.complete(token, body.termsAccepted, body.termsVersion);
    if (!session) return res.status(400).json({ error: { code: 'INVALID_FLOW', message: 'Invalid or expired request.' } });
    res.clearCookie(pendingName, cookie);
    res.cookie(sessionName, session.token, { ...cookie, expires: session.expiresAt });
    return res.json({ data: { completed: true } });
  });
  return router;
}
