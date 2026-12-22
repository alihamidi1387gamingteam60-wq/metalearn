import { Router } from 'express';
import type { GoogleService } from '../services/google-service.js';
import type { AccessTokens } from '../support/access-token.js';
import type { SessionMetadataWriter } from '../repositories/session-metadata.js';
import { createGoogleController } from '../controllers/google-controller.js';

export function createGoogleRoutes(
  service: GoogleService,
  secure: boolean,
  frontendOrigin: string,
  access: AccessTokens,
  metadata?: SessionMetadataWriter
) {
  const router = Router();
  const controller = createGoogleController(service, secure, frontendOrigin, access, metadata);
  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });
  router.get('/google', controller.start);
  router.get('/google/callback', controller.callback);
  router.post('/google/complete', controller.complete);
  return router;
}
