'use client';
import Link from 'next/link';
import {useCallback,useEffect,useState} from 'react';
import {useLocale} from '@/hooks/use-locale';
import {adminGet} from '../admin-api';
import {AdminContentEmpty} from '../AdminContentEmpty';
import {PodcastUploadForm,type PodcastEditInitial} from './PodcastUploadForm';

type Snapshot=Omit<PodcastEditInitial,'id'>&{owner:boolean;hasPending:boolean};
export function PodcastEditPage({id}:{id:string}) {
 const {language}=useLocale(),fa=language==='fa';const [item,setItem]=useState<Snapshot|null>(null),[state,setState]=useState<'loading'|'error'|'ready'>('loading');
 const load=useCallback(async()=>{setState('loading');try{setItem(await adminGet<Snapshot>(`podcasts/edit/${encodeURIComponent(id)}`));setState('ready')}catch{setState('error')}},[id]);
 useEffect(()=>{void Promise.resolve().then(load)},[load]);
 return <section className="administration-card podcast-management"><div className="podcast-detail__top podcast-edit-heading"><h1>{fa?'ویرایش پادکست':'Edit podcast'}</h1><Link href="/admin/podcasts/mine" className="admin-detail-back">{fa?'بازگشت به پادکست‌ها':'Back to podcasts'}</Link></div>
 {state==='loading'?<p role="status">{fa?'در حال دریافت اطلاعات…':'Loading…'}</p>:state==='error'?<AdminContentEmpty icon="podcast" title={fa?'دریافت پادکست ممکن نشد':'Podcast unavailable'} description={fa?'دریافت اطلاعات ممکن نشد یا اجازهٔ ویرایش نداری.':'Could not load the podcast or you do not have permission.'} retryLabel={fa?'تلاش دوباره':'Retry'} onRetry={()=>void load()}/>:item?.hasPending?<p role="status">{fa?'برای این پادکست نسخه‌ای در انتظار بررسی است؛ پس از پایان بررسی می‌توانی دوباره ویرایش کنی.':'An edit is awaiting review. You can edit again after the review is complete.'}</p>:item?<PodcastUploadForm owner={item.owner} edit={{id,revisionId:item.revisionId,title:item.title,description:item.description??'',tags:item.tags,related:item.related}} onSubmitted={()=>{}} />:null}
 </section>;
}
