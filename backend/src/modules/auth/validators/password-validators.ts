import Joi from 'joi';

export const loginSchema = Joi.object({
  identifier: Joi.string().max(254).required(),
  password: Joi.string().max(512).required()
}).unknown(false);
export const emptySchema = Joi.object({}).unknown(false);
