import Joi from 'joi';

export const startSchema = Joi.object({
  type: Joi.string().valid('email', 'phone').required(),
  value: Joi.string().min(1).max(254).required()
}).unknown(false);
export const verifySchema = Joi.object({
  type: Joi.string().valid('email', 'phone').required(),
  code: Joi.string()
    .pattern(/^\d{5,6}$/)
    .required()
}).unknown(false);
