import {Router} from 'express';
import type {Authorization} from '../../../../authorization/middleware/authorization.js';
import {principalFrom} from '../../../../authorization/middleware/authorization.js';
import type {ArticleMediaService} from '../services/article-media-service.js';
const idPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function createArticleMediaRoutes(service:ArticleMediaService,auth?:Authorization) {
 const router=Router();
 router.get('/media/:id',...(auth?[auth.requireAuthenticated()]:[]),async(req,res,next)=>{
  const id=req.params.id;if(typeof id!=='string'||!idPattern.test(id))return res.sendStatus(404);
  try{const p=auth?principalFrom(res):null;const bytes=p?await service.working({userId:p.user.id,sessionId:p.sessionId},id):await service.published(id);
   res.set({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"});
   if(!bytes)return res.sendStatus(404);return res.type('image/webp').send(bytes);
  }catch(error){return next(error)}
 });return router;
}
