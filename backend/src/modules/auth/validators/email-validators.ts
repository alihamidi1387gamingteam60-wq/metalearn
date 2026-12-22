import Joi from 'joi';

export const empty = Joi.object({}).unknown(false);
export const codeSchema = Joi.object({
  code: Joi.string()
    .pattern(/^\d{6}$/)
    .required()
}).unknown(false);
