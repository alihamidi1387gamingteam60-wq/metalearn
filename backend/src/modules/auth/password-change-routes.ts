import { Router } from 'express';
import type { Authorization } from '../authorization/authorization.js';
import type { AccessTokens } from './access-token.js';
import type { SessionMetadataWriter } from './session-metadata.js';
import type { PasswordChange } from './password-change.js';
import { createPasswordChangeController } from './password-change-controller.js';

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
  return router;
}
