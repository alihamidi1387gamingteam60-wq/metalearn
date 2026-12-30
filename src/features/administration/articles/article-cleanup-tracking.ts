'use client';
export const ARTICLE_CLEANUP_KEY='metalearn:article-cleanup-jobs';
export const ARTICLE_CLEANUP_EVENT='metalearn:article-cleanup';
export const articleCleanupId=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function readArticleCleanupJobs():string[]{
 try{const value:unknown=JSON.parse(sessionStorage.getItem(ARTICLE_CLEANUP_KEY)??'[]');return Array.isArray(value)?[...new Set(value.filter((id):id is string=>typeof id==='string'&&articleCleanupId.test(id)))]:[]}catch{return []}
}
export function writeArticleCleanupJobs(ids:string[]){try{sessionStorage.setItem(ARTICLE_CLEANUP_KEY,JSON.stringify(ids))}catch{/* Monitoring still works in memory when storage is unavailable. */}}
export function trackArticleCleanup(id:string){
 if(typeof window==='undefined'||!articleCleanupId.test(id))return;
 const ids=readArticleCleanupJobs();if(!ids.includes(id))writeArticleCleanupJobs([...ids,id]);
 window.dispatchEvent(new CustomEvent(ARTICLE_CLEANUP_EVENT,{detail:id}));
}
