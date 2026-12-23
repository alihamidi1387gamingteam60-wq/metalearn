import type { Request, Response } from 'express';
import { initialPasswordSchema, passwordChangeSchema } from '../validators/password-change-validators.js';
import { principalFrom } from '../../authorization/middleware/authorization.js';
import { isValidPassword } from '../support/password.js';
import type { SessionMetadataWriter } from '../repositories/session-metadata.js';
import { authCookies } from '../support/auth-cookies.js';
import type { AccessTokens } from '../support/access-token.js';
import type { PasswordChange } from '../services/password-change.js';

export function createPasswordChangeController(
  service: PasswordChange,
  secure: boolean,
  access: AccessTokens,
  metadata?: SessionMetadataWriter
) {
  const cookies = authCookies(secure, access, metadata);
  return {
    status: async (_req: Request, res: Response) => {
      const { id } = principalFrom(res).user;
      const hasPassword = await service.hasPassword(id);
      return res.json({ data: { hasPassword, canSetPassword: !hasPassword && await service.canSetPassword(id) } });
    },
    initial: async (req: Request, res: Response) => {
      const { value, error } = initialPasswordSchema.validate(req.body, { convert: false });
      if (error || !isValidPassword(value.newPassword)) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      const { user, sessionId } = principalFrom(res);
      const result = await service.setInitial(user.id, sessionId, cookies.refresh(req), value.newPassword, req.ip ?? 'unknown');
      if (!result) return res.status(400).json({ error: { code: 'SET_FAILED', message: 'Password setup failed.' } });
      const accessExpiresInMs = await cookies.set(res, result);
      return res.json({ data: { changed: true, accessExpiresInMs } });
    },
    change: async (req: Request, res: Response) => {
      const { value, error } = passwordChangeSchema.validate(req.body, { convert: false });
      if (
        error ||
        Buffer.byteLength(value.currentPassword, 'utf8') > 512 ||
        !isValidPassword(value.newPassword)
      )
        return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      const { user, sessionId } = principalFrom(res);
      const result = await service.change(
        user.id,
        sessionId,
        cookies.refresh(req),
        value.currentPassword,
        value.newPassword,
        req.ip ?? 'unknown'
      );
      if (!result)
        return res.status(400).json({ error: { code: 'CHANGE_FAILED', message: 'Password change failed.' } });
      const accessExpiresInMs = await cookies.set(res, result);
      return res.json({ data: { changed: true, accessExpiresInMs } });
    }
  };
}
