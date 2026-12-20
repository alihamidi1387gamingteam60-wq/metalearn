import { Router, type RequestHandler } from 'express';
import Joi from 'joi';
import type { PasswordAuth } from './password-login.js';
import type { NewSession } from './session-store.js';

const loginSchema = Joi.object({ identifier: Joi.string().max(254).required(), password: Joi.string().max(512).required() }).unknown(false);
const emptySchema = Joi.object({}).unknown(false);

export function createPasswordRoutes(auth: PasswordAuth, secure: boolean) {
  const router = Router();
  const name = secure ? '__Host-metalearn-session' : 'metalearn-session';
  const cookieOptions = { httpOnly: true, secure, sameSite: 'lax' as const, path: '/' };
  const setSession = (res: Parameters<RequestHandler>[1], session: NewSession) => res.cookie(name, session.token, { ...cookieOptions, expires: session.expiresAt });
  const clearSession = (res: Parameters<RequestHandler>[1]) => res.clearCookie(name, cookieOptions);
  const token = (req: Parameters<RequestHandler>[0]): string => typeof req.cookies?.[name] === 'string' ? req.cookies[name] : '';
  const invalid = (res: Parameters<RequestHandler>[1]) => res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid credentials or session.' } });
  router.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
  router.post('/login', async (req, res) => {
    const { error, value } = loginSchema.validate(req.body, { convert: false });
    if (error || Buffer.byteLength(value.password, 'utf8') > 512) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    const result = await auth.login(value.identifier, value.password, req.ip ?? 'unknown');
    if (!result) return invalid(res);
    setSession(res, result.session);
    return res.json({ data: { user: result.user } });
  });
  router.post('/refresh', async (req, res) => {
    if (emptySchema.validate(req.body ?? {}).error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    const result = await auth.refresh(token(req));
    if (!result) { clearSession(res); return invalid(res); }
    setSession(res, result.session);
    return res.json({ data: { user: result.user } });
  });
  router.post('/logout', async (req, res) => {
    if (emptySchema.validate(req.body ?? {}).error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    await auth.logout(token(req));
    clearSession(res);
    return res.status(204).end();
  });
  router.post('/logout-all', async (req, res) => {
    if (emptySchema.validate(req.body ?? {}).error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    await auth.logoutAll(token(req));
    clearSession(res);
    return res.status(204).end();
  });
  const me: RequestHandler = async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const user = await auth.me(token(req));
    if (!user) return invalid(res);
    return res.json({ data: { user } });
  };
  return { router, me };
}
