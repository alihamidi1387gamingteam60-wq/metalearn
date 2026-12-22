import { Router } from 'express';
import type { Authorization } from '../../authorization/middleware/authorization.js';
import type { AccessTokens } from '../support/access-token.js';
import type { SessionMetadataWriter } from '../repositories/session-metadata.js';
import type { PasswordChange } from '../services/password-change.js';
import { createPasswordChangeController } from '../controllers/password-change-controller.js';

export function createPasswordChangeRoutes(
  service: PasswordChange,
  authorization: Authorization,
  secure: boolean,
  access: AccessTokens,
  metadata?: SessionMetadataWriter
) {
  const router = Router();
  const controller = createPasswordChangeController(service, secure, access, metadata);
  router.use('/security/password', authorization.require('contact:manage'));
  router.get('/security/password', controller.status);
  router.post('/security/password', controller.change);
  router.post('/security/password/initial', controller.initial);
  return router;
}
