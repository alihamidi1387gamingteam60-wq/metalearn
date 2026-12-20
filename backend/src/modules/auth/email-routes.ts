import { Router } from 'express';
import Joi from 'joi';
import type { EmailVerification } from './email-verification.js';
import { principalFrom, type Authorization } from '../authorization/authorization.js';
const empty = Joi.object({}).unknown(false);
const addSchema = Joi.object({ email: Joi.string().email({ tlds: { allow: false } }).max(254).required() }).unknown(false);
const codeSchema = Joi.object({ code: Joi.string().pattern(/^\d{6}$/).required() }).unknown(false);
export function createEmailRoutes(service: EmailVerification, authorization: Authorization) {
  const router = Router();
  router.use('/email', authorization.require('email:manage'));
  router.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
  router.post('/email/add', async (req, res) => {
    const { error, value } = addSchema.validate(req.body, { convert: false });
    if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    const { user, sessionId } = principalFrom(res);
    const result = await service.add(user.id, sessionId, value.email, req.ip ?? 'unknown');
    if (result === 'reauth') return res.status(403).json({ error: { code: 'RECENT_AUTH_REQUIRED', message: 'Please sign in again.' } });
    return res.status(202).json({ data: { message: 'If eligible, a code will be sent.' } });
  });
  router.post('/email/send-code', async (req, res) => {
    if (empty.validate(req.body ?? {}).error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    const { user } = principalFrom(res);
    await service.send(user.id, req.ip ?? 'unknown');
    return res.status(202).json({ data: { message: 'If eligible, a code will be sent.' } });
  });
  router.post('/email/verify-code', async (req, res) => {
    const { error, value } = codeSchema.validate(req.body, { convert: false });
    if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    const { user } = principalFrom(res);
    if (!await service.verify(user.id, value.code, req.ip ?? 'unknown')) return res.status(400).json({ error: { code: 'INVALID_CODE', message: 'Invalid or expired code.' } });
    return res.json({ data: { verified: true } });
  });
  return router;
}
