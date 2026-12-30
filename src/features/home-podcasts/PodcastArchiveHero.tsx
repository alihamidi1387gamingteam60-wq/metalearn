'use client';
import {useEffect,useState} from 'react';
import {DashboardIcon} from '@/features/dashboard/dashboard-icons';
import {PodcastGlassIcon} from './PodcastGlassIcon';

type Stats={total:number;hours:number|null};
export function PodcastArchiveHero({fa}:{fa:boolean}){
 const [stats,setStats]=useState<Stats|null>(null),[state,setState]=useState<'loading'|'ready'|'error'>('loading'),[attempt,setAttempt]=useState(0);
 useEffect(()=>{const controller=new AbortController();async function load(){setState('loading');try{
  const response=await fetch('/api/v1/podcasts/stats',{signal:controller.signal,credentials:'omit',cache:'no-store'});if(!response.ok)throw Error('Stats unavailable');
  const data:unknown=(await response.json())?.data;
  if(!data||typeof data!=='object')throw Error('Invalid stats');const {total,hours}=data as Record<string,unknown>;
  if(!Number.isSafeInteger(total)||(total as number)<0||(hours!==null&&(!Number.isSafeInteger(hours)||(hours as number)<0)))throw Error('Invalid stats');
  if(!controller.signal.aborted){setStats({total:total as number,hours:hours as number|null});setState('ready')}
 }catch{if(!controller.signal.aborted){setStats(null);setState('error')}}}void load();return()=>controller.abort()},[attempt]);
 const number=(value:number)=>new Intl.NumberFormat(fa?'fa-IR':'en-US').format(value);
 return <section className="podcast-hero" aria-labelledby="podcast-hero-title">
  <div className="podcast-hero__content">
   <h1 id="podcast-hero-title">{fa?'داغ‌ترین مباحث در متا کست':'The hottest topics on Metacast'}</h1>
   <p>{fa?'جایی برای انتقال تجربه‌ها و برترین مصاحبه‌ها و گفتگوهای کامیونیتی فارسی':'A place to share experiences and the best interviews and conversations from the Persian community.'}</p>
   <div className="podcast-hero__stats" aria-label={fa?'آمار پادکست‌ها':'Podcast statistics'} aria-live="polite">
    <div className="podcast-hero__stat ui-button-sheen"><DashboardIcon name="podcast"/><span><strong>{stats?number(stats.total):'—'}</strong><small>{fa?'تعداد پادکست‌ها':'Podcasts'}</small></span></div>
    <div className="podcast-hero__stat ui-button-sheen"><DashboardIcon name="clock"/><span><strong><bdi dir="ltr">{stats?.hours!=null?`+${number(stats.hours)}`:'—'}</bdi></strong><small>{fa?'ساعت پادکست':'Hours of podcasts'}</small></span></div>
   </div>
   {state==='loading'&&<span className="podcast-hero__status" role="status">{fa?'در حال دریافت آمار…':'Loading statistics…'}</span>}
   {state==='ready'&&stats?.hours===null&&<span className="podcast-hero__status">{fa?'مدت برخی پادکست‌ها هنوز آماده نیست.':'Some podcast durations are not available yet.'}</span>}
   {state==='error'&&<span className="podcast-hero__status" role="status">{fa?'دریافت آمار ممکن نشد.':'Statistics unavailable.'} <button type="button" onClick={()=>setAttempt(n=>n+1)}>{fa?'تلاش دوباره':'Try again'}</button></span>}
  </div>
  <div className="podcast-hero__art" aria-hidden="true"><PodcastGlassIcon/><span className="podcast-hero__orbit"/><span className="podcast-hero__orbit"/><span className="podcast-hero__orbit"/><span className="podcast-hero__spark podcast-hero__spark--one">✳</span><span className="podcast-hero__spark podcast-hero__spark--two">✦</span></div>
 </section>;
}
