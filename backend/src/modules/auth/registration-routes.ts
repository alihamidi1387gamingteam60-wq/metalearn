import { Router } from 'express';
import Joi from 'joi';
import type { RegistrationService } from './registration-service.js';
import { InvalidRegistrationError } from './register-account.js';
const registration = Joi.object({
  fullName: Joi.string().max(120).required(), phone: Joi.string().max(32).required(),
  email: Joi.string().email({ tlds: { allow: false } }).max(254).optional(),
  password: Joi.string().min(15).max(512).required(),
  termsAccepted: Joi.boolean().valid(true).required(),
  termsVersion: Joi.string().max(64).required()
}).unknown(false);
const codeSchema = Joi.object({ code: Joi.string().pattern(/^\d{6}$/).required() }).unknown(false);
const empty = Joi.object({}).unknown(false);
export function createRegistrationRoutes(service: RegistrationService, secure: boolean, localFakeSms = false) {
  const router = Router();
  const name = secure ? '__Host-metalearn-registration' : 'metalearn-registration';
  const cookie = { httpOnly: true, secure, sameSite: 'lax' as const, path: '/' };
  router.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
  router.post('/register', async (req, res) => {
    const { error, value } = registration.validate(req.body, { convert: false });
    if (error || Buffer.byteLength(value.password, 'utf8') > 512) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    try {
      const token = await service.start(value, req.ip ?? 'unknown');
      res.cookie(name, token, { ...cookie, maxAge: 30 * 60_000 });
      return res.status(202).json({ data: { next: 'verify_phone' } });
    } catch (error) {
      if (error instanceof InvalidRegistrationError) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      throw error;
    }
  });
  router.post('/phone/verify-code', async (req, res) => {
    const { error, value } = (localFakeSms && req.body?.code === '12345' ? Joi.object({ code: Joi.string().valid('12345').required() }).unknown(false) : codeSchema).validate(req.body, { convert: false });
    if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    const token = typeof req.cookies?.[name] === 'string' ? req.cookies[name] : '';
    if (!await service.verify(token, value.code, req.ip ?? 'unknown')) return res.status(400).json({ error: { code: 'INVALID_CODE', message: 'Invalid or expired code.' } });
    res.clearCookie(name, cookie);
    // Verification activates the account; login remains a separate operation.
    return res.json({ data: { verified: true, next: 'login' } });
  });
  router.post('/phone/send-code', async (req, res) => {
    if (empty.validate(req.body ?? {}).error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    const token = typeof req.cookies?.[name] === 'string' ? req.cookies[name] : '';
    await service.resend(token, req.ip ?? 'unknown');
    return res.status(202).json({ data: { message: 'If eligible, a code will be sent.' } });
  });
  return router;
}
