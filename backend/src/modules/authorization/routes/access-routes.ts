import { Router } from 'express';
import type { Authorization } from '../middleware/authorization.js';
import type { AccessManagement } from '../services/access-management.js';
import { createAccessController } from '../controllers/access-controller.js';

export function createAccessRoutes(authorization: Authorization, access: AccessManagement) {
  const router = Router();
  const controller = createAccessController(access);
  router.get('/me', authorization.require('profile:read'), controller.me);
  router.use(authorization.requireOwner());
  router.get('/catalog', controller.catalog);
  router.get('/admins', controller.list);
  router.get('/admins/:userId', controller.detail);
  router.get('/candidates', controller.candidates);
  router.get('/audit', controller.audit);
  router.get('/audit/:id', controller.auditDetail);
  router.post('/admins', controller.appoint);
  router.put('/admins/:userId/permissions', controller.update);
  return router;
}
