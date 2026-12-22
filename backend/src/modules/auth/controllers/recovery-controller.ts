import { requestSchema, verifySchema, resetSchema } from '../validators/recovery-validators.js';
import type { Request, Response } from 'express';
import type { RecoveryService } from '../services/recovery-service.js';
export function createRecoveryController(service: RecoveryService, secure: boolean) {
  const flowName = secure ? '__Host-metalearn-recovery' : 'metalearn-recovery';
  const grantName = secure ? '__Host-metalearn-reset' : 'metalearn-reset';
  const sessionName = secure ? '__Host-metalearn-session' : 'metalearn-session';
  const cookie = { httpOnly: true, secure, sameSite: 'lax' as const, path: '/' };
  return {
    request: async (req: Request, res: Response) => {
      const { error, value } = requestSchema.validate(req.body, { convert: false });
      if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      const token = await service.request(value.identifier, value.channel, req.ip ?? 'unknown');
      res.cookie(flowName, token, { ...cookie, maxAge: 15 * 60_000 });
      return res.status(202).json({ data: { message: 'If eligible, a code will be sent.' } });
    },
    verify: async (req: Request, res: Response) => {
      const { error, value } = verifySchema.validate(req.body, { convert: false });
      if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      const flow = typeof req.cookies?.[flowName] === 'string' ? req.cookies[flowName] : '';
      const grant = await service.verify(flow, value.code, req.ip ?? 'unknown');
      if (!grant)
        return res.status(400).json({ error: { code: 'INVALID_CODE', message: 'Invalid or expired code.' } });
      res.clearCookie(flowName, cookie);
      res.cookie(grantName, grant, { ...cookie, maxAge: 10 * 60_000 });
      return res.json({ data: { next: 'reset_password' } });
    },
    reset: async (req: Request, res: Response) => {
      const { error, value } = resetSchema.validate(req.body, { convert: false });
      if (error || Buffer.byteLength(value.newPassword, 'utf8') > 512)
        return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      const grant = typeof req.cookies?.[grantName] === 'string' ? req.cookies[grantName] : '';
      if (!(await service.reset(grant, value.newPassword, req.ip ?? 'unknown')))
        return res
          .status(400)
          .json({ error: { code: 'INVALID_GRANT', message: 'Invalid or expired request.' } });
      res.clearCookie(grantName, cookie);
      res.clearCookie(sessionName, cookie);
      res.clearCookie(secure ? '__Host-metalearn-access' : 'metalearn-access', cookie);
      return res.status(204).end();
    }
  };
}
