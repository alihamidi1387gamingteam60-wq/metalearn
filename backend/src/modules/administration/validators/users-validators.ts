import Joi from 'joi';
export const usersQuerySchema = Joi.object({
  q: Joi.string().trim().max(120).allow('').default(''),
  after: Joi.string().pattern(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d{3}\|[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i).custom((value, helpers) => {
    const date = value.slice(0, 23);
    const parsed = new Date(date.replace(' ', 'T') + 'Z');
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 23).replace('T', ' ') === date && Number(date.slice(0, 4)) >= 1000 ? value : helpers.error('any.invalid');
  }).optional()
}).unknown(false);
export const userParamsSchema = Joi.object({ id: Joi.string().guid({ version: ['uuidv4', 'uuidv5'] }).required() }).unknown(false);

export const userStatusSchema = Joi.object({ expectedStatus: Joi.string().valid('active', 'suspended').required(), confirmName: Joi.string().max(120).required() }).unknown(false);

export const deleteUserSchema = Joi.object({ confirmName: Joi.string().max(120).required() }).unknown(false);

export const sessionParamsSchema = Joi.object({ id: Joi.string().guid({ version:['uuidv4','uuidv5'] }).required(), sessionId: Joi.string().guid({ version:['uuidv4','uuidv5'] }).required() }).unknown(false);
export const sessionListQuerySchema = Joi.object({ after:Joi.string().guid({ version:['uuidv4','uuidv5'] }).optional() }).unknown(false);
