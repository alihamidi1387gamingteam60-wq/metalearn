import type { Request, Response } from 'express';
import type { AdministrationUsers } from '../services/users-service.js';
import { usersQuerySchema, userParamsSchema } from '../validators/users-validators.js';
export function createUsersController(users: AdministrationUsers) {
  return {
    list: async (req: Request, res: Response) => {
      const {value,error} = usersQuerySchema.validate(req.query);
      if (error) return res.status(400).json({error:{code:'BAD_REQUEST',message:'Invalid request.'}});
      return res.json({data:await users.list(value.q, value.after ?? null)});
    },
    detail: async (req: Request, res: Response) => {
      const {value,error} = userParamsSchema.validate(req.params);
      if (error) return res.status(400).json({error:{code:'BAD_REQUEST',message:'Invalid request.'}});
      const result = await users.detail(value.id);
      return result ? res.json({data:result}) : res.status(404).json({error:{code:'NOT_FOUND',message:'Not found.'}});
    }
  };
}
