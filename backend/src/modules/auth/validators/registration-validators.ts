import Joi from 'joi';
import { TEMPORARY_PHONE_ACCEPTED_CODE } from '../support/temporary-phone.js';
import { isValidPassword } from '../support/password.js';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';

export const registration = Joi.object({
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
export const codeSchema = Joi.object({
  code: Joi.string().valid(TEMPORARY_PHONE_ACCEPTED_CODE).required()
}).unknown(false);
export const empty = Joi.object({}).unknown(false);
