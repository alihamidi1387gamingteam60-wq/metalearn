import {Router,type Response,type NextFunction} from 'express';
import type {Authorization} from '../../../../authorization/middleware/authorization.js';
import {principalFrom} from '../../../../authorization/middleware/authorization.js';
import {ArticleDeleteError,type ArticleDeleteService} from '../services/article-delete-service.js';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function createArticleDeleteRoutes(auth:Authorization,service:ArticleDeleteService) {
 const router=Router();
 const fail=(error:unknown,res:Response,next:NextFunction)=>error instanceof ArticleDeleteError?res.status(error.code==='FORBIDDEN'?403:error.code==='NOT_FOUND'?404:error.code==='CONFLICT'?409:503).json({error:{code:error.code}}):next(error);
 router.delete('/published/:id',auth.requireAuthenticated(),async(req,res,next)=>{
  const {id}=req.params,body:unknown=req.body;
  if(typeof id!=='string'||!uuid.test(id)||!body||typeof body!=='object'||Array.isArray(body)||Object.keys(req.query).length)return res.sendStatus(400);
  const value=body as Record<string,unknown>;
  if(Object.keys(value).some(k=>!['revisionId','workingRevisionId','title'].includes(k))||typeof value.revisionId!=='string'||!uuid.test(value.revisionId)||!(value.workingRevisionId===null||(typeof value.workingRevisionId==='string'&&uuid.test(value.workingRevisionId)))||typeof value.title!=='string'||value.title.length<1||value.title.length>2000)return res.sendStatus(400);
  const p=principalFrom(res);try{return res.json({data:await service.remove({userId:p.user.id,sessionId:p.sessionId},id,value.revisionId,value.workingRevisionId as string|null,value.title)})}catch(error){return fail(error,res,next)}
 });
 router.get('/deletion-jobs/:id',auth.requireAuthenticated(),async(req,res,next)=>{
  const id=req.params.id;if(typeof id!=='string'||!uuid.test(id)||Object.keys(req.query).length)return res.sendStatus(400);res.set('Cache-Control','private, no-store');const p=principalFrom(res);
  try{return res.json({data:await service.status({userId:p.user.id,sessionId:p.sessionId},id)})}catch(error){return fail(error,res,next)}
 });return router;
}
