/** The number is a current rank, not an identity; the UUID prevents stale links opening another episode. */
export function podcastHref(episodeNumber:number,id:string) {return `/podcasts/${episodeNumber}/${encodeURIComponent(id)}`}
export function podcastDuration(seconds:number) {
 if(!Number.isFinite(seconds)||seconds<=0)return null;
 const total=Math.floor(seconds),hours=Math.floor(total/3600),minutes=Math.floor(total%3600/60),rest=String(total%60).padStart(2,'0');
 return hours?`${hours}:${String(minutes).padStart(2,'0')}:${rest}`:`${minutes}:${rest}`;
}
