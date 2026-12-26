'use client';

import {useCallback,useEffect,useState} from 'react';
import {useLocale} from '@/hooks/use-locale';
import './latest-podcasts.css';

type Podcast = {id:string;title:string;authorName:string};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function LatestPodcasts() {
 const {language}=useLocale(),fa=language==='fa';
 const [items,setItems]=useState<Podcast[]>([]),[status,setStatus]=useState<'loading'|'ready'|'error'>('loading'),[selected,setSelected]=useState<string|null>(null),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();
  async function load(){
   setStatus('loading');
   try {
    const response=await fetch('/api/v1/podcasts/latest',{signal:controller.signal,cache:'no-store',credentials:'omit'});
    if(!response.ok)throw new Error('Unable to load podcasts');
    const payload:unknown=await response.json();
    const list=(payload as {data?:unknown})?.data;
    if(!Array.isArray(list)||list.length>8||!list.every(item=>item&&typeof item.id==='string'&&uuid.test(item.id)&&typeof item.title==='string'&&typeof item.authorName==='string'))throw new Error('Invalid response');
    if(!controller.signal.aborted){setItems(list);setStatus('ready')}
   } catch {if(!controller.signal.aborted)setStatus('error')}
  }
  void load();return()=>controller.abort();
 },[attempt]);
 const retry=useCallback(()=>setAttempt(value=>value+1),[]);
 const active=items.find(item=>item.id===selected);
 return <div className="latest-podcasts">
  {status==='loading'?<p className="latest-podcasts__state" role="status">{fa?'در حال دریافت متاکست‌ها…':'Loading metacasts…'}</p>:status==='error'?<div className="latest-podcasts__state" role="alert"><p>{fa?'دریافت متاکست‌ها ممکن نشد.':'Could not load metacasts.'}</p><button type="button" onClick={retry}>{fa?'تلاش دوباره':'Try again'}</button></div>:items.length===0?<p className="latest-podcasts__state">{fa?'هنوز متاکستی منتشر نشده است.':'No metacasts have been published yet.'}</p>:<>
   <div className="latest-podcasts__grid">{items.map(item=><article className="latest-podcasts__card" key={item.id}>
    {/* Public endpoint resolves the current published revision; storage keys remain private. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className="latest-podcasts__cover" src={`/api/v1/podcasts/${encodeURIComponent(item.id)}/cover`} alt="" loading="lazy" />
    <div className="latest-podcasts__content"><span className="latest-podcasts__label">{fa?'متاکست':'Metacast'}</span><h3 dir="auto">{item.title}</h3><p dir="auto">{item.authorName}</p><button type="button" aria-expanded={selected===item.id} onClick={()=>setSelected(current=>current===item.id?null:item.id)}>{selected===item.id?(fa?'بستن پخش':'Close player'):(fa?'گوش دادن':'Listen')} <span aria-hidden="true">{fa?'←':'→'}</span></button></div>
   </article>)}</div>
   {active&&<div className="latest-podcasts__player"><div><span>{fa?'پخش متاکست':'Player'}</span><strong dir="auto">{active.title}</strong></div><audio key={active.id} controls preload="none" src={`/api/v1/podcasts/${encodeURIComponent(active.id)}/audio`} aria-label={fa?`پخش ${active.title}`:`Play ${active.title}`}><span>{fa?'مرورگر شما از پخش صوت پشتیبانی نمی‌کند.':'Your browser does not support audio playback.'}</span></audio><button type="button" onClick={()=>setSelected(null)} aria-label={fa?'بستن پخش':'Close player'}>×</button></div>}
  </>}
 </div>;
}
