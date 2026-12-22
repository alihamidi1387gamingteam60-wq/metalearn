import Joi from 'joi';
export const passwordChangeSchema = Joi.object({
  currentPassword: Joi.string().max(512).required(),
  newPassword: Joi.string().max(512).required()
}).unknown(false);
