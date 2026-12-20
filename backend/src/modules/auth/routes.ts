import { Router, type RequestHandler } from 'express';
import Joi from 'joi';
import type { PasswordAuth } from './password-login.js';
import { authCookies } from './auth-cookies.js';
import type { AccessTokens } from './access-token.js';

const loginSchema = Joi.object({ identifier: Joi.string().max(254).required(), password: Joi.string().max(512).required() }).unknown(false);
const emptySchema = Joi.object({}).unknown(false);

export function createPasswordRoutes(auth: PasswordAuth, secure: boolean, access: AccessTokens) {
  const router = Router();
  const cookies = authCookies(secure, access);
  const invalid = (res: Parameters<RequestHandler>[1]) => res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid credentials or session.' } });
  router.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
  router.post('/login', async (req, res) => {
    const { error, value } = loginSchema.validate(req.body, { convert: false });
    if (error || Buffer.byteLength(value.password, 'utf8') > 512) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    const result = await auth.login(value.identifier, value.password, req.ip ?? 'unknown');
    if (!result) return invalid(res);
    const accessExpiresInMs = await cookies.set(res, result.session);
    return res.json({ data: { user: result.user, accessExpiresInMs } });
  });
  router.post('/refresh', async (req, res) => {
    if (emptySchema.validate(req.body ?? {}).error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    const result = await auth.refresh(cookies.refresh(req));
    if (!result) { cookies.clear(res); return invalid(res); }
    const accessExpiresInMs = await cookies.set(res, result.session);
    return res.json({ data: { user: result.user, accessExpiresInMs } });
  });
  router.post('/logout', async (req, res) => {
    if (emptySchema.validate(req.body ?? {}).error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    await auth.logout(cookies.refresh(req));
    cookies.clear(res);
    return res.status(204).end();
  });
  router.post('/logout-all', async (req, res) => {
    if (emptySchema.validate(req.body ?? {}).error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    await auth.logoutAll(cookies.refresh(req));
    cookies.clear(res);
    return res.status(204).end();
  });
  const me: RequestHandler = async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const user = await auth.me(cookies.access(req));
    if (!user) return invalid(res);
    const claims = await access.verify(cookies.access(req));
    return res.json({ data: { user, ...(claims ? { accessExpiresInMs: Math.max(0, claims.expiresAt.getTime() - Date.now()) } : {}) } });
  };
  return { router, me };
}
