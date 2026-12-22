import type { Request, Response } from 'express';
import Joi from 'joi';
import { principalFrom } from '../authorization/authorization.js';
import type { PendingContactService } from './pending-contact.js';
const startSchema = Joi.object({
  type: Joi.string().valid('email', 'phone').required(),
  value: Joi.string().min(1).max(254).required()
}).unknown(false);
const verifySchema = Joi.object({
  type: Joi.string().valid('email', 'phone').required(),
  code: Joi.string()
    .pattern(/^\d{5,6}$/)
    .required()
}).unknown(false);
export function createPendingContactController(service: PendingContactService) {
  return {
    start: async (req: Request, res: Response) => {
      const { value, error } = startSchema.validate(req.body, { convert: false });
      if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      const { user, sessionId } = principalFrom(res);
      try {
        const result = await service.start(user.id, sessionId, value.type, value.value, req.ip ?? 'unknown');
        if (result === 'reauth')
          return res
            .status(403)
            .json({ error: { code: 'RECENT_AUTH_REQUIRED', message: 'Please sign in again.' } });
        if (result === 'limited')
          return res
            .status(429)
            .json({ error: { code: 'RATE_LIMITED', message: 'Please try again later.' } });
        if (result === 'delivery_failed')
          return res
            .status(503)
            .json({
              error: { code: 'DELIVERY_UNAVAILABLE', message: 'Unable to send the code. Please try again.' }
            });
        return res.status(202).json({ data: { message: 'Request received.' } });
      } catch (e) {
        if (e instanceof Error && e.message === 'Invalid contact.')
          return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
        throw e;
      }
    },
    verify: async (req: Request, res: Response) => {
      const { value, error } = verifySchema.validate(req.body, { convert: false });
      if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      const { user, sessionId } = principalFrom(res);
      const result = await service.verify(user.id, value.type, value.code, req.ip ?? 'unknown', sessionId);
      if (!result)
        return res.status(400).json({ error: { code: 'INVALID_CODE', message: 'Invalid or expired code.' } });
      if (result === 'email_taken' || result === 'email_unavailable')
        return res.json({
          data: { verified: false, reason: result === 'email_taken' ? 'EMAIL_IN_USE' : 'EMAIL_UNAVAILABLE' }
        });
      return res.json({ data: { verified: true } });
    }
  };
}
