import { principalFrom } from '../../authorization/middleware/authorization.js';
import type { Request, Response } from 'express';
import type { AdministrationUsers } from '../services/users-service.js';
import type { DemoWallet } from '../../wallet/services/demo-wallet.js';
import type { AvatarPhotos } from '../../auth/services/avatar-photo.js';
import { historySchema } from '../../wallet/validators/wallet-validators.js';
import { usersQuerySchema, userParamsSchema, userStatusSchema, deleteUserSchema, sessionParamsSchema, sessionListQuerySchema } from '../validators/users-validators.js';
export function createUsersController(users: AdministrationUsers, wallet?: Pick<DemoWallet, 'read'>, photos?: AvatarPhotos) {
  const sessions = (staff:boolean) => ({
    list: async (req:Request,res:Response) => {
      const params=userParamsSchema.validate(req.params),query=sessionListQuerySchema.validate(req.query);
      if(params.error||query.error)return res.status(400).json({error:{code:'BAD_REQUEST',message:'Invalid request.'}});
      const p=principalFrom(res),result=await users.sessions.list({userId:p.user.id,sessionId:p.sessionId},params.value.id,staff,query.value.after ?? null);
      if(result.status!=='ok')return res.status(result.status==='not_found'?404:403).json({error:{code:result.status.toUpperCase(),message:'Not available.'}});
      return res.json({data:result.data});
    },
    revoke: async (req:Request,res:Response) => {
      const params=sessionParamsSchema.validate(req.params),body=deleteUserSchema.validate(req.body,{convert:false});
      if(params.error||body.error)return res.status(400).json({error:{code:'BAD_REQUEST',message:'Invalid request.'}});
      const p=principalFrom(res),result=await users.sessions.revoke({userId:p.user.id,sessionId:p.sessionId},params.value.id,staff,params.value.sessionId,body.value.confirmName);
      if(result.status!=='ok')return res.status(result.status==='not_found'?404:result.status==='conflict'?409:403).json({error:{code:result.status.toUpperCase(),message:'Unable to revoke session.'}});
      return res.status(204).end();
    }
  });
  const staffSessions=sessions(true),ownerSessions=sessions(false);
  return {
    staffSessions,ownerSessions,
    count: (staff:boolean) => async (_req:Request,res:Response) => {
      const p=principalFrom(res),total=await users.count({userId:p.user.id,sessionId:p.sessionId},staff);
      if(total===null)return res.status(403).json({error:{code:'FORBIDDEN',message:'Forbidden.'}});
      return res.json({data:{total}});
    },
    staffPhoto: async (req:Request, res:Response) => {
      const params=userParamsSchema.validate(req.params);if(params.error) return res.status(400).json({error:{code:'BAD_REQUEST',message:'Invalid request.'}});
      const p=principalFrom(res),key=await users.staffPhotoKey({userId:p.user.id,sessionId:p.sessionId},params.value.id);
      const file=key&&photos?await photos.read(key):null;if(!file) return res.sendStatus(404);
      res.set({'Content-Type':'image/webp','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});return res.send(file);
    },
    staffContacts: async (req:Request, res:Response) => {
      const params=userParamsSchema.validate(req.params);if(params.error) return res.status(400).json({error:{code:'BAD_REQUEST',message:'Invalid request.'}});
      const p=principalFrom(res),result=await users.staffSensitiveRead({userId:p.user.id,sessionId:p.sessionId},params.value.id,'contacts');
      if(result.status!=='ok') return res.status(result.status==='not_found'?404:403).json({error:{code:result.status.toUpperCase(),message:'Not available.'}});
      return res.json({data:result.data});
    },
    staffWallet: async (req:Request, res:Response) => {
      const params=userParamsSchema.validate(req.params),query=historySchema.validate({...req.query,limit:5});
      if(params.error||query.error||'limit' in req.query) return res.status(400).json({error:{code:'BAD_REQUEST',message:'Invalid request.'}});
      if(!wallet) return res.status(503).json({error:{code:'DEMO_UNAVAILABLE',message:'Wallet unavailable.'}});
      const p=principalFrom(res),result=await users.staffSensitiveRead({userId:p.user.id,sessionId:p.sessionId},params.value.id,'wallet',query.value.before ?? null);
      if(result.status!=='ok') return res.status(result.status==='not_found'?404:403).json({error:{code:result.status.toUpperCase(),message:'Not available.'}});
      return res.json({data:{mode:'demo',...result.data}});
    },
    staffRemove: async (req:Request, res:Response) => {
      const params=userParamsSchema.validate(req.params),body=deleteUserSchema.validate(req.body,{convert:false});
      if(params.error||body.error) return res.status(400).json({error:{code:'BAD_REQUEST',message:'Invalid request.'}});
      const principal=principalFrom(res);
      const result=await users.deleteAccount({userId:principal.user.id,sessionId:principal.sessionId},params.value.id,body.value.confirmName,true);
      if(result==='cleanup_incomplete') return res.json({data:{cleanupComplete:false}});
      if(result!=='ok') return res.status(result==='unauthorized'?403:result==='not_found'?404:409).json({error:{code:result.toUpperCase(),message:'Unable to delete account.'}});
      return res.status(204).end();
    },
    staffStatus: async (req:Request, res:Response) => {
      const params=userParamsSchema.validate(req.params),body=userStatusSchema.validate(req.body,{convert:false});
      if(params.error||body.error) return res.status(400).json({error:{code:'BAD_REQUEST',message:'Invalid request.'}});
      const principal=principalFrom(res);
      const result=await users.setStatus({userId:principal.user.id,sessionId:principal.sessionId},params.value.id,body.value.expectedStatus,body.value.confirmName,true);
      if(result!=='ok') return res.status(result==='unauthorized'?403:result==='not_found'?404:409).json({error:{code:result.toUpperCase(),message:'Unable to change account status.'}});
      return res.json({data:{status:body.value.expectedStatus==='active'?'suspended':'active'}});
    },
    staffList: async (req: Request, res: Response) => {
      const {value,error}=usersQuerySchema.validate(req.query);
      if(error) return res.status(400).json({error:{code:'BAD_REQUEST',message:'Invalid request.'}});
      const principal=principalFrom(res);
      return res.json({data:await users.staffList({userId:principal.user.id,sessionId:principal.sessionId},value.q,value.after ?? null)});
    },
    staffDetail: async (req: Request, res: Response) => {
      const {value,error}=userParamsSchema.validate(req.params);
      if(error) return res.status(400).json({error:{code:'BAD_REQUEST',message:'Invalid request.'}});
      const principal=principalFrom(res);
      const result=await users.staffDetail({userId:principal.user.id,sessionId:principal.sessionId},value.id);
      return result ? res.json({data:result}) : res.status(404).json({error:{code:'NOT_FOUND',message:'Not found.'}});
    },
    list: async (req: Request, res: Response) => {
      const {value,error} = usersQuerySchema.validate(req.query);
      if (error) return res.status(400).json({error:{code:'BAD_REQUEST',message:'Invalid request.'}});
      return res.json({data:await users.list(value.q, value.after ?? null)});
    },
    remove: async (req: Request, res: Response) => {
      const params=userParamsSchema.validate(req.params); const body=deleteUserSchema.validate(req.body, {convert:false});
      if(params.error || body.error) return res.status(400).json({error:{code:'BAD_REQUEST',message:'Invalid request.'}});
      const principal=principalFrom(res);
      const result=await users.deleteAccount({userId:principal.user.id,sessionId:principal.sessionId},params.value.id,body.value.confirmName);
      if(result==='cleanup_incomplete') return res.json({data:{cleanupComplete:false}});
      if(result!=='ok') return res.status(result==='unauthorized'?401:result==='not_found'?404:409).json({error:{code:result.toUpperCase(),message:'Unable to delete account.'}});
      return res.status(204).end();
    },
    status: async (req: Request, res: Response) => {
      const params = userParamsSchema.validate(req.params); const body = userStatusSchema.validate(req.body, { convert: false });
      if (params.error || body.error) return res.status(400).json({error:{code:'BAD_REQUEST',message:'Invalid request.'}});
      const principal = principalFrom(res);
      const result = await users.setStatus({userId:principal.user.id,sessionId:principal.sessionId}, params.value.id, body.value.expectedStatus, body.value.confirmName);
      if (result !== 'ok') return res.status(result === 'unauthorized' ? 401 : result === 'not_found' ? 404 : 409).json({error:{code:result.toUpperCase(),message:'Unable to change account status.'}});
      return res.json({data:{status:body.value.expectedStatus === 'active' ? 'suspended' : 'active'}});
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
