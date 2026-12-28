'use client';
import {useEffect,useState} from 'react';
import {useLocale} from '@/hooks/use-locale';
import {CursorPagination} from '@/components/ui/pagination/CursorPagination';
import {PodcastCard,type ArchivePodcast} from './PodcastCard';
import {PodcastArchiveHero} from './PodcastArchiveHero';
import {isArchivePodcast,isPodcastId} from './podcast-validation';
import './latest-podcasts.css';
import './all-podcasts.css';

type Page={items:ArchivePodcast[];nextCursor:string|null};
/** Published-only pages; cached pages support going back without replaying writes. */
export function AllPodcasts(){
 const {language}=useLocale(),fa=language==='fa';
 const [pages,setPages]=useState<Page[]>([]),[index,setIndex]=useState(0),[cursor,setCursor]=useState<string|null>(null),[attempt,setAttempt]=useState(0),[state,setState]=useState<'loading'|'ready'|'error'>('loading');
 useEffect(()=>{const controller=new AbortController();async function load(){
  setState('loading');try{
   const query=cursor?`?${new URLSearchParams({cursor})}`:'';
   const response=await fetch(`/api/v1/podcasts/all${query}`,{signal:controller.signal,credentials:'omit',cache:'no-store'});
   if(!response.ok)throw Error('Unable to load podcasts');
   const data:unknown=(await response.json())?.data;
   if(!data||typeof data!=='object')throw Error('Invalid page');
   const page=data as {items?:unknown;nextCursor?:unknown};
   if(!Array.isArray(page.items)||page.items.length>12||!page.items.every(isArchivePodcast)||(page.nextCursor!==null&&!isPodcastId(page.nextCursor)))throw Error('Invalid page');
   if(!controller.signal.aborted){const result={items:page.items,nextCursor:page.nextCursor as string|null};setPages(old=>cursor?[...old,result]:[result]);setIndex(old=>cursor?old+1:0);setState('ready')}
  }catch{if(!controller.signal.aborted)setState('error')}
 }void load();return()=>controller.abort()},[cursor,attempt]);
 const retry=()=>{setPages([]);setIndex(0);setCursor(null);setAttempt(n=>n+1)};
 const next=()=>{if(state!=='ready')return;if(pages[index+1])setIndex(index+1);else if(pages[index]?.nextCursor)setCursor(pages[index].nextCursor)};
 return <main className="all-podcasts" dir={fa?'rtl':'ltr'}><PodcastArchiveHero fa={fa}/>
  <div className="all-podcasts__listing">
  {state==='error'&&<div className="latest-podcasts__state" role="alert"><p>{fa?'دریافت پادکست‌ها ممکن نشد.':'Could not load podcasts.'}</p><button type="button" onClick={retry}>{fa?'تلاش دوباره':'Try again'}</button></div>}
  {pages[index]&&<div className="latest-podcasts__grid">{pages[index].items.map(item=><PodcastCard key={item.id} item={item} fa={fa} layout="archive"/>)}</div>}
  {state==='loading'&&<p className="latest-podcasts__state" role="status">{fa?'در حال دریافت پادکست‌ها…':'Loading podcasts…'}</p>}
  {state==='ready'&&!pages[index]?.items.length&&<p className="latest-podcasts__state">{fa?'هنوز پادکستی منتشر نشده است.':'No podcasts have been published yet.'}</p>}
  {pages[index]&&<CursorPagination index={index} hasNext={!!pages[index].nextCursor} busy={state!=='ready'} onPrevious={()=>setIndex(i=>i-1)} onNext={next} label={fa?'صفحه‌بندی پادکست‌ها':'Podcast pagination'} className="all-podcasts__pagination"/>}
 </div></main>;
}
