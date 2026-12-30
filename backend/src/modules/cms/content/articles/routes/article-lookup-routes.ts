import {Router} from 'express';
import {parseDatetimeKeysetCursor} from '../../../../../support/datetime-keyset-cursor.js';
import type {Authorization} from '../../../../authorization/middleware/authorization.js';
import {principalFrom} from '../../../../authorization/middleware/authorization.js';
import {ArticleLookupForbidden,isArticleSlug,type ArticleLookupService} from '../services/article-lookup-service.js';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function createArticleLookupRoutes(auth:Authorization,service:ArticleLookupService) {
  const router=Router();
  router.get('/stats',auth.requireAuthenticated(),async(req,res,next)=>{
    if(Object.keys(req.query).length)return res.sendStatus(400);const p=principalFrom(res);res.set('Cache-Control','private, no-store');
    try{return res.json({data:await service.stats({userId:p.user.id,sessionId:p.sessionId})})}catch(error){if(error instanceof ArticleLookupForbidden)return res.sendStatus(403);return next(error)}
  });
  router.get('/drafts',auth.requireAuthenticated(),async(req,res,next)=>{
    const after=req.query.after;if(Object.keys(req.query).some(key=>key!=='after')||(after!==undefined&&(typeof after!=='string'||!parseDatetimeKeysetCursor(after))))return res.sendStatus(400);
    const p=principalFrom(res);res.set('Cache-Control','private, no-store');try{return res.json({data:await service.drafts({userId:p.user.id,sessionId:p.sessionId},typeof after==='string'?after:null)})}catch(error){if(error instanceof ArticleLookupForbidden)return res.sendStatus(403);return next(error)}
  });
  router.get('/drafts/:id',auth.requireAuthenticated(),async(req,res,next)=>{
    const id=req.params.id;if(typeof id!=='string'||!uuid.test(id)||Object.keys(req.query).length)return res.sendStatus(400);const p=principalFrom(res);res.set('Cache-Control','private, no-store');
    try{const data=await service.draft({userId:p.user.id,sessionId:p.sessionId},id);return data?res.json({data}):res.sendStatus(404)}catch(error){if(error instanceof ArticleLookupForbidden)return res.sendStatus(403);return next(error)}
  });
  router.get('/edit/:id',auth.requireAuthenticated(),async(req,res,next)=>{
    const id=req.params.id;if(typeof id!=='string'||!uuid.test(id)||Object.keys(req.query).length)return res.sendStatus(400);const p=principalFrom(res);res.set('Cache-Control','private, no-store');
    try{const data=await service.edit({userId:p.user.id,sessionId:p.sessionId},id);return data?res.json({data}):res.sendStatus(404)}catch(error){if(error instanceof ArticleLookupForbidden)return res.sendStatus(403);return next(error)}
  });
  router.get('/detail/:view/:id',auth.requireAuthenticated(),async(req,res,next)=>{
    const {view,id}=req.params;if((view!=='published'&&view!=='own-pending')||typeof id!=='string'||!uuid.test(id)||Object.keys(req.query).length)return res.sendStatus(400);
    const p=principalFrom(res);res.set('Cache-Control','private, no-store');try{const data=await service.detail({userId:p.user.id,sessionId:p.sessionId},id,view);return data?res.json({data}):res.sendStatus(404)}catch(error){if(error instanceof ArticleLookupForbidden)return res.sendStatus(403);return next(error)}
  });
  router.get('/slug-availability',auth.requireAuthenticated(),async(req,res,next)=>{
    const slug=req.query.slug;if(!isArticleSlug(slug)||Object.keys(req.query).some(key=>key!=='slug'))return res.status(400).json({error:{code:'INVALID'}});
    const p=principalFrom(res);try{return res.json({data:await service.slugAvailable({userId:p.user.id,sessionId:p.sessionId},slug)})}
    catch(error){if(error instanceof ArticleLookupForbidden)return res.sendStatus(403);return next(error)}
  });
  router.get('/queue/count',auth.requireAuthenticated(),async(req,res,next)=>{
    if(Object.keys(req.query).length)return res.sendStatus(400);
    const p=principalFrom(res);res.set('Cache-Control','private, no-store');
    try{return res.json({data:await service.countQueue({userId:p.user.id,sessionId:p.sessionId})})}
    catch(error){if(error instanceof ArticleLookupForbidden)return res.sendStatus(403);return next(error)}
  });
  router.get('/queue',auth.requireAuthenticated(),async(req,res,next)=>{
    const after=req.query.after;
    if(Object.keys(req.query).some(key=>key!=='after')||(after!==undefined&&(typeof after!=='string'||!parseDatetimeKeysetCursor(after))))return res.status(400).json({error:{code:'INVALID'}});
    const p=principalFrom(res);try{return res.json({data:await service.queue({userId:p.user.id,sessionId:p.sessionId},typeof after==='string'?after:null)})}
    catch(error){if(error instanceof ArticleLookupForbidden)return res.sendStatus(403);return next(error)}
  });
  router.get('/my-queue',auth.requireAuthenticated(),async(req,res,next)=>{
    const after=req.query.after;
    if(Object.keys(req.query).some(key=>key!=='after')||(after!==undefined&&(typeof after!=='string'||!parseDatetimeKeysetCursor(after))))return res.status(400).json({error:{code:'INVALID'}});
    const p=principalFrom(res);try{return res.json({data:await service.ownQueue({userId:p.user.id,sessionId:p.sessionId},typeof after==='string'?after:null)})}
    catch(error){if(error instanceof ArticleLookupForbidden)return res.sendStatus(403);return next(error)}
  });
  router.get('/list/:view',auth.requireAuthenticated(),async(req,res,next)=>{
    const view=req.params.view,query=req.query.q,after=req.query.after;
    if((view!=='mine'&&view!=='all')||Object.keys(req.query).some(key=>!['q','after'].includes(key))||
      (query!==undefined&&(typeof query!=='string'||query.length>100||/[\u0000-\u001f\u007f]/u.test(query)))||
      (after!==undefined&&(typeof after!=='string'||!parseDatetimeKeysetCursor(after))))return res.status(400).json({error:{code:'INVALID'}});
    const p=principalFrom(res);try{return res.json({data:await service.list({userId:p.user.id,sessionId:p.sessionId},view,typeof query==='string'?query.trim():'',typeof after==='string'?after:null)})}
    catch(error){if(error instanceof ArticleLookupForbidden)return res.sendStatus(403);return next(error)}
  });
  router.get('/related',auth.requireAuthenticated(),async(req,res,next)=>{
    const query=req.query.q,after=req.query.after,exclude=req.query.exclude;
    if(Object.keys(req.query).some(key=>!['q','after','exclude'].includes(key))||(query!==undefined&&(typeof query!=='string'||query.length>100||/[\u0000-\u001f\u007f]/u.test(query)))||(after!==undefined&&(typeof after!=='string'||!uuid.test(after)))||(exclude!==undefined&&(typeof exclude!=='string'||!uuid.test(exclude))))return res.status(400).json({error:{code:'INVALID'}});
    const p=principalFrom(res);try{return res.json({data:await service.related({userId:p.user.id,sessionId:p.sessionId},typeof query==='string'?query.trim():'',typeof after==='string'?after:null,typeof exclude==='string'?exclude:null)})}
    catch(error){if(error instanceof ArticleLookupForbidden)return res.sendStatus(403);return next(error)}
  });
  return router;
}
