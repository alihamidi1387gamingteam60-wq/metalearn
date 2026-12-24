'use client';
import Link from 'next/link';
import Image from 'next/image';
import {useRouter,useSearchParams} from 'next/navigation';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useLocale} from '@/hooks/use-locale';
import {AudioPlayer} from '@/components/ui/audio-player/AudioPlayer';
import {adminGet,adminPut} from '../admin-api';
import {showToast} from '@/components/ui/toast/toast';
import {PodcastApproveDialog} from './PodcastApproveDialog';
import {PodcastRejectDialog} from './PodcastRejectDialog';
import {AccountRow} from '../AccountRow';
import './podcasts.css';
type Detail={id:string;title:string;description:string|null;authorId:string;authorName:string;publisherId:string|null;publisherName:string|null;publishedAt:string|null;audioFormat:string|null;audioBytes:number|null;status:string;feedback:string|null;reviewRevisionId?:string|null;tags:string[];related:{id:string;title:string;authorName:string}[]};
export function PodcastDetailPage({id}:{id:string}) {
  const {language}=useLocale(),fa=language==='fa';const params=useSearchParams(),working=params.get('working')==='1',fromUpload=working&&params.get('from')==='upload';const [item,setItem]=useState<Detail|null>(null),[state,setState]=useState<'loading'|'ready'|'error'>('loading');
  const router=useRouter(),submitLock=useRef(false);const [confirmReject,setConfirmReject]=useState(false);const [confirmApprove,setConfirmApprove]=useState(false),[approving,setApproving]=useState(false),[approveError,setApproveError]=useState('');
  async function approve(){
    if(!item?.reviewRevisionId||submitLock.current)return;submitLock.current=true;setApproving(true);setApproveError('');
    try{const result=await adminPut<{data:{cleanupComplete:boolean}}>(`podcasts/review/${encodeURIComponent(id)}/approve`,{revisionId:item.reviewRevisionId,confirmation:'تایید'});setConfirmApprove(false);if(result.data.cleanupComplete){showToast({fa:'پادکست تأیید و منتشر شد.',en:'Podcast approved and published.'},'success');router.push('/admin/podcasts/queue');router.refresh()}else{setItem(current=>current?{...current,reviewRevisionId:null}:current);setApproveError(fa?'ویرایش منتشر شد، اما پاک‌سازی بعضی فایل‌های قبلی کامل نشد؛ journal حذف را برسی کن.':'The edit was published, but some old files could not be removed; inspect the deletion journal.')}}
    catch(error){setConfirmApprove(false);setApproveError(error instanceof Error&&'status' in error&&error.status===422?(fa?'فایل صوتی یا کاور این نسخه موجود یا قابل خواندن نیست، یا اندازهٔ صوت با اطلاعات ثبت‌شده تطابق ندارد؛ پادکست منتشر نشد. محل ذخیره‌سازی را برسی کن.':'The audio or cover is missing or unreadable, or the audio size does not match; the podcast was not published. Check media storage.'):(fa?'تأیید انجام نشد یا نتیجه نامشخص است. پیش از تلاش دوباره وضعیت پادکست را در فهرست برسی کن.':'Approval failed or the result is uncertain. Check the podcast list before retrying.'))}
    finally{submitLock.current=false;setApproving(false)}
  }
  async function reject(reason:string){
    if(!item?.reviewRevisionId||submitLock.current)return;submitLock.current=true;setApproving(true);setApproveError('');
    try{const result=await adminPut<{data:{cleanupComplete:boolean}}>(`podcasts/review/${encodeURIComponent(id)}/reject`,{revisionId:item.reviewRevisionId,reason});setConfirmReject(false);if(result.data.cleanupComplete){showToast({fa:'پادکست رد و پیام برای نویسنده ثبت شد.',en:'Podcast rejected and author notified.'},'success');router.push('/admin/podcasts/queue');router.refresh()}else {setItem(current=>current?{...current,reviewRevisionId:null}:current);setApproveError(fa?'رد و اعلان ثبت شد، اما پاک‌سازی بعضی فایل‌ها کامل نشد؛ journal حذف را برسی کن.':'Rejection and notification were saved, but some files were not removed; inspect the deletion journal.')}}
    catch{setConfirmReject(false);setApproveError(fa?'رد انجام نشد یا نتیجه نامشخص است. پیش از تلاش دوباره صف و فایل‌ها را برسی کن.':'Rejection failed or its outcome is uncertain. Check the queue and files before retrying.')}
    finally{submitLock.current=false;setApproving(false)}
  }
  const load=useCallback(async()=>{setState('loading');try{setItem(await adminGet<Detail>(`podcasts/detail/${encodeURIComponent(id)}${working?'?working=1':''}`));setState('ready')}catch{setState('error')}},[id,working]);
  useEffect(()=>{let active=true;void Promise.resolve().then(()=>{if(active)void load()});return()=>{active=false}},[load]);
  const media=`/api/v1/admin/podcasts/detail/${encodeURIComponent(id)}/media`, query=working?'?working=1':'';
  const statuses:Record<string,string>=fa?{published:'منتشرشده',pending:'در انتظار برسی',draft:'پیش‌نویس',changes_requested:'نیازمند اصلاح'}:{published:'Published',pending:'Pending',draft:'Draft',changes_requested:'Changes requested'};
  return <section className="administration-card admin-card-rings admin-detail-profile podcast-management podcast-detail">
    <div className="podcast-detail__top"><span className="podcast-detail__eyebrow">{fa?'جزئیات پادکست':'Podcast details'}</span><Link className="admin-detail-back" href={fromUpload?'/admin/podcasts/upload':working?'/admin/podcasts/queue':'/admin/podcasts'}>{fromUpload?(fa?'بازگشت به آپلود پادکست':'Back to uploads'):working?(fa?'بازگشت به لیست انتظار':'Back to review queue'):(fa?'بازگشت به پادکست‌ها':'Back to podcasts')}</Link></div>
    {state==='loading'?<p role="status">{fa?'در حال دریافت…':'Loading…'}</p>:state==='error'||!item?<p role="alert">{fa?'دریافت جزئیات ممکن نشد.':'Could not load podcast.'} <button type="button" onClick={()=>void load()}>{fa?'تلاش دوباره':'Retry'}</button></p>:<>
      <div className="podcast-detail__hero">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="podcast-detail__cover" src={`${media}/cover${query}`} alt={fa?`کاور ${item.title}`:`Cover for ${item.title}`} />
        <div className="podcast-detail__summary">
          <div className="podcast-detail__intro"><h1 dir="auto">{item.title}</h1><span className="podcast-status">{statuses[item.status]??item.status}</span></div>
        <div className="admin-detail-meta">
          <div className="admin-detail-field"><span>{fa?'ضبط‌کننده':'Recorded by'}</span><strong>{item.authorName}</strong></div>
          <div className="admin-detail-field"><span>{fa?'منتشرکننده':'Published by'}</span><strong>{item.publisherId?item.publisherName:item.publishedAt?(fa?'نامشخص':'Unknown'):(fa?'هنوز منتشر نشده':'Not published')}</strong></div>
          {item.publishedAt&&!Number.isNaN(Date.parse(item.publishedAt))&&<div className="admin-detail-field"><span>{fa?'زمان انتشار':'Published'}</span><strong>{new Intl.DateTimeFormat(fa?'fa-IR':'en-US',{dateStyle:'medium',timeStyle:'short'}).format(new Date(item.publishedAt))}</strong></div>}
          {item.audioFormat&&item.audioBytes!=null&&<div className="admin-detail-field"><span>{fa?'فایل صوتی':'Audio file'}</span><strong><span className="podcast-detail__file-info" dir={fa?'rtl':'ltr'}><span className="podcast-detail__file-size" dir={fa?'rtl':'ltr'}><bdi dir="ltr">{new Intl.NumberFormat(fa?'fa-IR':'en-US',{maximumFractionDigits:1}).format(item.audioBytes/1024/1024)}</bdi> {fa?'مگابایت':'MiB'}</span><span aria-hidden="true">·</span><bdi dir="ltr">{item.audioFormat.toUpperCase()}</bdi></span></strong></div>}
        </div>
        </div>
      </div>
      <AudioPlayer key={`${id}-${query}`} variant="wide" className="podcast-detail__audio" preload="metadata" src={`${media}/audio${query}`} label={fa?`پخش ${item.title}`:`Play ${item.title}`} />
      <div className="podcast-detail__content">
        <section className="podcast-detail__section"><h2>{fa?'توضیحات':'Description'}</h2><p className="podcast-detail__description" dir="auto">{item.description||'—'}</p></section>
        <section className="podcast-detail__section"><h2>{fa?'تگ‌ها':'Tags'}</h2><div className="podcast-tag-list">{item.tags.length?item.tags.map(tag=><span className="podcast-tag" key={tag}>{tag}</span>):'—'}</div></section>
        <section className="podcast-detail__section podcast-detail__related"><h2>{fa?'پادکست‌های مرتبط':'Related podcasts'}</h2>{item.related.length?<div className="users-list">{item.related.map(related=><AccountRow key={related.id} name={related.title} subtitle={<small>{fa?'ضبط‌کننده: ':'Recorded by: '}{related.authorName}</small>} label={fa?`جزئیات ${related.title}`:`Details for ${related.title}`} href={`/admin/podcasts/detail/${encodeURIComponent(related.id)}`} visual={<Image className="podcast-related-cover" src={`/api/v1/podcasts/${encodeURIComponent(related.id)}/cover`} alt="" width={42} height={42} unoptimized />} />)}</div>:<p>{fa?'پادکست مرتبطی انتخاب نشده است.':'No related podcasts selected.'}</p>}</section>
        {working&&item.reviewRevisionId&&<section className="podcast-review-actions"><button type="button" className="administration-primary" disabled={approving} onClick={()=>setConfirmApprove(true)}>{fa?'تأیید و انتشار':'Approve and publish'}</button><button type="button" className="podcast-review-actions__reject" disabled={approving} onClick={()=>setConfirmReject(true)}>{fa?'رد':'Reject'}</button></section>}
        {approveError&&<p role="alert" className="administration-message">{approveError}</p>}
        {item.feedback&&<section className="podcast-detail__section"><h2>{fa?'پیام برسی':'Review feedback'}</h2><p dir="auto">{item.feedback}</p></section>}
      </div>
    </>}
    {confirmReject&&<PodcastRejectDialog busy={approving} onCancel={()=>setConfirmReject(false)} onConfirm={reason=>void reject(reason)} />}
    {confirmApprove&&<PodcastApproveDialog busy={approving} onCancel={()=>setConfirmApprove(false)} onConfirm={()=>void approve()} />}
  </section>;
}
