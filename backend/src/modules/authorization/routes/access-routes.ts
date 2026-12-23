import { Router } from 'express';
import type { Authorization } from '../middleware/authorization.js';
import type { AccessManagement } from '../services/access-management.js';
import { createAccessController } from '../controllers/access-controller.js';

export function createAccessRoutes(authorization: Authorization, access: AccessManagement) {
  const router = Router();
  const controller = createAccessController(access);
  router.get('/me', authorization.require('profile:read'), controller.me);
  router.get('/staff/admins/count', authorization.requireAdmin('admins:read'), controller.count('admins',true));
  router.get('/staff/admins', authorization.requireAdmin('admins:read'), controller.staffList);
  router.get('/staff/admins/:userId', authorization.requireAdmin('admins:read'), controller.staffDetail);
  router.get('/staff/audit/count', authorization.requireAdmin('access-audit:read'), controller.count('audit',true));
  router.get('/staff/audit', authorization.requireAdmin('access-audit:read'), controller.staffAudit);
  router.get('/staff/audit/:id', authorization.requireAdmin('access-audit:read'), controller.staffAuditDetail);
  router.use(authorization.requireOwner());
  router.get('/catalog', controller.catalog);
  router.get('/admins/count', controller.count('admins',false));
  router.get('/admins', controller.list);
  router.get('/admins/:userId', controller.detail);
  router.get('/candidates', controller.candidates);
  router.get('/audit/count', controller.count('audit',false));
  router.get('/audit', controller.audit);
  router.get('/audit/:id', controller.auditDetail);
  router.post('/admins', controller.appoint);
  router.put('/admins/:userId/permissions', controller.update);
  return router;
}
