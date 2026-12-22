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
  router.get('/staff/users', authorization.requireAdmin('users:read'), controller.staffList);
  router.get('/staff/users/:id', authorization.requireAdmin('users:read'), controller.staffDetail);
  router.use(authorization.requireOwner());
  router.use((_req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
  router.get('/users', controller.list);
  router.delete('/users/:id', controller.remove);
  router.put('/users/:id/status', controller.status);
  router.get('/users/:id/photo', controller.photo);
  router.get('/users/:id/wallet', controller.wallet);
  router.get('/users/:id', controller.detail);
  return router;
}
