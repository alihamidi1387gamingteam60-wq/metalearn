import Joi from 'joi';
export const passwordChangeSchema = Joi.object({
  currentPassword: Joi.string().max(512).required(),
  newPassword: Joi.string().max(512).required()
}).unknown(false);

export const initialPasswordSchema = Joi.object({
  newPassword: Joi.string().max(512).required(),
  confirmPassword: Joi.string().valid(Joi.ref('newPassword')).required()
}).unknown(false);
