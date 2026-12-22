import type { Request, Response } from 'express';
import Joi from 'joi';
import { principalFrom } from '../authorization/authorization.js';
import type { ProfileWriter } from './profile-writer.js';

const schema = Joi.object({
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
export function createProfileController(writer: ProfileWriter) {
  return {
    settings: async (req: Request, res: Response) => {
      const settingsSchema = schema
        .fork('displayName', (field) => field.optional())
        .keys({
          avatarId: Joi.number().integer().min(1).max(8)
        })
        .min(1);
      const { value, error } = settingsSchema.validate(req.body, { convert: false });
      if (error)
        return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid profile settings.' } });
      const principal = principalFrom(res);
      if (!(await writer.updateProfile(principal.user.id, principal.sessionId, value)))
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid session.' } });
      return res.json({ data: value });
    },
    updateName: async (req: Request, res: Response) => {
      const { value, error } = schema.validate(req.body, { convert: false });
      if (error)
        return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid display name.' } });
      const principal = principalFrom(res);
      if (!(await writer.updateName(principal.user.id, principal.sessionId, value.displayName)))
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid session.' } });
      return res.json({ data: { displayName: value.displayName } });
    },
    updateAvatar: async (req: Request, res: Response) => {
      const { value, error } = Joi.object({ avatarId: Joi.number().integer().min(1).max(8).required() })
        .unknown(false)
        .validate(req.body, { convert: false });
      if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid avatar.' } });
      const principal = principalFrom(res);
      if (!(await writer.updateAvatar(principal.user.id, principal.sessionId, value.avatarId)))
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid session.' } });
      return res.json({ data: { avatarId: value.avatarId } });
    }
  };
}
