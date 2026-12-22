import { Router } from 'express';
import Joi from 'joi';
import { principalFrom, type Authorization } from '../authorization/authorization.js';
import type { SessionManagement } from './session-management.js';

export function createSessionManagementRoutes(service: SessionManagement, authorization: Authorization) {
  const router = Router();
  router.use('/security/sessions', authorization.require('contact:manage'));
  router.get('/security/sessions', async (_req, res) => {
    const { user, sessionId } = principalFrom(res);
    return res.json({ data: { sessions: await service.list(user.id, sessionId) } });
  });
  router.post('/security/sessions/revoke', async (req, res) => {
    const schema = Joi.object({ sessionId: Joi.string().guid({ version: ['uuidv4'] }).allow(null).required() }).unknown(false);
    const { value, error } = schema.validate(req.body, { convert: false });
    if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
    const { user, sessionId } = principalFrom(res);
    const result = await service.revoke(user.id, sessionId, value.sessionId);
    if (result === 'unauthorized') return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid session.' } });
    if (result === 'current') return res.status(400).json({ error: { code: 'CURRENT_SESSION', message: 'Cannot revoke the current session.' } });
    if (result === 'not_found') return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Session not found.' } });
    return res.status(204).end();
  });
  return router;
}
