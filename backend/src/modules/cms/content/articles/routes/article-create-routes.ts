import {Router} from 'express';
import multer from 'multer';
import type {Authorization} from '../../../../authorization/middleware/authorization.js';
import {principalFrom} from '../../../../authorization/middleware/authorization.js';
import {ArticleCreateError,ArticleCreateUncertain,type ArticleCreateService} from '../services/article-create-service.js';

const TOTAL=50*1024*1024,FILE=10*1024*1024;
/** Bounded in-memory intake; concurrency is capped before parsing and every byte is counted. */
export function createArticleCreateRoutes(auth:Authorization,service:ArticleCreateService) {
 const router=Router();let active=0;
 router.post(['/submit','/draft'],auth.requireAuthenticated(),async(req,res,next)=>{
  const draft=req.path==='/draft';
  if(active>=2)return res.status(503).json({error:{code:'BUSY'}});active++;
  try {
   const p=principalFrom(res),actor={userId:p.user.id,sessionId:p.sessionId};const allowed=await service.allow(actor);
   if(req.aborted||res.destroyed)return;
   if(allowed!=='ok')return res.status(allowed==='limited'?429:403).json({error:{code:allowed==='limited'?'RATE_LIMITED':'FORBIDDEN'}});
   let total=0;
   const storage:multer.StorageEngine={
    _handleFile(_req,file,done){const chunks:Buffer[]=[];let size=0,finished=false;const finish=(error:Error|null)=>{if(finished)return;finished=true;if(error){file.stream.resume();done(error)}else done(null,{buffer:Buffer.concat(chunks,size),size})};
     file.stream.on('data',(chunk:Buffer)=>{if(finished)return;size+=chunk.length;total+=chunk.length;if(total>TOTAL||size>FILE){finish(new multer.MulterError('LIMIT_FILE_SIZE',file.fieldname));return}chunks.push(chunk)});
     file.stream.on('error',error=>finish(error));file.stream.on('end',()=>finish(null));
    },_removeFile(_req,_file,done){done(null)}
   };
   const parse=multer({storage,limits:{files:21,fileSize:FILE+1,fields:1,fieldSize:1024*1024,parts:22}}).fields([{name:'cover',maxCount:1},{name:'images',maxCount:20}]);
   const failure=await new Promise<unknown>(resolve=>{let settled=false;const finish=(error:unknown)=>{if(settled)return;settled=true;req.off('aborted',aborted);resolve(error)};const aborted=()=>finish(new Error('aborted'));req.once('aborted',aborted);if(req.aborted)aborted();else parse(req,res,finish)});
   if(req.aborted||res.destroyed)return;
   if(failure)return res.status(failure instanceof multer.MulterError&&failure.code==='LIMIT_FILE_SIZE'?413:400).json({error:{code:'INVALID_UPLOAD'}});
   const files=req.files as Record<string,Express.Multer.File[]>|undefined;
   if((!draft&&!files?.cover?.[0])||!req.body||typeof req.body!=='object'||Object.keys(req.body).length!==1||typeof req.body.metadata!=='string')return res.status(400).json({error:{code:'INVALID_UPLOAD'}});
   let metadata:unknown;try{metadata=JSON.parse(req.body.metadata)}catch{return res.status(400).json({error:{code:'INVALID'}})}
   if(!metadata||typeof metadata!=='object'||Array.isArray(metadata))return res.status(400).json({error:{code:'INVALID'}});
   const {draftId,revisionId,editId,publishedRevisionId,workingRevisionId,reviewId,reviewRevisionId,...content}=metadata as Record<string,unknown>;
   const hasEdit=editId!==undefined||publishedRevisionId!==undefined||workingRevisionId!==undefined;
   if(hasEdit&&(typeof editId!=='string'||typeof publishedRevisionId!=='string'||!(workingRevisionId===null||typeof workingRevisionId==='string')))return res.status(400).json({error:{code:'INVALID'}});
   const hasReview=reviewId!==undefined||reviewRevisionId!==undefined;
   if(hasReview&&(typeof reviewId!=='string'||typeof reviewRevisionId!=='string'))return res.status(400).json({error:{code:'INVALID'}});
   if((draftId!==undefined&&typeof draftId!=='string')||(revisionId!==undefined&&typeof revisionId!=='string'))return res.status(400).json({error:{code:'INVALID'}});
   const result=await service.submit(actor,content,files?.cover?.[0]?.buffer??null,(files?.images??[]).map(file=>file.buffer),{draft,id:draftId,revisionId,...(hasEdit?{edit:{id:editId as string,publishedRevisionId:publishedRevisionId as string,workingRevisionId:workingRevisionId as string|null}}:{}),...(hasReview?{review:{id:reviewId as string,revisionId:reviewRevisionId as string}}:{})});
   return res.status(201).json({data:result});
  }catch(error){
   if(error instanceof ArticleCreateError)return res.status(error.code==='FORBIDDEN'?403:error.code==='SLUG_TAKEN'||error.code==='RELATED_UNAVAILABLE'||error.code==='CONFLICT'||error.code==='NO_CHANGES'?409:400).json({error:{code:error.code}});
   if(error instanceof ArticleCreateUncertain)return res.status(503).json({error:{code:'OUTCOME_UNCERTAIN'}});
   return next(error);
  }finally{active--}
 });
 return router;
}
