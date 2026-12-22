import { Router } from 'express';
import type { Authorization } from '../../authorization/middleware/authorization.js';
import type { AdministrationUsers } from '../services/users-service.js';
import { createUsersController } from '../controllers/users-controller.js';
export function createAdministrationUserRoutes(authorization: Authorization, users: AdministrationUsers) {
  const router = Router();
  const controller = createUsersController(users);
  router.use(authorization.requireOwner());
  router.get('/users', controller.list);
  router.get('/users/:id', controller.detail);
  return router;
}
