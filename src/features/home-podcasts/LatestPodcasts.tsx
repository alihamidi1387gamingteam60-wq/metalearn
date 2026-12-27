'use client';

import {useCallback,useEffect,useRef,useState} from 'react';
import {PodcastCard,type Podcast} from './PodcastCard';
import {useLocale} from '@/hooks/use-locale';
import {initScrollReveal} from '@/components/ui/reveal/scroll-reveal';
import './latest-podcasts.css';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function LatestPodcasts() {
 const {language}=useLocale(),fa=language==='fa',root=useRef<HTMLDivElement>(null);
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
 // Results arrive after the page-wide reveal pass; register the new cards.
 useEffect(()=>{if(status!=='ready'||!root.current)return;return initScrollReveal(root.current)},[status,items]);
 const retry=useCallback(()=>setAttempt(value=>value+1),[]);
 return <div className="latest-podcasts" ref={root}>
  {status==='loading'?<p className="latest-podcasts__state" role="status">{fa?'در حال دریافت متاکست‌ها…':'Loading metacasts…'}</p>:status==='error'?<div className="latest-podcasts__state" role="alert"><p>{fa?'دریافت متاکست‌ها ممکن نشد.':'Could not load metacasts.'}</p><button type="button" onClick={retry}>{fa?'تلاش دوباره':'Try again'}</button></div>:items.length===0?<p className="latest-podcasts__state">{fa?'هنوز متاکستی منتشر نشده است.':'No metacasts have been published yet.'}</p>:<>
   <div className="latest-podcasts__grid" dir={fa?'rtl':'ltr'}>{items.map(item=><PodcastCard key={item.id} item={item} fa={fa} reveal />)}</div>
  </>}
 </div>;
}
