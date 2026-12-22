import { Router } from 'express';
import type { RecoveryService } from './recovery-service.js';
import { createRecoveryController } from './recovery-controller.js';

export function createRecoveryRoutes(service: RecoveryService, secure: boolean) {
  const router = Router();
  const controller = createRecoveryController(service, secure);
  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  router.post('/recovery/request', controller.request);
  router.post('/recovery/verify', controller.verify);
  router.post('/recovery/reset-password', controller.reset);
  return router;
}
