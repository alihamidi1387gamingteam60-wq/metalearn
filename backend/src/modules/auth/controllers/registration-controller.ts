import { registration, codeSchema, empty } from '../validators/registration-validators.js';
import type { Request, Response } from 'express';
import type { SessionMetadataWriter } from '../repositories/session-metadata.js';
import { authCookies } from '../support/auth-cookies.js';
import type { AccessTokens } from '../support/access-token.js';
import type { RegistrationService } from '../services/registration-service.js';
import type { RegistrationDiagnostic } from '../support/registration-diagnostic.js';
import { InvalidRegistrationError } from '../services/register-account.js';
export function createRegistrationController(
  service: RegistrationService,
  secure: boolean,
  access: AccessTokens,
  diagnostic?: RegistrationDiagnostic,
  metadata?: SessionMetadataWriter
) {
  const auth = authCookies(secure, access, metadata);
  const name = secure ? '__Host-metalearn-registration' : 'metalearn-registration';
  const cookie = { httpOnly: true, secure, sameSite: 'lax' as const, path: '/' };
  return {
    register: async (req: Request, res: Response) => {
      const { error, value } = registration.validate(req.body, { convert: false });
      if (error || Buffer.byteLength(value.password, 'utf8') > 512) {
        const field = error?.details[0]?.path[0];
        const allowed = ['fullName', 'phone', 'password', 'confirmPassword', 'termsAccepted'];
        diagnostic?.(
          'validation',
          typeof field === 'string' && allowed.includes(field) ? field : 'invalid_request'
        );
        return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      }
      try {
        const token = await service.start(value, req.ip ?? 'unknown');
        res.cookie(name, token, { ...cookie, maxAge: 30 * 60_000 });
        return res.status(202).json({ data: { next: 'verify_phone' } });
      } catch (error) {
        if (error instanceof InvalidRegistrationError)
          return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
        throw error;
      }
    },
    verifyPhone: async (req: Request, res: Response) => {
      const { error, value } = codeSchema.validate(req.body, { convert: false });
      if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      const token = typeof req.cookies?.[name] === 'string' ? req.cookies[name] : '';
      const session = await service.verify(token, value.code, req.ip ?? 'unknown');
      if (!session)
        return res.status(400).json({ error: { code: 'INVALID_CODE', message: 'Invalid or expired code.' } });
      const accessExpiresInMs = await auth.set(res, session);
      res.clearCookie(name, cookie);
      return res.json({ data: { verified: true, next: 'home', accessExpiresInMs } });
    },
    sendPhoneCode: async (req: Request, res: Response) => {
      if (empty.validate(req.body ?? {}).error)
        return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      const token = typeof req.cookies?.[name] === 'string' ? req.cookies[name] : '';
      await service.resend(token, req.ip ?? 'unknown');
      return res.status(202).json({ data: { message: 'If eligible, a code will be sent.' } });
    }
  };
}
