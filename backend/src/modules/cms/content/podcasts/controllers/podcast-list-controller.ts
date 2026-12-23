import type { Request, Response } from 'express';
import { principalFrom } from '../../../../authorization/middleware/authorization.js';
import { podcastListParams, podcastListQuery } from '../validators/podcast-list-validators.js';
import { PodcastAccessError, type PodcastListService } from '../services/podcast-list-service.js';
import type { PodcastView } from '../repositories/podcast-list-repository.js';

export function podcastListController(service:PodcastListService) {
  return async (req:Request,res:Response) => {
    const params=podcastListParams.validate(req.params), query=podcastListQuery.validate(req.query);
    if(params.error||query.error)return res.status(400).json({error:{code:'BAD_REQUEST',message:'Invalid request.'}});
    const principal=principalFrom(res);
    try {return res.json({data:await service.list({userId:principal.user.id,sessionId:principal.sessionId},params.value.view as PodcastView,query.value.after??null,query.value.q??'')});}
    catch(error) {if(error instanceof PodcastAccessError)return res.status(403).json({error:{code:'FORBIDDEN',message:'Forbidden.'}});throw error;}
  };
}
