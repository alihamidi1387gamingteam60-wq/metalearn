import { Router } from 'express';
import Joi from 'joi';
import type { Pool, ResultSetHeader } from 'mysql2/promise';
import type { Authorization } from '../authorization/authorization.js';
import { principalFrom } from '../authorization/authorization.js';

export interface ProfileWriter {
  updateName(userId: string, sessionId: string, name: string): Promise<boolean>;
  updateProfile(userId: string, sessionId: string, changes: { displayName?: string; avatarId?: number }): Promise<boolean>;
  updateAvatar(userId: string, sessionId: string, avatarId: number): Promise<boolean>;
}
export function createProfileWriter(pool: Pool): ProfileWriter {
  return {
    async updateProfile(userId, sessionId, changes) {
      const fields: string[] = [];
      const values: (string | number)[] = [];
      if (changes.displayName !== undefined) { fields.push('u.display_name=?'); values.push(changes.displayName); }
      if (changes.avatarId !== undefined) { fields.push('u.avatar_id=?', 'u.avatar_photo_key=NULL'); values.push(changes.avatarId); }
      if (!fields.length) return false;
      const [result] = await pool.execute<ResultSetHeader>(
        `UPDATE users u JOIN auth_sessions s ON s.user_id=u.id SET ${fields.join(', ')} WHERE u.id=? AND s.id=? AND s.status='active' AND s.expires_at>CURRENT_TIMESTAMP(3) AND u.account_status='active'`,
        [...values, userId, sessionId],
      );
      return result.affectedRows === 1;
    },
    async updateAvatar(userId, sessionId, avatarId) {
      const [result] = await pool.execute<ResultSetHeader>(
        "UPDATE users u JOIN auth_sessions s ON s.user_id=u.id SET u.avatar_id=?, u.avatar_photo_key=NULL WHERE u.id=? AND s.id=? AND s.status='active' AND s.expires_at>CURRENT_TIMESTAMP(3) AND u.account_status='active'",
        [avatarId, userId, sessionId],
      );
      return result.affectedRows === 1;
    },
    async updateName(userId, sessionId, name) {
      // Recheck the server-side session and active account at the write, never accept a target id from the client.
      const [result] = await pool.execute<ResultSetHeader>(
        "UPDATE users u JOIN auth_sessions s ON s.user_id=u.id SET u.display_name=? WHERE u.id=? AND s.id=? AND s.status='active' AND s.expires_at>CURRENT_TIMESTAMP(3) AND u.account_status='active'",
        [name, userId, sessionId],
      );
      return result.affectedRows === 1;
    },
  };
}
const schema = Joi.object({
  displayName: Joi.string()
    .max(240)
    .custom((value, helpers) => {
      const name = value.trim(),
        length = Array.from(name).length;
      return length >= 6 && length <= 120 && !/[\u0000-\u001f\u007f]/u.test(name) ? name : helpers.error('any.invalid');
    })
    .required(),
}).unknown(false);
export function createProfileRoutes(writer: ProfileWriter, authorization: Authorization) {
  const router = Router();
  router.post('/profile/settings', authorization.require('profile:update'), async (req, res) => {
    const settingsSchema = schema.fork('displayName', field => field.optional()).keys({
      avatarId: Joi.number().integer().min(1).max(8),
    }).min(1);
    const { value, error } = settingsSchema.validate(req.body, { convert: false });
    if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid profile settings.' } });
    const principal = principalFrom(res);
    if (!(await writer.updateProfile(principal.user.id, principal.sessionId, value)))
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid session.' } });
    return res.json({ data: value });
  });
  router.post('/profile/update', authorization.require('profile:update'), async (req, res) => {
    const { value, error } = schema.validate(req.body, { convert: false });
    if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid display name.' } });
    const principal = principalFrom(res);
    if (!(await writer.updateName(principal.user.id, principal.sessionId, value.displayName)))
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid session.' } });
    return res.json({ data: { displayName: value.displayName } });
  });
  router.post('/profile/avatar', authorization.require('profile:update'), async (req, res) => {
    const { value, error } = Joi.object({ avatarId: Joi.number().integer().min(1).max(8).required() }).unknown(false).validate(req.body, { convert: false });
    if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid avatar.' } });
    const principal = principalFrom(res);
    if (!(await writer.updateAvatar(principal.user.id, principal.sessionId, value.avatarId)))
      return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid session.' } });
    return res.json({ data: { avatarId: value.avatarId } });
  });
  return router;
}
