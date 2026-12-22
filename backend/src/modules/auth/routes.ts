import { Router, type RequestHandler } from 'express';
import Joi from 'joi';
import type { PasswordAuth } from './password-login.js';
import type { SessionMetadataWriter } from './session-metadata.js';
import { authCookies } from './auth-cookies.js';
import type { AccessTokens } from './access-token.js';
import { principalFrom, type Authorization } from '../authorization/authorization.js';

const loginSchema = Joi.object({ identifier: Joi.string().max(254).required(), password: Joi.string().max(512).required() }).unknown(false);
const emptySchema = Joi.object({}).unknown(false);

export function createPasswordRoutes(auth: PasswordAuth, secure: boolean, access: AccessTokens, authorization: Authorization, metadata?: SessionMetadataWriter) {
  const router = Router();
  const cookies = authCookies(secure, access, metadata);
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
  // Renew proof without letting an authenticated browser switch to another account.
  router.post('/reauth', authorization.require('contact:manage'), async (req, res) => {
    const { error, value } = loginSchema.validate(req.body, { convert: false });
    if (error || Buffer.byteLength(value.password, 'utf8') > 512) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    const result = await auth.login(value.identifier, value.password, req.ip ?? 'unknown');
    if (!result) return invalid(res);
    if (result.user.id !== principalFrom(res).user.id) { await auth.logout(result.session.token); return invalid(res); }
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
    const principal = principalFrom(res);
    return res.json({ data: { user: principal.user, roles: principal.roles, accessExpiresInMs: Math.max(0, principal.expiresAt.getTime() - Date.now()) } });
  };
  return { router, me };
}
