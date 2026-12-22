import { Router } from 'express';
import type { Authorization } from '../../authorization/middleware/authorization.js';
import type { EmailVerification } from '../services/email-verification.js';
import { createEmailController } from '../controllers/email-controller.js';

export function createEmailRoutes(service: EmailVerification, authorization: Authorization) {
  const router = Router();
  const controller = createEmailController(service);
  router.use('/email', authorization.require('email:manage'));
  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  router.post('/email/send-code', controller.send);
  router.post('/email/verify-code', controller.verify);
  return router;
}
