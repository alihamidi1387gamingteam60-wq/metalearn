import type {Pool} from 'mysql2/promise';
import {listLatestPublicPodcasts} from '../repositories/podcast-public-list-repository.js';

/** Public listing never falls back to draft or working revisions. */
export function createPodcastPublicListService(pool:Pool) {
 return {latest:()=>listLatestPublicPodcasts(pool)};
}
export type PodcastPublicListService=ReturnType<typeof createPodcastPublicListService>;
