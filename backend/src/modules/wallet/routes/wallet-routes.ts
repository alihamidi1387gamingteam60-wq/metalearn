import { Router } from 'express';
import type { Authorization } from '../../authorization/middleware/authorization.js';
import type { DemoWallet } from '../services/demo-wallet.js';
import { createWalletController } from '../controllers/wallet-controller.js';

export function createWalletRoutes(wallet: DemoWallet, authorization: Authorization) {
  const router = Router();
  const controller = createWalletController(wallet);
  router.use('/wallet', authorization.require('profile:read'));
  router.get('/wallet', controller.read);
  router.post('/wallet/demo-top-up', controller.topUp);
  return router;
}
