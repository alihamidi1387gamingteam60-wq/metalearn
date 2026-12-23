'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {useCallback,useEffect,useState} from 'react';
import {useLocale} from '@/hooks/use-locale';
import {adminGet} from '../admin-api';
import {PodcastAudio} from './PodcastAudio';
import './podcasts.css';
type Detail={id:string;title:string;description:string|null;authorId:string;authorName:string;publisherId:string|null;publisherName:string|null;publishedAt:string|null;audioFormat:string|null;audioBytes:number|null;status:string;feedback:string|null;tags:string[];related:{id:string;title:string}[]};
export function PodcastDetailPage({id}:{id:string}) {
  const {language}=useLocale(),fa=language==='fa';const working=useSearchParams().get('working')==='1';const [item,setItem]=useState<Detail|null>(null),[state,setState]=useState<'loading'|'ready'|'error'>('loading');
  const load=useCallback(async()=>{setState('loading');try{setItem(await adminGet<Detail>(`podcasts/detail/${encodeURIComponent(id)}${working?'?working=1':''}`));setState('ready')}catch{setState('error')}},[id,working]);
  useEffect(()=>{let active=true;void Promise.resolve().then(()=>{if(active)void load()});return()=>{active=false}},[load]);
  const media=`/api/v1/admin/podcasts/detail/${encodeURIComponent(id)}/media`, query=working?'?working=1':'';
  return <section className="administration-card podcast-management podcast-detail"><Link className="podcast-detail__back" href="/admin/podcasts">{fa?'← بازگشت به پادکست‌ها':'← Back to podcasts'}</Link>
    {state==='loading'?<p role="status">{fa?'در حال دریافت…':'Loading…'}</p>:state==='error'||!item?<p role="alert">{fa?'دریافت جزئیات ممکن نشد.':'Could not load podcast.'} <button type="button" onClick={()=>void load()}>{fa?'تلاش دوباره':'Retry'}</button></p>:<>
      {/* The owner-only media endpoint resolves the selected revision and never reveals file keys. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="podcast-detail__cover" src={`${media}/cover${query}`} alt={fa?`کاور ${item.title}`:`Cover for ${item.title}`} />
      <PodcastAudio className="podcast-detail__audio" controls preload="metadata" src={`${media}/audio${query}`} aria-label={fa?`پخش ${item.title}`:`Play ${item.title}`} />
      <div className="podcast-detail__content"><h1 dir="auto">{item.title}</h1><p>{fa?'سازنده:':'Author:'} <Link href={`/admin/users/${encodeURIComponent(item.authorId)}`}>{item.authorName}</Link></p><p>{fa?'منتشرکننده:':'Published by:'} {item.publisherId?<Link href={`/admin/users/${encodeURIComponent(item.publisherId)}`}>{item.publisherName}</Link>:(fa?'هنوز منتشر نشده':'Not published')}</p>
      {item.publishedAt&&!Number.isNaN(Date.parse(item.publishedAt))&&<p>{fa?'زمان انتشار:':'Published:'} {new Intl.DateTimeFormat(fa?'fa-IR':'en-US',{dateStyle:'medium',timeStyle:'short'}).format(new Date(item.publishedAt))}</p>}
      {item.audioFormat&&item.audioBytes!=null&&<p>{fa?'فایل صوتی:':'Audio:'} {item.audioFormat.toUpperCase()} · {new Intl.NumberFormat(fa?'fa-IR':'en-US',{maximumFractionDigits:1}).format(item.audioBytes/1024/1024)} {fa?'مگابایت':'MiB'}</p>}
      <p>{fa?'وضعیت:':'Status:'} {({published:fa?'منتشرشده':'Published',pending:fa?'در انتظار بررسی':'Pending',draft:fa?'پیش‌نویس':'Draft',changes_requested:fa?'نیازمند اصلاح':'Changes requested'} as Record<string,string>)[item.status]??item.status}</p>
      <h2>{fa?'توضیحات':'Description'}</h2><p className="podcast-detail__description" dir="auto">{item.description||'—'}</p><h2>{fa?'تگ‌ها':'Tags'}</h2><div className="podcast-tag-list">{item.tags.length?item.tags.map(tag=><span className="podcast-tag" key={tag}>{tag}</span>):'—'}</div><h2>{fa?'پادکست‌های مرتبط':'Related podcasts'}</h2>{item.related.length?<ul>{item.related.map(related=><li key={related.id}><Link href={`/admin/podcasts/detail/${encodeURIComponent(related.id)}`}>{related.title}</Link></li>)}</ul>:<p>—</p>}{item.feedback&&<><h2>{fa?'پیام بررسی':'Review feedback'}</h2><p dir="auto">{item.feedback}</p></>}</div>
    </>}
  </section>;
}
