import {principalFrom} from '../../../../authorization/middleware/authorization.js';
import {ownerPodcastParams} from '../validators/podcast-owner-validators.js';
import {approvePodcastSchema,reviewFeedbackSchema,notificationPageSchema} from '../validators/podcast-review-validators.js';
import {sendPodcastMedia,type PublishedMedia} from './podcast-public-media-routes.js';
import {Router} from 'express';
import type {Authorization} from '../../../../authorization/middleware/authorization.js';
import {OwnerPodcastError,type PodcastOwnerService} from '../services/podcast-owner-service.js';
import {podcastOwnerController} from '../controllers/podcast-owner-controller.js';
export function createPodcastOwnerRoutes(authorization:Authorization,service:PodcastOwnerService) {
  const router=Router(),controller=podcastOwnerController(service);
  router.get('/detail/:id/media/:kind',authorization.requireAuthenticated(),async(req,res,next)=>{
    const {id,kind}=req.params;if(typeof id!=='string'||typeof kind!=='string'||ownerPodcastParams.validate({id}).error||!['audio','cover'].includes(kind))return res.sendStatus(404);
    const p=principalFrom(res);try{const media=await service.media({userId:p.user.id,sessionId:p.sessionId},id,req.query.working==='1');if(!media)return res.sendStatus(404);return sendPodcastMedia(req,res,next,media as PublishedMedia,kind,service.mediaDirectory)}catch(e){if(e instanceof OwnerPodcastError&&e.code==='FORBIDDEN')return res.sendStatus(403);return next(e)}
  });
  router.get('/review/:id/comparison',authorization.requireAuthenticated(),async(req,res,next)=>{
    const params=ownerPodcastParams.validate(req.params),revision=approvePodcastSchema.extract('revisionId').validate(req.query.revision);
    if(params.error||revision.error)return res.sendStatus(400);
    res.set('Cache-Control','private, no-store');const p=principalFrom(res);
    try{return res.json({data:await service.comparison({userId:p.user.id,sessionId:p.sessionId},params.value.id,revision.value)})}
    catch(error){if(error instanceof OwnerPodcastError)return res.sendStatus(error.code==='FORBIDDEN'?403:409);return next(error)}
  });
  router.get('/review/:id/comparison/:side/:kind',authorization.requireAuthenticated(),async(req,res,next)=>{
    const {id,side,kind}=req.params,revision=approvePodcastSchema.extract('revisionId').validate(req.query.revision);
    if(typeof id!=='string'||ownerPodcastParams.validate({id}).error||revision.error||(side!=='before'&&side!=='after')||(kind!=='audio'&&kind!=='cover'))return res.sendStatus(400);
    const p=principalFrom(res);try{const media=await service.comparisonMedia({userId:p.user.id,sessionId:p.sessionId},id,revision.value,side);if(!media)return res.sendStatus(404);return sendPodcastMedia(req,res,next,media as PublishedMedia,kind,service.mediaDirectory)}
    catch(error){if(error instanceof OwnerPodcastError)return res.sendStatus(error.code==='FORBIDDEN'?403:409);return next(error)}
  });
  router.put('/review/:id/approve',authorization.requireAuthenticated(),async(req,res,next)=>{
    const params=ownerPodcastParams.validate(req.params),body=approvePodcastSchema.validate(req.body);
    if(params.error||body.error)return res.status(400).json({error:{code:'BAD_REQUEST'}});
    const p=principalFrom(res);try{return res.json({data:await service.approve({userId:p.user.id,sessionId:p.sessionId},params.value.id,body.value.revisionId)})}
    catch(error){if(error instanceof OwnerPodcastError)return res.status(error.code==='FORBIDDEN'?403:error.code==='NOT_FOUND'?404:error.code==='CONFLICT'?409:error.code==='MEDIA_UNAVAILABLE'?422:503).json({error:{code:error.code}});return next(error)}
  });
  router.put('/review/:id/reject',authorization.requireAuthenticated(),async(req,res,next)=>{
    const params=ownerPodcastParams.validate(req.params),body=reviewFeedbackSchema.validate(req.body);
    if(params.error||body.error)return res.status(400).json({error:{code:'BAD_REQUEST'}});
    const p=principalFrom(res);try{return res.json({data:await service.reject({userId:p.user.id,sessionId:p.sessionId},params.value.id,body.value.revisionId,body.value.reason)})}
    catch(error){if(error instanceof OwnerPodcastError)return res.status(error.code==='FORBIDDEN'?403:error.code==='NOT_FOUND'?404:error.code==='CONFLICT'?409:error.code==='MEDIA_UNAVAILABLE'?422:503).json({error:{code:error.code}});return next(error)}
  });
  router.get('/my-notifications',authorization.requireAuthenticated(),async(req,res,next)=>{
    const page=notificationPageSchema.validate(req.query);if(page.error)return res.sendStatus(400);
    res.set('Cache-Control','private, no-store');const p=principalFrom(res);try{return res.json({data:await service.notifications({userId:p.user.id,sessionId:p.sessionId},page.value.offset)})}catch(error){return next(error)}
  });
  router.get('/detail/:id',authorization.requireAuthenticated(),controller.detail);
  router.delete('/detail/:id',authorization.requireAuthenticated(),controller.remove);
  return router;
}
