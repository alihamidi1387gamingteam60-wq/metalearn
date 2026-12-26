import {Router} from 'express';
import type {Pool} from 'mysql2/promise';
import {podcastPublicListController} from '../controllers/podcast-public-list-controller.js';
import {createPodcastPublicListService} from '../services/podcast-public-list-service.js';

export function createPodcastPublicListRoutes(pool:Pool) {
 const router=Router();
 router.get('/latest',podcastPublicListController(createPodcastPublicListService(pool)));
 return router;
}
