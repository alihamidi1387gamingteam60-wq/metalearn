import { Router } from 'express';
import type { Authorization } from '../../authorization/middleware/authorization.js';
import type { PasswordAuth } from '../services/password-login.js';
import type { SessionMetadataWriter } from '../repositories/session-metadata.js';
import type { AccessTokens } from '../support/access-token.js';
import { createPasswordController } from '../controllers/password-controller.js';

export function createPasswordRoutes(
  auth: PasswordAuth,
  secure: boolean,
  access: AccessTokens,
  authorization: Authorization,
  metadata?: SessionMetadataWriter
) {
  const router = Router();
  const controller = createPasswordController(auth, secure, access, metadata);
  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  router.post('/login', controller.login);
  // Reauthentication must remain bound to the current authenticated account.
  router.post('/reauth', authorization.require('contact:manage'), controller.reauth);
  router.post('/refresh', controller.refresh);
  router.post('/logout', controller.logout);
  router.post('/logout-all', controller.logoutAll);
  return { router, me: controller.me };
}
