import type { Request, Response } from 'express';
import { principalFrom } from '../../authorization/middleware/authorization.js';
import type { DemoWallet } from '../services/demo-wallet.js';
import { historySchema, topUpSchema } from '../validators/wallet-validators.js';

export function createWalletController(wallet: DemoWallet) {
  return {
    read: async (req: Request, res: Response) => {
      const { error, value } = historySchema.validate(req.query);
      if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      const result = await wallet.read(principalFrom(res).user.id, value.before ?? null, value.limit);
      return res.json({ data: { mode: 'demo', ...result } });
    },
    topUp: async (req: Request, res: Response) => {
      const { error, value } = topUpSchema.validate(req.body, { convert: false });
      if (error) return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Invalid request.' } });
      const { user, sessionId } = principalFrom(res);
      const result = await wallet.topUp(user.id, sessionId, value.requestId.toLowerCase(), value.amount);
      if (result.status === 'unauthorized') return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid session.' } });
      if (result.status === 'conflict') return res.status(409).json({ error: { code: 'CONFLICT', message: 'Request already used with different amount.' } });
      if (result.status === 'limit') return res.status(409).json({ error: { code: 'LIMIT', message: 'Demo balance limit reached.' } });
      return res.status(result.replayed ? 200 : 201).json({ data: { mode: 'demo', ...result } });
    }
  };
}
