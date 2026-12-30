'use client';
import {useEffect} from 'react';
import {adminGet} from '../admin-api';
import {showToast} from '@/components/ui/toast/toast';
import {ARTICLE_CLEANUP_EVENT,articleCleanupId,readArticleCleanupJobs,writeArticleCleanupJobs} from './article-cleanup-tracking';

/** Keep image cleanup tracking out of the UI, including across navigation/reload in this tab. */
export function ArticleCleanupMonitor(){
 useEffect(()=>{
  const jobs=new Set(readArticleCleanupJobs());let live=true,running=false,cursor=0;
  const url=new URL(window.location.href),legacy=url.searchParams.get('cleanup');
  if(url.pathname.startsWith('/admin/articles')&&legacy&&articleCleanupId.test(legacy)){jobs.add(legacy);url.searchParams.delete('cleanup');window.history.replaceState(window.history.state,'',url);writeArticleCleanupJobs([...jobs])}
  async function check(){
   if(running||!jobs.size)return;running=true;
   const all=[...jobs],batch=Array.from({length:Math.min(10,all.length)},(_,index)=>all[(cursor+index)%all.length]);cursor=(cursor+batch.length)%all.length;
   try{await Promise.all(batch.map(async id=>{
    try{const result=await adminGet<{cleanupComplete:boolean}>(`articles/deletion-jobs/${encodeURIComponent(id)}`);
     if(!live||result?.cleanupComplete!==true||!jobs.has(id))return;
     jobs.delete(id);writeArticleCleanupJobs([...jobs]);showToast({fa:'مقاله و تصاویر آن حذف شدند.',en:'The article and its images were deleted.'},'success');
    }catch{/* The server retains the job and retries; retry status checks on the next interval. */}
   }))}finally{running=false}
  }
  const receive=(event:Event)=>{const id=(event as CustomEvent<unknown>).detail;if(typeof id!=='string'||!articleCleanupId.test(id))return;jobs.add(id);writeArticleCleanupJobs([...jobs]);void check()};
  window.addEventListener(ARTICLE_CLEANUP_EVENT,receive);void check();const timer=window.setInterval(()=>void check(),10000);
  return()=>{live=false;window.clearInterval(timer);window.removeEventListener(ARTICLE_CLEANUP_EVENT,receive)};
 },[]);
 return null;
}
