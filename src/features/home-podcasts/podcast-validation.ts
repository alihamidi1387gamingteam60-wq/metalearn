import type {Podcast} from './PodcastCard';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function isPodcastId(value:unknown):value is string {return typeof value==='string'&&uuid.test(value)}
export function isPodcast(value:unknown):value is Podcast {
 if(!value||typeof value!=='object')return false;
 const item=value as Record<string,unknown>;
 return isPodcastId(item.id)&&typeof item.title==='string'&&typeof item.authorName==='string'&&Number.isSafeInteger(item.episodeNumber)&&Number(item.episodeNumber)>0;
}
