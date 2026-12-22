import Joi from 'joi';

export const optionalEmailSchema = Joi.string()
  .email({ tlds: { allow: false } })
  .max(254);
export const requiredEmailSchema = optionalEmailSchema.required();
