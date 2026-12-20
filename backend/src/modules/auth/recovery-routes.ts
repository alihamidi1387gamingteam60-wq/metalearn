import { Router } from 'express';
import Joi from 'joi';
import type { RecoveryService } from './recovery-service.js';
const requestSchema = Joi.object({ identifier: Joi.string().max(254).required(), channel: Joi.string().valid('phone', 'email').required() }).unknown(false);
const verifySchema = Joi.object({ code: Joi.string().pattern(/^\d{6}$/).required() }).unknown(false);
const resetSchema = Joi.object({ newPassword: Joi.string().min(15).max(512).required() }).unknown(false);
export function createRecoveryRoutes(service: RecoveryService, secure: boolean, localFakeSms = false) {
  const router = Router();
  const flowName = secure ? '__Host-metalearn-recovery' : 'metalearn-recovery';
  const grantName = secure ? '__Host-metalearn-reset' : 'metalearn-reset';
  const sessionName = secure ? '__Host-metalearn-session' : 'metalearn-session';
  const cookie = { httpOnly: true, secure, sameSite: 'lax' as const, path: '/' };
  router.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
  router.post('/recovery/request', async (req, res) => {
    const { error, value } = requestSchema.validate(req.body, { convert: false });
    if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    const token = await service.request(value.identifier, value.channel, req.ip ?? 'unknown');
    res.cookie(flowName, token, { ...cookie, maxAge: 15 * 60_000 });
    return res.status(202).json({ data: { message: 'If eligible, a code will be sent.' } });
  });
  router.post('/recovery/verify', async (req, res) => {
    const { error, value } = (localFakeSms && req.body?.code === '12345' ? Joi.object({ code: Joi.string().valid('12345').required() }).unknown(false) : verifySchema).validate(req.body, { convert: false });
    if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    const flow = typeof req.cookies?.[flowName] === 'string' ? req.cookies[flowName] : '';
    const grant = await service.verify(flow, value.code, req.ip ?? 'unknown');
    if (!grant) return res.status(400).json({ error: { code: 'INVALID_CODE', message: 'Invalid or expired code.' } });
    res.clearCookie(flowName, cookie);
    res.cookie(grantName, grant, { ...cookie, maxAge: 10 * 60_000 });
    return res.json({ data: { next: 'reset_password' } });
  });
  router.post('/recovery/reset-password', async (req, res) => {
    const { error, value } = resetSchema.validate(req.body, { convert: false });
    if (error || Buffer.byteLength(value.newPassword, 'utf8') > 512) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    const grant = typeof req.cookies?.[grantName] === 'string' ? req.cookies[grantName] : '';
    if (!await service.reset(grant, value.newPassword, req.ip ?? 'unknown')) return res.status(400).json({ error: { code: 'INVALID_GRANT', message: 'Invalid or expired request.' } });
    res.clearCookie(grantName, cookie);
    res.clearCookie(sessionName, cookie);
    return res.status(204).end();
  });
  return router;
}
