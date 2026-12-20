import { Router } from 'express';
import Joi from 'joi';
import type { PasswordAuth } from './password-login.js';
import type { EmailVerification } from './email-verification.js';
const empty = Joi.object({}).unknown(false);
const codeSchema = Joi.object({ code: Joi.string().pattern(/^\d{6}$/).required() }).unknown(false);
export function createEmailRoutes(auth: PasswordAuth, service: EmailVerification, secure: boolean) {
  const router = Router(), name = secure ? '__Host-metalearn-session' : 'metalearn-session';
  router.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
  router.post('/email/send-code', async (req, res) => {
    if (empty.validate(req.body ?? {}).error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    const token = typeof req.cookies?.[name] === 'string' ? req.cookies[name] : '';
    const user = await auth.me(token);
    if (!user) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid session.' } });
    await service.send(user.id, req.ip ?? 'unknown');
    return res.status(202).json({ data: { message: 'If eligible, a code will be sent.' } });
  });
  router.post('/email/verify-code', async (req, res) => {
    const { error, value } = codeSchema.validate(req.body, { convert: false });
    if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    const token = typeof req.cookies?.[name] === 'string' ? req.cookies[name] : '';
    const user = await auth.me(token);
    if (!user) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid session.' } });
    if (!await service.verify(user.id, value.code, req.ip ?? 'unknown')) return res.status(400).json({ error: { code: 'INVALID_CODE', message: 'Invalid or expired code.' } });
    return res.json({ data: { verified: true } });
  });
  return router;
}
