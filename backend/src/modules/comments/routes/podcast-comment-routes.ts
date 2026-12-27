import {Router,type NextFunction,type Request,type Response} from 'express';
import type {Pool} from 'mysql2/promise';
import type {AvatarPhotos} from '../../auth/services/avatar-photo.js';
import {principalFrom,type Authorization} from '../../authorization/middleware/authorization.js';
import {consumeRateLimitDetailed} from '../../security/mysql-rate-limit.js';
import {CommentWriteError,createPodcastCommentWriter} from '../services/podcast-comment-writer.js';
import {CommentReadError,createPodcastCommentReader,publicCommentPhotoKey} from '../services/podcast-comment-reader.js';
import {CommentModerationError,createPodcastCommentModeration} from '../services/podcast-comment-moderation.js';
import {createPodcastCommentDetail} from '../services/podcast-comment-detail.js';
import {createPodcastCommentQueue,createPodcastCommentQueueCount} from '../services/podcast-comment-queue.js';
import {createPodcastCommentPin} from '../services/podcast-comment-pin.js';
function handle(error:unknown,_req:Request,res:Response,next:NextFunction){
 if(error instanceof CommentReadError||error instanceof CommentWriteError||error instanceof CommentModerationError){const code=error.code;const status=code==='INVALID'?400:code==='UNAUTHORIZED'?401:code==='FORBIDDEN'?403:code==='NOT_FOUND'?404:code==='UNCERTAIN'||code==='UNAVAILABLE'?503:409;return res.status(status).json({error:{code}})}return next(error);
}
function param(value:unknown):string|null|undefined {return value===undefined?null:typeof value==='string'&&value.length>0?value:undefined}
export function createPublicPodcastCommentRoutes(pool:Pool,authorization:Authorization,rateKey:Buffer,photos?:Pick<AvatarPhotos,'read'>){
 const router=Router(),read=createPodcastCommentReader(pool),write=createPodcastCommentWriter(pool),pin=createPodcastCommentPin(pool);
 router.get('/:id/pin-access',authorization.requireAuthenticated(),async(req,res,next)=>{const p=principalFrom(res);try{return res.json({data:await pin({userId:p.user.id,sessionId:p.sessionId},String(req.params.id))})}catch(error){return handle(error,req,res,next)}});
 router.put('/:id/:commentId/pin',authorization.requireAuthenticated(),async(req,res,next)=>{const body=req.body as unknown;if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==1||typeof (body as {pinned?:unknown}).pinned!=='boolean')return res.sendStatus(400);const p=principalFrom(res);try{const limit=await consumeRateLimitDetailed({pool,key:rateKey,scope:'podcast-comment-pin',identifier:p.user.id,max:60,windowMs:3600000,now:new Date()});if(!limit.allowed){res.set('Retry-After',String(limit.retryAfterSeconds));return res.status(429).json({error:{code:'RATE_LIMITED'}})}await pin({userId:p.user.id,sessionId:p.sessionId},String(req.params.id),{commentId:String(req.params.commentId),pinned:(body as {pinned:boolean}).pinned});return res.sendStatus(204)}catch(error){return handle(error,req,res,next)}});
 router.get('/:id/:commentId/author-photo',async(req,res,next)=>{res.set('Cache-Control','no-store');if(!photos)return res.sendStatus(404);try{const key=await publicCommentPhotoKey(pool,String(req.params.id),String(req.params.commentId));if(!key)return res.sendStatus(404);const image=await photos.read(key);if(!image)return res.sendStatus(404);res.set({'Content-Type':'image/webp','X-Content-Type-Options':'nosniff'});return res.send(image)}catch(error){return handle(error,req,res,next)}});
 router.get('/:id',async(req,res,next)=>{const parent=param(req.query.parent),cursor=param(req.query.cursor);if(parent===undefined||cursor===undefined)return res.sendStatus(400);try{return res.json({data:await read(String(req.params.id),parent,cursor)})}catch(error){return handle(error,req,res,next)}});
 router.post('/:id',authorization.requireAuthenticated(),async(req,res,next)=>{const p=principalFrom(res);try{const limit=await consumeRateLimitDetailed({pool,key:rateKey,scope:'podcast-comment-user',identifier:p.user.id,max:12,windowMs:3600000,now:new Date()});if(!limit.allowed){res.set('Retry-After',String(limit.retryAfterSeconds));return res.status(429).json({error:{code:'RATE_LIMITED'}})}return res.status(201).json({data:await write({userId:p.user.id,sessionId:p.sessionId},String(req.params.id),req.body)})}catch(error){return handle(error,req,res,next)}});
 return router;
}
export function createAdminPodcastCommentRoutes(pool:Pool,authorization:Authorization){
 const router=Router(),queue=createPodcastCommentQueue(pool),count=createPodcastCommentQueueCount(pool),detail=createPodcastCommentDetail(pool),moderate=createPodcastCommentModeration(pool);
 router.get('/',authorization.requireAuthenticated(),async(req,res,next)=>{const cursor=param(req.query.cursor),status=req.query.status??'pending';if(cursor===undefined||(status!=='pending'&&status!=='approved'))return res.sendStatus(400);const p=principalFrom(res);try{return res.json({data:await queue({userId:p.user.id,sessionId:p.sessionId},cursor,status)})}catch(error){return handle(error,req,res,next)}});
 router.get('/count',authorization.requireAuthenticated(),async(req,res,next)=>{const p=principalFrom(res);try{return res.json({data:await count({userId:p.user.id,sessionId:p.sessionId})})}catch(error){return handle(error,req,res,next)}});
 router.get('/:commentId',authorization.requireAuthenticated(),async(req,res,next)=>{const p=principalFrom(res);try{return res.json({data:await detail({userId:p.user.id,sessionId:p.sessionId},String(req.params.commentId))})}catch(error){return handle(error,req,res,next)}});
 router.put('/:podcastId/:commentId',authorization.requireAuthenticated(),async(req,res,next)=>{const raw=req.body as unknown;if(!raw||typeof raw!=='object'||Array.isArray(raw))return res.sendStatus(400);const body=raw as Record<string,unknown>,keys=Object.keys(body);if(!['approve','reject','delete','edit'].includes(String(body.action))||keys.some(key=>key!=='action'&&key!=='body')||(body.action!=='edit'&&keys.includes('body'))||(body.action==='edit'&&typeof body.body!=='string'))return res.sendStatus(400);const p=principalFrom(res);try{await moderate({userId:p.user.id,sessionId:p.sessionId},String(req.params.podcastId),String(req.params.commentId),body.action as 'approve'|'reject'|'delete'|'edit',body.body as string|undefined);return res.sendStatus(204)}catch(error){return handle(error,req,res,next)}});
 return router;
}
