import type { Request, Response } from 'express';
import { profileNameSchema, profileSettingsSchema, profileAvatarSchema } from '../validators/profile-validators.js';
import { principalFrom } from '../../authorization/middleware/authorization.js';
import type { ProfileWriter } from '../repositories/profile-writer.js';

export function createProfileController(writer: ProfileWriter) {
  return {
    settings: async (req: Request, res: Response) => {
      const { value, error } = profileSettingsSchema.validate(req.body, { convert: false });
      if (error)
        return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid profile settings.' } });
      const principal = principalFrom(res);
      if (!(await writer.updateProfile(principal.user.id, principal.sessionId, value)))
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid session.' } });
      return res.json({ data: value });
    },
    updateName: async (req: Request, res: Response) => {
      const { value, error } = profileNameSchema.validate(req.body, { convert: false });
      if (error)
        return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid display name.' } });
      const principal = principalFrom(res);
      if (!(await writer.updateName(principal.user.id, principal.sessionId, value.displayName)))
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid session.' } });
      return res.json({ data: { displayName: value.displayName } });
    },
    updateAvatar: async (req: Request, res: Response) => {
      const { value, error } = profileAvatarSchema.validate(req.body, { convert: false });
      if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid avatar.' } });
      const principal = principalFrom(res);
      if (!(await writer.updateAvatar(principal.user.id, principal.sessionId, value.avatarId)))
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid session.' } });
      return res.json({ data: { avatarId: value.avatarId } });
    }
  };
}
