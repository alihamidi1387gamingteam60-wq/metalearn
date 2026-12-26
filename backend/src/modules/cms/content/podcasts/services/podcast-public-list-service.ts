import type {Pool} from 'mysql2/promise';
import {listLatestPublicPodcasts,findPublicPodcast,findPublicPodcastNeighbors} from '../repositories/podcast-public-list-repository.js';

/** Public listing never falls back to draft or working revisions. */
export function createPodcastPublicListService(pool:Pool) {
 return {latest:()=>listLatestPublicPodcasts(pool),detail:(id:string)=>findPublicPodcast(pool,id),neighbors:(id:string)=>findPublicPodcastNeighbors(pool,id)};
}
export type PodcastPublicListService=ReturnType<typeof createPodcastPublicListService>;
