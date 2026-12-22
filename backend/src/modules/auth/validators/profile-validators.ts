import Joi from 'joi';
export const profileNameSchema = Joi.object({
  displayName: Joi.string()
    .max(240)
    .custom((value, helpers) => {
      const name = value.trim(),
        length = Array.from(name).length;
      return length >= 6 && length <= 120 && !/[\u0000-\u001f\u007f]/u.test(name)
        ? name
        : helpers.error('any.invalid');
    })
    .required()
}).unknown(false);
export const profileSettingsSchema = profileNameSchema
  .fork('displayName', (field) => field.optional())
  .keys({
    avatarId: Joi.number().integer().min(1).max(8)
  })
  .min(1);
export const profileAvatarSchema = Joi.object({
  avatarId: Joi.number().integer().min(1).max(8).required()
}).unknown(false);
