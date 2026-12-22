import { empty, codeSchema } from '../validators/email-validators.js';
import type { Request, Response } from 'express';
import type { EmailVerification } from '../services/email-verification.js';
import { principalFrom } from '../../authorization/middleware/authorization.js';
export function createEmailController(service: EmailVerification) {
  return {
    send: async (req: Request, res: Response) => {
      if (empty.validate(req.body ?? {}).error)
        return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      const { user } = principalFrom(res);
      await service.send(user.id, req.ip ?? 'unknown');
      return res.status(202).json({ data: { message: 'If eligible, a code will be sent.' } });
    },
    verify: async (req: Request, res: Response) => {
      const { error, value } = codeSchema.validate(req.body, { convert: false });
      if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      const { user } = principalFrom(res);
      if (!(await service.verify(user.id, value.code, req.ip ?? 'unknown')))
        return res.status(400).json({ error: { code: 'INVALID_CODE', message: 'Invalid or expired code.' } });
      return res.json({ data: { verified: true } });
    }
  };
}
