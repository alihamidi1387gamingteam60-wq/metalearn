import Joi from 'joi';
export const sessionRevokeSchema = Joi.object({
  sessionId: Joi.string()
    .guid({ version: ['uuidv4'] })
    .allow(null)
    .required()
}).unknown(false);
