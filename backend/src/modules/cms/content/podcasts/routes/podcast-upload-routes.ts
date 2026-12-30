import {MAX_PODCAST_COVER_BYTES} from '../services/podcast-media-storage.js';
import {mkdir,mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {Router} from 'express';
import multer from 'multer';
import type {Authorization} from '../../../../authorization/middleware/authorization.js';
import {principalFrom} from '../../../../authorization/middleware/authorization.js';
import {InvalidPhotoError} from '../../../../auth/services/avatar-photo.js';
import {InvalidPodcastAudio} from '../services/podcast-audio-validation.js';
import {PodcastEditError} from '../services/podcast-edit-service.js';
import {ownerPodcastParams} from '../validators/podcast-owner-validators.js';
import {PodcastCreateError} from '../services/podcast-create-service.js';
import {InvalidPodcastMedia} from '../services/podcast-media-storage.js';
import type {PodcastUploadService} from '../services/podcast-upload-service.js';
import {sendPodcastMedia,type PublishedMedia} from './podcast-public-media-routes.js';
import {privateUploadStorage} from './podcast-upload-storage.js';

// JSON escaping and UTF-8 can require much more than one byte per allowed character.
const MAX_METADATA_BYTES=128*1024;
let active=0;
export function createPodcastUploadRoutes(authorization:Authorization,service:PodcastUploadService) {
  const router=Router();
  router.post('/audio/stage',authorization.requireAuthenticated(),async(req,res,next)=>{
    const p=principalFrom(res),actor={userId:p.user.id,sessionId:p.sessionId};
    const allowed=await service.allow(actor,'stage');if(req.aborted||res.destroyed)return;
    if(allowed!=='ok')return res.sendStatus(allowed==='limited'?429:403);
    if(active>=2)return res.status(503).json({error:{code:'BUSY',message:'Please try again later.'}});active++;let temp:string|undefined;
    try {
      const base=join(service.mediaDirectory,'staging');await mkdir(base,{recursive:true,mode:0o700});temp=await mkdtemp(join(base,'incoming-'));
      const parser=multer({storage:privateUploadStorage(temp),limits:{fileSize:100*1024*1024,files:1,fields:0,parts:1}}).single('audio');
      const error=await new Promise<unknown>(resolve=>{let done=false;const finish=(e:unknown)=>{if(done)return;done=true;req.off('aborted',aborted);resolve(e)};const aborted=()=>finish(new Error('aborted'));req.once('aborted',aborted);if(req.aborted)aborted();else parser(req,res,finish)});
      if(error||!req.file){const tooLarge=error instanceof multer.MulterError&&error.code==='LIMIT_FILE_SIZE';return res.status(tooLarge?413:400).json({error:{code:tooLarge?'AUDIO_TOO_LARGE':'INVALID_UPLOAD',message:'Invalid upload.'}})}
      const result=await service.temporary.stage(actor,req.file.path);if(req.aborted||res.destroyed){await service.temporary.remove(actor,result.id);return}return res.status(201).json({data:result});
    }catch(error){if(error instanceof InvalidPodcastAudio)return res.status(400).json({error:{code:'INVALID_AUDIO',message:'Audio is unsupported, invalid or could not be checked.'}});return next(error)}
    finally{if(temp)await rm(temp,{recursive:true,force:true}).catch(()=>{});active--}
  });
  router.delete('/audio/stage/:id',authorization.requireAuthenticated(),async(req,res,next)=>{
    const p=principalFrom(res),actor={userId:p.user.id,sessionId:p.sessionId};try{if(!await service.canDiscardTemporary(actor))return res.sendStatus(403);await service.temporary.remove(actor,String(req.params.id));return res.sendStatus(204)}catch(error){return next(error)}
  });
  router.get('/review/:id/audio',authorization.requireAuthenticated(),async(req,res,next)=>{
    const id=String(req.params.id);if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return res.sendStatus(404);
    const p=principalFrom(res),actor={userId:p.user.id,sessionId:p.sessionId};try{const media=await service.reviewAudio(actor,id);if(!media)return res.sendStatus(404);return sendPodcastMedia(req,res,next,media as PublishedMedia,'audio',service.mediaDirectory)}catch(error){return next(error)}
  });
  const editError=(error:unknown,res:import('express').Response,next:import('express').NextFunction)=>{
    if(error instanceof PodcastEditError) return res.status(error.code==='FORBIDDEN'?403:error.code==='NOT_FOUND'?404:error.code==='CONFLICT'||error.code==='RELATED_UNAVAILABLE'?409:error.code==='MEDIA_UNAVAILABLE'?422:400).json({error:{code:error.code}});
    if(error instanceof InvalidPodcastAudio||error instanceof InvalidPodcastMedia||error instanceof InvalidPhotoError)return res.status(400).json({error:{code:'INVALID_UPLOAD'}});
    return next(error);
  };
  router.get('/edit/:id',authorization.requireAuthenticated(),async(req,res,next)=>{
    const params=ownerPodcastParams.validate(req.params);if(params.error)return res.sendStatus(400);
    res.set('Cache-Control','private, no-store');const p=principalFrom(res);
    try{return res.json({data:await service.editDetail({userId:p.user.id,sessionId:p.sessionId},params.value.id)})}catch(error){return editError(error,res,next)}
  });
  router.post(['/edit/:id','/review/:id/edit'],authorization.requireAuthenticated(),async(req,res,next)=>{
    const params=ownerPodcastParams.validate(req.params);if(params.error)return res.sendStatus(400);
    const p=principalFrom(res),actor={userId:p.user.id,sessionId:p.sessionId};let temp:string|undefined;
    // Reserve an intake slot before consuming quota; busy requests do not count as edits.
    if(active>=2)return res.status(503).json({error:{code:'BUSY',message:'Please try again later.'}});active++;
    try {
      const review=req.path.startsWith('/review/');const allowed=await service.allowEdit(actor,params.value.id,review);if(req.aborted||res.destroyed)return;
      if(allowed.status==='limited')return res.set('Retry-After',String(allowed.retryAfterSeconds)).status(429).json({error:{code:'RATE_LIMITED',message:'Too many edit requests.'}});
      const base=join(service.mediaDirectory,'staging');await mkdir(base,{recursive:true,mode:0o700});temp=await mkdtemp(join(base,'edit-'));
      const parser=multer({storage:privateUploadStorage(temp),limits:{fileSize:MAX_PODCAST_COVER_BYTES,files:1,fields:3,fieldSize:MAX_METADATA_BYTES,parts:4}}).single('cover');
      const parsed=await new Promise<unknown>(resolve=>{let done=false;const finish=(error:unknown)=>{if(done)return;done=true;req.off('aborted',aborted);resolve(error)};const aborted=()=>finish(new Error('aborted'));req.once('aborted',aborted);if(req.aborted)aborted();else parser(req,res,finish)});
      if(parsed||typeof req.body.metadata!=='string'||typeof req.body.expectedRevision!=='string'||Object.keys(req.body).some(k=>!['metadata','expectedRevision','stagedAudio'].includes(k))||(req.body.stagedAudio!==undefined&&typeof req.body.stagedAudio!=='string'))return res.status(400).json({error:{code:'INVALID_UPLOAD'}});
      let metadata:unknown;try{metadata=JSON.parse(req.body.metadata)}catch{return res.status(400).json({error:{code:'INVALID_UPLOAD'}})}
      const claimed=req.body.stagedAudio?await service.temporary.claim(actor,req.body.stagedAudio):null;
      if(req.body.stagedAudio&&!claimed)return res.sendStatus(404);
      try{return res.status(200).json({data:await service.submitEdit(actor,params.value.id,req.body.expectedRevision,metadata,claimed?.path??null,req.file?.path??null,review)})}finally{if(claimed)await claimed.dispose().catch(()=>{})}
    }catch(error){return editError(error,res,next)}
    finally{if(temp)await rm(temp,{recursive:true,force:true}).catch(()=>{});active--}
  });
  router.post('/submit',authorization.requireAuthenticated(),async(req,res,next)=>{
    const principal=principalFrom(res),actor={userId:principal.user.id,sessionId:principal.sessionId};
    const allowed=await service.allow(actor,'create');
    if(req.aborted||res.destroyed)return;
    if(allowed!=='ok')return res.status(allowed==='limited'?429:403).json({error:{code:allowed==='limited'?'RATE_LIMITED':'FORBIDDEN',message:'Upload not available.'}});
    if(active>=2)return res.status(503).json({error:{code:'BUSY',message:'Please try again later.'}});
    active++;
    let temp:string|undefined;
    try {
      const base=join(service.mediaDirectory,'staging');await mkdir(base,{recursive:true,mode:0o700});temp=await mkdtemp(join(base,'incoming-'));
      const parser=multer({storage:privateUploadStorage(temp),limits:{fileSize:100*1024*1024,files:2,fields:2,fieldSize:MAX_METADATA_BYTES,parts:4}}).fields([{name:'audio',maxCount:1},{name:'cover',maxCount:1}]);
      const parsed=await new Promise<unknown>(resolve=>{
        let settled=false;
        const done=(error:unknown)=>{if(settled)return;settled=true;req.off('aborted',aborted);resolve(error)};
        const aborted=()=>done(new Error('Request aborted'));
        req.once('aborted',aborted);if(req.aborted)aborted();else parser(req,res,error=>done(error));
      });
      if(parsed){return res.status(parsed instanceof multer.MulterError&&parsed.code==='LIMIT_FILE_SIZE'?413:400).json({error:{code:'INVALID_UPLOAD',message:'Invalid upload.'}})}
      const files=req.files as Record<string,Express.Multer.File[]>|undefined;
      if(!files?.cover?.[0]||files.cover[0].size>MAX_PODCAST_COVER_BYTES||typeof req.body.metadata!=='string'||(files.audio?.[0] ? Object.keys(req.body).length!==1 : Object.keys(req.body).length!==2||typeof req.body.stagedAudio!=='string'))return res.status(400).json({error:{code:'INVALID_UPLOAD',message:'Invalid upload.'}});
      let metadata:unknown;try{metadata=JSON.parse(req.body.metadata)}catch{return res.status(400).json({error:{code:'INVALID_UPLOAD',message:'Invalid upload.'}})}
      const claimed=files.audio?.[0]?null:await service.temporary.claim(actor,req.body.stagedAudio);
      if(!files.audio?.[0]&&!claimed)return res.sendStatus(404);
      try{const result=await service.submit(actor,metadata,files.audio?.[0]?.path??claimed!.path,files.cover[0].path);return res.status(201).json({data:result})}finally{if(claimed)await claimed.dispose().catch(()=>{})}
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
