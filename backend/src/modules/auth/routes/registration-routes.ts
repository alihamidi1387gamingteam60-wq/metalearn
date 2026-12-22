import { Router } from 'express';
import type { SessionMetadataWriter } from '../repositories/session-metadata.js';
import type { AccessTokens } from '../support/access-token.js';
import type { RegistrationService } from '../services/registration-service.js';
import type { RegistrationDiagnostic } from '../support/registration-diagnostic.js';
import { createRegistrationController } from '../controllers/registration-controller.js';

export function createRegistrationRoutes(
  service: RegistrationService,
  secure: boolean,
  access: AccessTokens,
  diagnostic?: RegistrationDiagnostic,
  metadata?: SessionMetadataWriter
) {
  const router = Router();
  const controller = createRegistrationController(service, secure, access, diagnostic, metadata);
  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  router.post('/register', controller.register);
  router.post('/phone/verify-code', controller.verifyPhone);
  router.post('/phone/send-code', controller.sendPhoneCode);
  return router;
}
