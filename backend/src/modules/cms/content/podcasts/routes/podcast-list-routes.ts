import { Router } from 'express';
import type { Authorization } from '../../../../authorization/middleware/authorization.js';
import type { PodcastListService } from '../services/podcast-list-service.js';
import {principalFrom} from '../../../../authorization/middleware/authorization.js';
import {PodcastAccessError} from '../services/podcast-list-service.js';
import { podcastListController } from '../controllers/podcast-list-controller.js';
export function createPodcastListRoutes(authorization:Authorization,service:PodcastListService) {
  const router=Router();
  router.get('/queue/count',authorization.requireAuthenticated(),async(_req,res,next)=>{
    res.set('Cache-Control','private, no-store');const p=principalFrom(res);
    try{return res.json({data:{count:await service.countQueue({userId:p.user.id,sessionId:p.sessionId})}})}catch(error){if(error instanceof PodcastAccessError)return res.status(403).json({error:{code:'FORBIDDEN'}});return next(error)}
  });
  router.get('/:view',authorization.requireAuthenticated(),(_req,res,next)=>{res.set('Cache-Control','private, no-store');next()},podcastListController(service));
  return router;
}
