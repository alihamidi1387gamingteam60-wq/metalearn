import { Router } from 'express';
import type { Authorization } from '../../../../authorization/middleware/authorization.js';
import type { PodcastListService } from '../services/podcast-list-service.js';
import { podcastListController } from '../controllers/podcast-list-controller.js';
export function createPodcastListRoutes(authorization:Authorization,service:PodcastListService) {
  const router=Router();
  router.get('/:view',authorization.requireAuthenticated(),(_req,res,next)=>{res.set('Cache-Control','private, no-store');next()},podcastListController(service));
  return router;
}
