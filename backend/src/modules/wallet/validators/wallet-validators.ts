import Joi from 'joi';

export const topUpSchema = Joi.object({
  amount: Joi.number().integer().min(10_000).max(10_000_000).required(),
  requestId: Joi.string().guid({ version: ['uuidv4'] }).required()
}).unknown(false);

export const historySchema = Joi.object({
  before: Joi.string().pattern(/^[1-9][0-9]{0,19}$/).custom((value, helpers) => BigInt(value) <= 18446744073709551615n ? value : helpers.error('any.invalid')).optional(),
  limit: Joi.number().integer().min(1).max(50).default(20)
}).unknown(false);
