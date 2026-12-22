import Joi from 'joi';

export const requestSchema = Joi.object({
  identifier: Joi.string().max(254).required(),
  channel: Joi.string().valid('phone', 'email').required()
}).unknown(false);
export const verifySchema = Joi.object({
  code: Joi.string()
    .pattern(/^(?:12345|\d{6})$/)
    .required()
}).unknown(false);
export const resetSchema = Joi.object({ newPassword: Joi.string().min(15).max(512).required() }).unknown(
  false
);
