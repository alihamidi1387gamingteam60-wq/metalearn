'use client';

import {useCallback,useEffect,useState} from 'react';
import Link from 'next/link';
import {podcastDuration,podcastHref} from './podcast-display';
import {useLocale} from '@/hooks/use-locale';
import {Icon} from '@/components/ui/icon/Icon';
import './latest-podcasts.css';
import '@/components/ui/card-media/card-media.css';

type Podcast = {id:string;title:string;authorName:string;episodeNumber:number};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function LatestPodcasts() {
 const {language}=useLocale(),fa=language==='fa';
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
   <div className="latest-podcasts__grid" dir={fa?'rtl':'ltr'}>{items.map(item=><PodcastCard key={item.id} item={item} fa={fa} />)}</div>
  </>}
 </div>;
}

function PodcastCard({item,fa}:{item:Podcast;fa:boolean}) {
 const [duration,setDuration]=useState<number|null>(null);
 return <article className="latest-podcasts__card card-media-owner">
  <Link href={podcastHref(item.id)} className="latest-podcasts__media card-media" aria-label={fa?`جزئیات ${item.title}`:`Details of ${item.title}`}>
   {/* Public media always resolves the published revision. */}
   {/* eslint-disable-next-line @next/next/no-img-element */}
   <img className="latest-podcasts__cover card-media__image" src={`/api/v1/podcasts/${encodeURIComponent(item.id)}/cover`} alt="" loading="lazy" />
  </Link>
  <div className="latest-podcasts__content"><h3 dir="auto"><Link href={podcastHref(item.id)}>{item.title}</Link></h3><p><bdi>{item.authorName}</bdi><span aria-hidden="true"> - </span><span className="latest-podcasts__duration" aria-label={fa?'مدت پادکست':'Podcast duration'}><Icon name="clock" /><bdi dir="ltr">{duration!==null?podcastDuration(duration,fa?'fa':'en'):'--:--'}</bdi></span></p></div>
  <audio hidden preload="metadata" src={`/api/v1/podcasts/${encodeURIComponent(item.id)}/audio`} onLoadedMetadata={e=>setDuration(Number.isFinite(e.currentTarget.duration)&&e.currentTarget.duration>0?e.currentTarget.duration:null)} onDurationChange={e=>setDuration(Number.isFinite(e.currentTarget.duration)&&e.currentTarget.duration>0?e.currentTarget.duration:null)} onError={()=>setDuration(null)} />
  <div className="latest-podcasts__footer"><span className="latest-podcasts__episode">{fa?'اپیزود شماره':'Episode'} {new Intl.NumberFormat(fa?'fa-IR':'en-US').format(item.episodeNumber)}</span><Link className="latest-podcasts__listen ui-button-sheen" href={podcastHref(item.id)} aria-label={fa?`گوش دادن به ${item.title}`:`Listen to ${item.title}`}><span>{fa?'گوش دادن':'Listen'}</span></Link></div>
 </article>;
}
