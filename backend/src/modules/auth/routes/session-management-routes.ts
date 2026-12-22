import { Router } from 'express';
import type { Authorization } from '../../authorization/middleware/authorization.js';
import type { SessionManagement } from '../services/session-management.js';
import { createSessionManagementController } from '../controllers/session-management-controller.js';

export function createSessionManagementRoutes(service: SessionManagement, authorization: Authorization) {
  const router = Router();
  const controller = createSessionManagementController(service);
  router.use('/security/sessions', authorization.require('contact:manage'));
  router.get('/security/sessions', controller.list);
  router.post('/security/sessions/revoke', controller.revoke);
  return router;
}
