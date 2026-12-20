import { Router } from 'express';
import Joi from 'joi';
import { principalFrom, type Authorization } from '../authorization/authorization.js';
import type { PendingContactService } from './pending-contact.js';
const startSchema = Joi.object({ type: Joi.string().valid('email', 'phone').required(), value: Joi.string().min(1).max(254).required() }).unknown(false);
const verifySchema = Joi.object({ type: Joi.string().valid('email', 'phone').required(), code: Joi.string().pattern(/^\d{5,6}$/).required() }).unknown(false);
export function createPendingContactRoutes(service: PendingContactService, authorization: Authorization) {
  const router = Router();
  router.use('/contact', authorization.require('contact:manage'));
  router.post('/contact/start', async (req, res) => {
    const { value, error } = startSchema.validate(req.body, { convert: false });
    if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    const { user, sessionId } = principalFrom(res);
    try {
      if (await service.start(user.id, sessionId, value.type, value.value, req.ip ?? 'unknown') === 'reauth') return res.status(403).json({ error: { code: 'RECENT_AUTH_REQUIRED', message: 'Please sign in again.' } });
      return res.status(202).json({ data: { message: 'If eligible, a code will be sent.' } });
    } catch (e) { if (e instanceof Error && e.message === 'Invalid contact.') return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } }); throw e; }
  });
  router.post('/contact/verify', async (req, res) => {
    const { value, error } = verifySchema.validate(req.body, { convert: false });
    if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    const { user } = principalFrom(res);
    if (!await service.verify(user.id, value.type, value.code, req.ip ?? 'unknown')) return res.status(400).json({ error: { code: 'INVALID_CODE', message: 'Invalid or expired code.' } });
    return res.json({ data: { verified: true } });
  });
  return router;
}
