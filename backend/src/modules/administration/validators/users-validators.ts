import Joi from 'joi';
export const usersQuerySchema = Joi.object({
  q: Joi.string().trim().max(120).allow('').default(''),
  after: Joi.string().guid({ version: ['uuidv4', 'uuidv5'] }).optional()
}).unknown(false);
export const userParamsSchema = Joi.object({ id: Joi.string().guid({ version: ['uuidv4', 'uuidv5'] }).required() }).unknown(false);
