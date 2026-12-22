import type { Request, Response } from 'express';
import Joi from 'joi';
import { principalFrom } from '../authorization/authorization.js';
import { isValidPassword } from './password.js';
import type { SessionMetadataWriter } from './session-metadata.js';
import { authCookies } from './auth-cookies.js';
import type { AccessTokens } from './access-token.js';
import type { PasswordChange } from './password-change.js';

export function createPasswordChangeController(
  service: PasswordChange,
  secure: boolean,
  access: AccessTokens,
  metadata?: SessionMetadataWriter
) {
  const cookies = authCookies(secure, access, metadata);
  return {
    status: async (_req: Request, res: Response) =>
      res.json({ data: { hasPassword: await service.hasPassword(principalFrom(res).user.id) } }),
    change: async (req: Request, res: Response) => {
      const { value, error } = Joi.object({
        currentPassword: Joi.string().max(512).required(),
        newPassword: Joi.string().max(512).required()
      })
        .unknown(false)
        .validate(req.body, { convert: false });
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
