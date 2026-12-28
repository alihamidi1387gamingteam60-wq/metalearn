import type {Pool} from 'mysql2/promise';
import {listLatestPublicPodcasts,listPublicPodcastPage,findPublicPodcast,findPublicPodcastNeighbors,publicPodcastStats} from '../repositories/podcast-public-list-repository.js';

/** Public listing never falls back to draft or working revisions. */
export function createPodcastPublicListService(pool:Pool) {
 return {stats:()=>publicPodcastStats(pool),latest:()=>listLatestPublicPodcasts(pool),page:(cursor:string|null,search:string)=>listPublicPodcastPage(pool,cursor,search),detail:(id:string)=>findPublicPodcast(pool,id),neighbors:(id:string)=>findPublicPodcastNeighbors(pool,id)};
}
export type PodcastPublicListService=ReturnType<typeof createPodcastPublicListService>;
