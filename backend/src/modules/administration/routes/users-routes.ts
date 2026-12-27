import type { DemoWallet } from '../../wallet/services/demo-wallet.js';
import type { AvatarPhotos } from '../../auth/services/avatar-photo.js';
import { Router } from 'express';
import type { Authorization } from '../../authorization/middleware/authorization.js';
import type { AdministrationUsers } from '../services/users-service.js';
import { createUsersController } from '../controllers/users-controller.js';
export function createAdministrationUserRoutes(authorization: Authorization, users: AdministrationUsers, wallet?: Pick<DemoWallet, 'read'>, photos?: AvatarPhotos) {
  const router = Router();
  const controller = createUsersController(users, wallet, photos);
  // This narrow admin-only read slice is separate from the owner-only routes below.
  router.get('/staff/users/count', authorization.requireAdmin('users:read'), controller.count(true));
  router.get('/staff/users', authorization.requireAdmin('users:read'), controller.staffList);
  router.get('/staff/users/:id/sessions', authorization.requireAdmin('users:sessions:revoke'), controller.staffSessions.list);
  router.delete('/staff/users/:id/sessions/:sessionId', authorization.requireAdmin('users:sessions:revoke'), controller.staffSessions.revoke);
  router.get('/staff/users/:id/photo', authorization.requireAdmin('users:read'), controller.staffPhoto);
  router.get('/staff/users/:id/contacts', authorization.requireAdmin('users:contacts:read'), controller.staffContacts);
  router.get('/staff/users/:id/wallet', authorization.requireAdmin('wallets:read'), controller.staffWallet);
  router.get('/staff/users/:id', authorization.requireAdmin('users:read'), controller.staffDetail);
  router.put('/staff/users/:id/status', authorization.requireAdmin('users:suspend'), controller.staffStatus);
  router.delete('/staff/users/:id', authorization.requireAdmin('users:delete'), controller.staffRemove);
  // Do not intercept other /admin domains mounted after this router.
  router.use('/users', authorization.requireOwner());
  router.use('/users', (_req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
  router.get('/users/count', controller.count(false));
  router.get('/users', controller.list);
  router.get('/users/:id/sessions', controller.ownerSessions.list);
  router.delete('/users/:id/sessions/:sessionId', controller.ownerSessions.revoke);
  router.delete('/users/:id', controller.remove);
  router.put('/users/:id/status', controller.status);
  router.get('/users/:id/photo', controller.photo);
  router.get('/users/:id/wallet', controller.wallet);
  router.get('/users/:id', controller.detail);
  return router;
}
