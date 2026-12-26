'use client';

import {useCallback,useEffect,useId,useState} from 'react';
import {useLocale} from '@/hooks/use-locale';
import './latest-podcasts.css';
import '@/components/ui/card-media/card-media.css';

type Podcast = {id:string;title:string;authorName:string;episodeNumber:number};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function LatestPodcasts() {
 const {language}=useLocale(),fa=language==='fa', unavailableId=useId();
 const [items,setItems]=useState<Podcast[]>([]),[status,setStatus]=useState<'loading'|'ready'|'error'>('loading'),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();
  async function load(){
   setStatus('loading');
   try {
    const response=await fetch('/api/v1/podcasts/latest',{signal:controller.signal,cache:'no-store',credentials:'omit'});
    if(!response.ok)throw new Error('Unable to load podcasts');
    const payload:unknown=await response.json();
    const list=(payload as {data?:unknown})?.data;
    if(!Array.isArray(list)||list.length>6||!list.every(item=>item&&typeof item.id==='string'&&uuid.test(item.id)&&typeof item.title==='string'&&typeof item.authorName==='string'&&Number.isSafeInteger(item.episodeNumber)&&item.episodeNumber>0))throw new Error('Invalid response');
    if(!controller.signal.aborted){setItems(list);setStatus('ready')}
   } catch {if(!controller.signal.aborted)setStatus('error')}
  }
  void load();return()=>controller.abort();
 },[attempt]);
 const retry=useCallback(()=>setAttempt(value=>value+1),[]);
 return <div className="latest-podcasts">
  {status==='loading'?<p className="latest-podcasts__state" role="status">{fa?'در حال دریافت متاکست‌ها…':'Loading metacasts…'}</p>:status==='error'?<div className="latest-podcasts__state" role="alert"><p>{fa?'دریافت متاکست‌ها ممکن نشد.':'Could not load metacasts.'}</p><button type="button" onClick={retry}>{fa?'تلاش دوباره':'Try again'}</button></div>:items.length===0?<p className="latest-podcasts__state">{fa?'هنوز متاکستی منتشر نشده است.':'No metacasts have been published yet.'}</p>:<>
   <div className="latest-podcasts__grid">{items.map(item=><article className="latest-podcasts__card card-media-owner" key={item.id}>
    <div className="latest-podcasts__media card-media">
    {/* Public endpoint resolves the current published revision; storage keys remain private. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className="latest-podcasts__cover card-media__image" src={`/api/v1/podcasts/${encodeURIComponent(item.id)}/cover`} alt="" loading="lazy" />
    </div>
    <div className="latest-podcasts__content"><span className="latest-podcasts__episode">{fa?'اپیزود شماره':'Episode'} {new Intl.NumberFormat(fa?'fa-IR':'en-US').format(item.episodeNumber)}</span><h3 dir="auto">{item.title}</h3><p dir="auto">{item.authorName}</p><button type="button" className="latest-podcasts__listen" aria-disabled="true" aria-label={fa?`گوش دادن به ${item.title}`:`Listen to ${item.title}`} aria-describedby={unavailableId} title={fa?'صفحه جزئیات هنوز آماده نیست':'The details page is not available yet'}><span>{fa?'گوش دادن':'Listen'}</span></button></div>
   </article>)}</div>
   <p id={unavailableId} className="visually-hidden">{fa?'صفحه جزئیات متاکست هنوز آماده نیست.':'The metacast details page is not available yet.'}</p>
  </>}
 </div>;
}
