import {Router} from 'express';
import type {Authorization} from '../../../../authorization/middleware/authorization.js';
import {principalFrom} from '../../../../authorization/middleware/authorization.js';
import {ArticleReviewError,type ArticleReviewService} from '../services/article-review-service.js';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function createArticleReviewRoutes(auth:Authorization,service:ArticleReviewService) {
 const router=Router();
 const fail=(error:unknown,res:import('express').Response,next:import('express').NextFunction)=>{if(error instanceof ArticleReviewError)return res.status(error.code==='FORBIDDEN'?403:error.code==='NOT_FOUND'?404:error.code==='CONFLICT'?409:error.code==='OUTCOME_UNCERTAIN'?503:400).json({error:{code:error.code}});return next(error)};
 router.get('/review/:id',auth.requireAuthenticated(),async(req,res,next)=>{
  const id=req.params.id;if(typeof id!=='string'||!uuid.test(id))return res.sendStatus(400);res.set('Cache-Control','private, no-store');const p=principalFrom(res);
  try{return res.json({data:await service.detail({userId:p.user.id,sessionId:p.sessionId},id)})}catch(error){return fail(error,res,next)}
 });
 router.post('/review/:id/:action',auth.requireAuthenticated(),async(req,res,next)=>{
  const {id,action}=req.params,body:unknown=req.body;
  if(typeof id!=='string'||!uuid.test(id)||(action!=='approve'&&action!=='reject')||!body||typeof body!=='object'||Array.isArray(body))return res.sendStatus(400);
  const value=body as Record<string,unknown>;if(Object.keys(value).some(key=>!['revisionId','reason','confirmation'].includes(key))||typeof value.revisionId!=='string'||!uuid.test(value.revisionId)||typeof value.reason!=='string'||value.reason.length>2000||value.confirmation!==(action==='approve'?'تایید نهایی':'رد درخواست')||(action==='reject'&&!value.reason.trim())||(action==='approve'&&value.reason!==''))return res.sendStatus(400);
  const p=principalFrom(res);try{return res.json({data:await service.decide({userId:p.user.id,sessionId:p.sessionId},id,value.revisionId,action,value.reason)})}catch(error){return fail(error,res,next)}
 });return router;
}
