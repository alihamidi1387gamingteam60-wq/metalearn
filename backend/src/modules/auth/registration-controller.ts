import { TEMPORARY_PHONE_ACCEPTED_CODE } from './temporary-phone.js';
import type { Request, Response } from 'express';
import Joi from 'joi';
import type { SessionMetadataWriter } from './session-metadata.js';
import { authCookies } from './auth-cookies.js';
import type { AccessTokens } from './access-token.js';
import type { RegistrationService } from './registration-service.js';
import type { RegistrationDiagnostic } from './registration-diagnostic.js';
import { InvalidRegistrationError } from './register-account.js';
import { isValidPassword } from './password.js';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
const registration = Joi.object({
  fullName: Joi.string()
    .max(240)
    .custom((value, helpers) => {
      const n = Array.from(value.trim()).length;
      return n > 5 && n <= 120 ? value : helpers.error('any.invalid');
    })
    .required(),
  phone: Joi.string()
    .max(32)
    .custom((value, helpers) => {
      const p = parsePhoneNumberFromString(value.trim(), 'IR');
      return p?.country === 'IR' && p.getType() === 'MOBILE' && p.isValid()
        ? value
        : helpers.error('any.invalid');
    })
    .required(),
  password: Joi.string()
    .max(512)
    .custom((value, helpers) => (isValidPassword(value) ? value : helpers.error('any.invalid')))
    .required(),
  confirmPassword: Joi.string().valid(Joi.ref('password')).required(),
  termsAccepted: Joi.boolean().valid(true).required(),
  termsVersion: Joi.any().optional() // Ignored for compatibility with older clients.
}).unknown(false);
const codeSchema = Joi.object({ code: Joi.string().valid(TEMPORARY_PHONE_ACCEPTED_CODE).required() }).unknown(
  false
);
const empty = Joi.object({}).unknown(false);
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
