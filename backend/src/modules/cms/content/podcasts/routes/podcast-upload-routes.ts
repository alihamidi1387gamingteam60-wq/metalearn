import {MAX_PODCAST_COVER_BYTES} from '../services/podcast-media-storage.js';
import {mkdir,mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {Router} from 'express';
import multer from 'multer';
import type {Authorization} from '../../../../authorization/middleware/authorization.js';
import {principalFrom} from '../../../../authorization/middleware/authorization.js';
import {InvalidPhotoError} from '../../../../auth/services/avatar-photo.js';
import {InvalidPodcastAudio} from '../services/podcast-audio-validation.js';
import {PodcastCreateError} from '../services/podcast-create-service.js';
import {DEFAULT_PODCAST_MEDIA_DIR,InvalidPodcastMedia} from '../services/podcast-media-storage.js';
import type {PodcastUploadService} from '../services/podcast-upload-service.js';
import {privateUploadStorage} from './podcast-upload-storage.js';

let active=0;
export function createPodcastUploadRoutes(authorization:Authorization,service:PodcastUploadService) {
  const router=Router();
  router.post('/submit',authorization.requireAuthenticated(),async(req,res,next)=>{
    const principal=principalFrom(res),actor={userId:principal.user.id,sessionId:principal.sessionId};
    const allowed=await service.allow(actor);
    if(req.aborted||res.destroyed)return;
    if(allowed!=='ok')return res.status(allowed==='limited'?429:403).json({error:{code:allowed==='limited'?'RATE_LIMITED':'FORBIDDEN',message:'Upload not available.'}});
    if(active>=2)return res.status(503).json({error:{code:'BUSY',message:'Please try again later.'}});
    active++;
    let temp:string|undefined;
    try {
      const base=join(DEFAULT_PODCAST_MEDIA_DIR,'staging');await mkdir(base,{recursive:true,mode:0o700});temp=await mkdtemp(join(base,'incoming-'));
      const parser=multer({storage:privateUploadStorage(temp),limits:{fileSize:100*1024*1024,files:2,fields:1,fieldSize:16384,parts:3}}).fields([{name:'audio',maxCount:1},{name:'cover',maxCount:1}]);
      const parsed=await new Promise<unknown>(resolve=>{
        let settled=false;
        const done=(error:unknown)=>{if(settled)return;settled=true;req.off('aborted',aborted);resolve(error)};
        const aborted=()=>done(new Error('Request aborted'));
        req.once('aborted',aborted);if(req.aborted)aborted();else parser(req,res,error=>done(error));
      });
      if(parsed){return res.status(parsed instanceof multer.MulterError&&parsed.code==='LIMIT_FILE_SIZE'?413:400).json({error:{code:'INVALID_UPLOAD',message:'Invalid upload.'}})}
      const files=req.files as Record<string,Express.Multer.File[]>|undefined;
      if(!files?.audio?.[0]||!files.cover?.[0]||files.cover[0].size>MAX_PODCAST_COVER_BYTES||Object.keys(req.body).length!==1||typeof req.body.metadata!=='string')return res.status(400).json({error:{code:'INVALID_UPLOAD',message:'Invalid upload.'}});
      let metadata:unknown;try{metadata=JSON.parse(req.body.metadata)}catch{return res.status(400).json({error:{code:'INVALID_UPLOAD',message:'Invalid upload.'}})}
      const result=await service.submit(actor,metadata,files.audio[0].path,files.cover[0].path);
      return res.status(201).json({data:result});
    } catch(error) {
      if(error instanceof InvalidPodcastAudio||error instanceof InvalidPodcastMedia||error instanceof InvalidPhotoError||error instanceof PodcastCreateError) {
        const status=error instanceof PodcastCreateError&&error.code==='FORBIDDEN'?403:error instanceof PodcastCreateError&&error.code==='RELATED_UNAVAILABLE'?409:400;
        return res.status(status).json({error:{code:error instanceof PodcastCreateError?error.code:'INVALID_UPLOAD',message:'Invalid upload.'}});
      }
      return next(error);
    } finally {if(temp)await rm(temp,{recursive:true,force:true}).catch(()=>{});active--;}
  });
  return router;
}
