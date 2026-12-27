'use client';
import {useEffect,useState} from 'react';
import {useLocale} from '@/hooks/use-locale';
import {PublicPodcastPlayer} from '@/features/persistent-podcast/PublicPodcastPlayer';
import {PodcastSidebar} from './PodcastSidebar';
import {CommentsSection} from '@/components/ui/comments/CommentsSection';
import {RelatedPodcasts} from './RelatedPodcasts';
import type {Podcast} from './PodcastCard';
import './public-podcast-detail.css';

type Detail={id:string;title:string;description:string|null;authorName:string;authorAvatarId:number|null;authorHasPhoto:boolean;episodeNumber:number;publishedAt:string;tags:string[];related:Podcast[]};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function PublicPodcastDetail({id}:{id:string}) {
 const {language}=useLocale(),fa=language==='fa';
 const [item,setItem]=useState<Detail|null>(null),[state,setState]=useState<'loading'|'ready'|'missing'|'error'>('loading'),[attempt,setAttempt]=useState(0);
 useEffect(()=>{const controller=new AbortController();async function load(){
  setState('loading');if(!uuid.test(id)){setState('missing');return}
  try{const response=await fetch(`/api/v1/podcasts/detail/${encodeURIComponent(id)}`,{credentials:'omit',cache:'no-store',signal:controller.signal});if(response.status===404){setState('missing');return}if(!response.ok)throw Error();const data=(await response.json()).data as Detail;
   if(!data||data.id.toLowerCase()!==id.toLowerCase()||typeof data.title!=='string'||typeof data.authorName!=='string'||!Number.isSafeInteger(data.episodeNumber)||data.episodeNumber<1||(data.authorAvatarId!==null&&(!Number.isInteger(data.authorAvatarId)||data.authorAvatarId<1||data.authorAvatarId>8))||typeof data.authorHasPhoto!=='boolean'||!Array.isArray(data.tags)||!data.tags.every(tag=>typeof tag==='string')||!Array.isArray(data.related)||data.related.length>4||!data.related.every(entry=>entry&&uuid.test(entry.id)&&typeof entry.title==='string'&&typeof entry.authorName==='string'&&Number.isSafeInteger(entry.episodeNumber)&&entry.episodeNumber>0))throw Error();
   if(!controller.signal.aborted){setItem(data);setState('ready')}
  }catch{if(!controller.signal.aborted)setState('error')}
 }void load();return()=>controller.abort()},[id,attempt]);
 return <main className="public-podcast"><div className="public-podcast__layout"><div className="public-podcast__shell" dir={fa?'rtl':'ltr'}>
  {state==='loading'?<p role="status">{fa?'در حال دریافت پادکست…':'Loading podcast…'}</p>:state==='missing'?<p role="alert">{fa?'این پادکست منتشر نشده یا دیگر در دسترس نیست.':'This podcast is not published or is no longer available.'}</p>:state==='error'?<div role="alert"><p>{fa?'دریافت پادکست ممکن نشد.':'Could not load the podcast.'}</p><button onClick={()=>setAttempt(n=>n+1)}>{fa?'تلاش دوباره':'Try again'}</button></div>:item&&<>
   <div className="public-podcast__hero"><div className="public-podcast__cover card-media">
   {/* eslint-disable-next-line @next/next/no-img-element */}
   <img src={`/api/v1/podcasts/${encodeURIComponent(item.id)}/cover`} alt="" /></div><div><span className="public-podcast__episode">{fa?'اپیزود شماره':'Episode'} {new Intl.NumberFormat(fa?'fa-IR':'en-US').format(item.episodeNumber)}</span><h1 dir="auto">{item.title}</h1>{item.publishedAt&&!Number.isNaN(Date.parse(item.publishedAt))&&<p>{fa?'منتشر شده در':'Published on'} {new Intl.DateTimeFormat(fa?'fa-IR':'en-US',{dateStyle:'long'}).format(new Date(item.publishedAt))}</p>}</div></div>
   <PublicPodcastPlayer id={item.id} title={item.title} />
   <section className="public-podcast__section"><h2>{fa?'درباره این اپیزود':'About this episode'}</h2><p className="public-podcast__description" dir="auto">{item.description||'—'}</p></section>
   <RelatedPodcasts items={item.related} fa={fa} />
   {item.tags.length>0&&<section className="public-podcast__section"><h2>{fa?'موضوعات':'Topics'}</h2><div className="public-podcast__tags">{item.tags.map(tag=><span key={tag} dir="auto">{tag}</span>)}</div></section>}
  </>}
 </div>{state==='ready'&&item&&<div className="public-podcast__comments-slot"><CommentsSection key={item.id} podcastId={item.id} fa={fa} firstMessage={fa?'اولین نظر دهنده پادکست باش !':'Be the first to comment on this podcast!'} /></div>}<div className="public-podcast__sidebar-slot" dir={fa?'rtl':'ltr'}>{state==='ready'&&item&&<PodcastSidebar key={item.id} id={item.id} authorName={item.authorName} authorAvatarId={item.authorAvatarId} authorHasPhoto={item.authorHasPhoto} fa={fa} />}</div></div></main>;
}
