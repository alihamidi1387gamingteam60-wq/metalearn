import {reportHandledException} from '../../../../../observability/error-logger.js';
import type {Request,Response,NextFunction} from 'express';
import {principalFrom} from '../../../../authorization/middleware/authorization.js';
import {OwnerPodcastError,type PodcastOwnerService} from '../services/podcast-owner-service.js';
import {ownerPodcastParams,ownerPodcastDelete} from '../validators/podcast-owner-validators.js';
export function podcastOwnerController(service:PodcastOwnerService) {
  const handler=(remove:boolean)=>async(req:Request,res:Response,next:NextFunction)=>{
    const params=ownerPodcastParams.validate(req.params),body=remove?ownerPodcastDelete.validate(req.body):null;
    if(params.error||body?.error)return res.status(400).json({error:{code:'BAD_REQUEST'}});
    const p=principalFrom(res),actor={userId:p.user.id,sessionId:p.sessionId};
    try {const result=remove?await service.remove(actor,params.value.id,body!.value.confirmTitle):await service.detail(actor,params.value.id,req.query.working==='1');if(!result)return res.status(404).json({error:{code:'NOT_FOUND'}});return res.json({data:result})}
    catch(error){if(error instanceof OwnerPodcastError){if(error.code==='UNCERTAIN'){res.status(503);reportHandledException(req,res,error,'podcast_commit_uncertain')}return res.status(error.code==='FORBIDDEN'?403:error.code==='NOT_FOUND'?404:error.code==='CONFIRMATION'?409:503).json({error:{code:error.code}})}return next(error)}
  };
  return {detail:handler(false),remove:handler(true)};
}
