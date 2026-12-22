import { Router } from 'express';
import type { Authorization } from '../../authorization/middleware/authorization.js';
import type { PendingContactService } from '../services/pending-contact.js';
import { createPendingContactController } from '../controllers/pending-contact-controller.js';

export function createPendingContactRoutes(service: PendingContactService, authorization: Authorization) {
  const router = Router();
  const controller = createPendingContactController(service);
  router.use('/contact', authorization.require('contact:manage'));
  router.post('/contact/start', controller.start);
  router.post('/contact/verify', controller.verify);
  return router;
}
