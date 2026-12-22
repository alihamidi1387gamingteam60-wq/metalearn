import type { Request, Response } from 'express';
import type { AdministrationUsers } from '../services/users-service.js';
import type { DemoWallet } from '../../wallet/services/demo-wallet.js';
import type { AvatarPhotos } from '../../auth/services/avatar-photo.js';
import { historySchema } from '../../wallet/validators/wallet-validators.js';
import { usersQuerySchema, userParamsSchema } from '../validators/users-validators.js';
export function createUsersController(users: AdministrationUsers, wallet?: Pick<DemoWallet, 'read'>, photos?: AvatarPhotos) {
  return {
    list: async (req: Request, res: Response) => {
      const {value,error} = usersQuerySchema.validate(req.query);
      if (error) return res.status(400).json({error:{code:'BAD_REQUEST',message:'Invalid request.'}});
      return res.json({data:await users.list(value.q, value.after ?? null)});
    },
    wallet: async (req: Request, res: Response) => {
      const params = userParamsSchema.validate(req.params);
      const query = historySchema.validate({ ...req.query, limit: 5 });
      if (params.error || query.error || 'limit' in req.query) return res.status(400).json({error:{code:'BAD_REQUEST',message:'Invalid request.'}});
      if (!wallet) return res.status(503).json({error:{code:'DEMO_UNAVAILABLE',message:'Demo wallet unavailable.'}});
      if (!await users.exists(params.value.id)) return res.status(404).json({error:{code:'NOT_FOUND',message:'Not found.'}});
      return res.json({data:{mode:'demo', ...await wallet.read(params.value.id, query.value.before ?? null, 5)}});
    },
    photo: async (req: Request, res: Response) => {
      const { value, error } = userParamsSchema.validate(req.params);
      if (error) return res.status(400).json({error:{code:'BAD_REQUEST',message:'Invalid request.'}});
      const key = await users.photoKey(value.id);
      const file = key && photos ? await photos.read(key) : null;
      if (!file) return res.sendStatus(404);
      res.set({'Content-Type':'image/webp','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});
      return res.send(file);
    },
    detail: async (req: Request, res: Response) => {
      const {value,error} = userParamsSchema.validate(req.params);
      if (error) return res.status(400).json({error:{code:'BAD_REQUEST',message:'Invalid request.'}});
      const result = await users.detail(value.id);
      return result ? res.json({data:result}) : res.status(404).json({error:{code:'NOT_FOUND',message:'Not found.'}});
    }
  };
}
