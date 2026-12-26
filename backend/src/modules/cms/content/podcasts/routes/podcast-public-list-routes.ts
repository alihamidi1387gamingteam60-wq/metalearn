import {Router} from 'express';
import type {Pool} from 'mysql2/promise';
import {podcastPublicListController} from '../controllers/podcast-public-list-controller.js';
import {createPodcastPublicListService} from '../services/podcast-public-list-service.js';

export function createPodcastPublicListRoutes(pool:Pool) {
 const router=Router();
 const service=createPodcastPublicListService(pool);
 router.get('/latest',podcastPublicListController(service));
 router.get('/neighbors/:id',async(req,res,next)=>{
  res.set('Cache-Control','no-store');const id=String(req.params.id);
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return res.sendStatus(404);
  try{const neighbors=await service.neighbors(id);return neighbors?res.json({data:neighbors}):res.sendStatus(404)}catch(error){return next(error)}
 });
 router.get('/detail/:id',async(req,res,next)=>{
  res.set('Cache-Control','no-store');const id=String(req.params.id);
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return res.sendStatus(404);
  try{const detail=await service.detail(id);return detail?res.json({data:detail}):res.sendStatus(404)}catch(error){return next(error)}
 });
 return router;
}
