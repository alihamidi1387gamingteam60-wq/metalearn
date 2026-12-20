import { randomBytes, timingSafeEqual } from 'node:crypto';
import { Router, type RequestHandler } from 'express';

/** Host-only, HttpOnly double-submit cookie. Deploy frontend and backend same-site. */
export function createCsrfRouter(origins: readonly string[], secure: boolean) {
  const router = Router();
  const cookieName = secure ? '__Host-metalearn-csrf' : 'metalearn-csrf';
  const validToken = (token: unknown): token is string => typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token);
  router.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
  router.get('/csrf', (req, res) => {
    const origin = req.get('Origin');
    if (origin && !origins.includes(origin)) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Forbidden.' } });
    // Reuse an existing token to avoid invalidating concurrent browser tabs.
    const token: string = validToken(req.cookies?.[cookieName]) ? req.cookies[cookieName] : randomBytes(32).toString('base64url');
    res.cookie(cookieName, token, { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: 24 * 60 * 60 * 1000 });
    return res.json({ data: { csrfToken: token } });
  });
  const protect: RequestHandler = (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const origin = req.get('Origin');
    const header = req.get('X-CSRF-Token');
    const cookie: unknown = req.cookies?.[cookieName];
    if (!origin || !origins.includes(origin) || !validToken(header) || !validToken(cookie) ||
        !timingSafeEqual(Buffer.from(header), Buffer.from(cookie))) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Forbidden.' } });
    }
    return next();
  };
  router.use(protect);
  return router;
}
