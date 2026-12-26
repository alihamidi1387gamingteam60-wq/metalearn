import type {RequestHandler} from 'express';
import type {PodcastPublicListService} from '../services/podcast-public-list-service.js';

export function podcastPublicListController(service:PodcastPublicListService):RequestHandler {
 return async (_req,res,next)=>{
  res.set('Cache-Control','no-store');
  try {return res.json({data:await service.latest()})} catch(error) {return next(error)}
 };
}
