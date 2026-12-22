import { Router } from 'express';
import type { Authorization } from '../authorization/authorization.js';
import { createProfileController } from './profile-controller.js';
import type { ProfileWriter } from './profile-writer.js';

export function createProfileRoutes(writer: ProfileWriter, authorization: Authorization) {
  const router = Router();
  const controller = createProfileController(writer);
  router.post('/profile/settings', authorization.require('profile:update'), controller.settings);
  router.post('/profile/update', authorization.require('profile:update'), controller.updateName);
  router.post('/profile/avatar', authorization.require('profile:update'), controller.updateAvatar);
  return router;
}
