import Joi from 'joi';

export const emailSchema = Joi.string()
  .email({ tlds: { allow: false } })
  .max(254)
  .required();
