import {principalFrom} from '../../../../authorization/middleware/authorization.js';
import {ownerPodcastParams} from '../validators/podcast-owner-validators.js';
import {sendPodcastMedia,type PublishedMedia} from './podcast-public-media-routes.js';
import {Router} from 'express';
import type {Authorization} from '../../../../authorization/middleware/authorization.js';
import {OwnerPodcastError,type PodcastOwnerService} from '../services/podcast-owner-service.js';
import {podcastOwnerController} from '../controllers/podcast-owner-controller.js';
export function createPodcastOwnerRoutes(authorization:Authorization,service:PodcastOwnerService) {
  const router=Router(),controller=podcastOwnerController(service);
  router.get('/detail/:id/media/:kind',authorization.requireAuthenticated(),async(req,res,next)=>{
    const {id,kind}=req.params;if(typeof id!=='string'||typeof kind!=='string'||ownerPodcastParams.validate({id}).error||!['audio','cover'].includes(kind))return res.sendStatus(404);
    const p=principalFrom(res);try{const media=await service.media({userId:p.user.id,sessionId:p.sessionId},id,req.query.working==='1');if(!media)return res.sendStatus(404);return sendPodcastMedia(req,res,next,media as PublishedMedia,kind)}catch(e){if(e instanceof OwnerPodcastError&&e.code==='FORBIDDEN')return res.sendStatus(403);return next(e)}
  });
  router.get('/detail/:id',authorization.requireAuthenticated(),controller.detail);
  router.delete('/detail/:id',authorization.requireAuthenticated(),controller.remove);
  return router;
}
