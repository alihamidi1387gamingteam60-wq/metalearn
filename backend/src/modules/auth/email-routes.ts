import { Router } from 'express';
import Joi from 'joi';
import type { PasswordAuth } from './password-login.js';
import type { EmailVerification } from './email-verification.js';
import type { AccessTokens } from './access-token.js';
const empty = Joi.object({}).unknown(false);
const addSchema = Joi.object({ email: Joi.string().email({ tlds: { allow: false } }).max(254).required() }).unknown(false);
const codeSchema = Joi.object({ code: Joi.string().pattern(/^\d{6}$/).required() }).unknown(false);
export function createEmailRoutes(auth: PasswordAuth, service: EmailVerification, secure: boolean, accessTokens: AccessTokens) {
  const router = Router(), accessName = secure ? '__Host-metalearn-access' : 'metalearn-access';
  router.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
  router.post('/email/add', async (req, res) => {
    const { error, value } = addSchema.validate(req.body, { convert: false });
    if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    const access = typeof req.cookies?.[accessName] === 'string' ? req.cookies[accessName] : '';
    const user = await auth.me(access);
    if (!user) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid session.' } });
    const claims = await accessTokens.verify(access);
    if (!claims || claims.userId !== user.id) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid session.' } });
    const result = await service.add(user.id, claims.sessionId, value.email, req.ip ?? 'unknown');
    if (result === 'reauth') return res.status(403).json({ error: { code: 'RECENT_AUTH_REQUIRED', message: 'Please sign in again.' } });
    return res.status(202).json({ data: { message: 'If eligible, a code will be sent.' } });
  });
  router.post('/email/send-code', async (req, res) => {
    if (empty.validate(req.body ?? {}).error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    const access = typeof req.cookies?.[accessName] === 'string' ? req.cookies[accessName] : '';
    const user = await auth.me(access);
    if (!user) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid session.' } });
    await service.send(user.id, req.ip ?? 'unknown');
    return res.status(202).json({ data: { message: 'If eligible, a code will be sent.' } });
  });
  router.post('/email/verify-code', async (req, res) => {
    const { error, value } = codeSchema.validate(req.body, { convert: false });
    if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    const access = typeof req.cookies?.[accessName] === 'string' ? req.cookies[accessName] : '';
    const user = await auth.me(access);
    if (!user) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid session.' } });
    if (!await service.verify(user.id, value.code, req.ip ?? 'unknown')) return res.status(400).json({ error: { code: 'INVALID_CODE', message: 'Invalid or expired code.' } });
    return res.json({ data: { verified: true } });
  });
  return router;
}
