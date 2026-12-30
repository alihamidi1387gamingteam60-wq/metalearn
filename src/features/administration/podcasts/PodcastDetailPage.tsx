'use client';
import {guardedPush} from '@/lib/navigation/guarded-navigation';
import Link from 'next/link';
import Image from 'next/image';
import {useRouter,useSearchParams} from 'next/navigation';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useLocale} from '@/hooks/use-locale';
import {AudioPlayer} from '@/components/ui/audio-player/AudioPlayer';
import {adminGet,adminPut} from '../admin-api';
import {showToast} from '@/components/ui/toast/toast';
import {PodcastApproveDialog} from './PodcastApproveDialog';
import {PodcastUploadForm} from './PodcastUploadForm';
import {PodcastRejectDialog} from './PodcastRejectDialog';
import {AccountRow} from '../AccountRow';
import {AdminContentEmpty} from '../AdminContentEmpty';
import './podcasts.css';
type Detail={id:string;title:string;description:string|null;authorId:string;authorName:string;publisherId:string|null;publisherName:string|null;publishedAt:string|null;audioFormat:string|null;audioBytes:number|null;status:string;feedback:string|null;reviewRevisionId?:string|null;comparisonRevisionId?:string|null;tags:string[];related:{id:string;title:string;authorName:string}[]};
type Comparison={before:Detail;after:Detail;mediaChanged:{audio:boolean;cover:boolean}};
type Side='before'|'after';
/** Bounded token LCS: large descriptions fall back to marking the entire changed value. */
function markedText(before:string,after:string,side:Side) {
  if(before===after)return side==='before'?before:after;
  const a=before.match(/\s+|[^\s]+/gu)??[],b=after.match(/\s+|[^\s]+/gu)??[];
  if(a.length*b.length>200000) return side==='before'?<del>{before}</del>:<ins>{after}</ins>;
  const width=b.length+1,table=new Uint32Array((a.length+1)*width);
  for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)table[i*width+j]=a[i]===b[j]?table[(i+1)*width+j+1]+1:Math.max(table[(i+1)*width+j],table[i*width+j+1]);
  const result:{text:string;changed:boolean}[]=[];let i=0,j=0;
  const add=(text:string,changed:boolean)=>{const last=result.at(-1);if(last&&last.changed===changed)last.text+=text;else result.push({text,changed})};
  while(i<a.length||j<b.length){if(i<a.length&&j<b.length&&a[i]===b[j]){add(a[i],false);i++;j++}else if(j<b.length&&(i===a.length||table[i*width+j+1]>=table[(i+1)*width+j])){if(side==='after')add(b[j],true);j++}else{if(side==='before')add(a[i],true);i++}}
  return result.map((part,index)=>part.changed?(side==='before'?<del key={index}>{part.text}</del>:<ins key={index}>{part.text}</ins>):part.text);
}
export function PodcastDetailPage({id}:{id:string}) {
  const {language}=useLocale(),fa=language==='fa';const params=useSearchParams(),working=params.get('working')==='1',fromUpload=working&&params.get('from')==='upload',fromMine=params.get('from')==='mine';const [item,setItem]=useState<Detail|null>(null),[state,setState]=useState<'loading'|'ready'|'error'>('loading');
  const router=useRouter(),submitLock=useRef(false);const [comparison,setComparison]=useState<Comparison|null>(null),[side,setSide]=useState<Side>('after'),[comparisonError,setComparisonError]=useState(false);const [confirmReject,setConfirmReject]=useState(false);const [confirmApprove,setConfirmApprove]=useState(false),[approving,setApproving]=useState(false),[approveError,setApproveError]=useState('');
  async function approve(){
    if(!item?.reviewRevisionId||submitLock.current)return;submitLock.current=true;setApproving(true);setApproveError('');
    try{const result=await adminPut<{data:{cleanupComplete:boolean}}>(`podcasts/review/${encodeURIComponent(id)}/approve`,{revisionId:item.reviewRevisionId,confirmation:'تایید'});setConfirmApprove(false);if(result.data.cleanupComplete){showToast({fa:'پادکست تأیید و منتشر شد.',en:'Podcast approved and published.'},'success');guardedPush(router,'/admin/podcasts/queue');router.refresh()}else{setItem(current=>current?{...current,reviewRevisionId:null}:current);setApproveError(fa?'ویرایش منتشر شد، اما پاک‌سازی بعضی فایل‌های قبلی کامل نشد؛ journal حذف را بررسی کن.':'The edit was published, but some old files could not be removed; inspect the deletion journal.')}}
    catch(error){setConfirmApprove(false);setApproveError(error instanceof Error&&'status' in error&&error.status===422?(fa?'فایل صوتی یا کاور این نسخه موجود یا قابل خواندن نیست، یا اندازهٔ صوت با اطلاعات ثبت‌شده تطابق ندارد؛ پادکست منتشر نشد. محل ذخیره‌سازی را بررسی کن.':'The audio or cover is missing or unreadable, or the audio size does not match; the podcast was not published. Check media storage.'):(fa?'تأیید انجام نشد یا نتیجه نامشخص است. پیش از تلاش دوباره وضعیت پادکست را در فهرست بررسی کن.':'Approval failed or the result is uncertain. Check the podcast list before retrying.'))}
    finally{submitLock.current=false;setApproving(false)}
  }
  async function reject(reason:string,confirmation:string){
    if(!item?.reviewRevisionId||submitLock.current)return;submitLock.current=true;setApproving(true);setApproveError('');
    try{const result=await adminPut<{data:{cleanupComplete:boolean}}>(`podcasts/review/${encodeURIComponent(id)}/reject`,{revisionId:item.reviewRevisionId,reason,confirmation});setConfirmReject(false);if(result.data.cleanupComplete){showToast({fa:'پادکست رد و پیام برای نویسنده ثبت شد.',en:'Podcast rejected and author notified.'},'success');guardedPush(router,'/admin/podcasts/queue');router.refresh()}else {setItem(current=>current?{...current,reviewRevisionId:null}:current);setApproveError(fa?'رد و اعلان ثبت شد، اما پاک‌سازی بعضی فایل‌ها کامل نشد؛ journal حذف را بررسی کن.':'Rejection and notification were saved, but some files were not removed; inspect the deletion journal.')}}
    catch{setConfirmReject(false);setApproveError(fa?'رد انجام نشد یا نتیجه نامشخص است. پیش از تلاش دوباره صف و فایل‌ها را بررسی کن.':'Rejection failed or its outcome is uncertain. Check the queue and files before retrying.')}
    finally{submitLock.current=false;setApproving(false)}
  }
  const [reviewEdit,setReviewEdit]=useState(false);
  const load=useCallback(async()=>{setState('loading');setComparison(null);setComparisonError(false);setSide('after');try{const detail=await adminGet<Detail>(`podcasts/detail/${encodeURIComponent(id)}${working?'?working=1':''}`);setItem(detail);setState('ready');const comparisonRevision=detail.comparisonRevisionId??detail.reviewRevisionId;if(working&&comparisonRevision){try{const result=await adminGet<Comparison|null>(`podcasts/review/${encodeURIComponent(id)}/comparison?revision=${encodeURIComponent(comparisonRevision)}`);if(result?.before&&result.after&&result.mediaChanged)setComparison(result)}catch{setComparisonError(true)}}}catch{setState('error')}},[id,working]);
  useEffect(()=>{let active=true;void Promise.resolve().then(()=>{if(active)void load()});return()=>{active=false}},[load]);
  const media=`/api/v1/admin/podcasts/detail/${encodeURIComponent(id)}/media`, query=working?'?working=1':'';
  const shown=comparison?(side==='before'?comparison.before:comparison.after):item;
  const comparisonRevision=item?.comparisonRevisionId??item?.reviewRevisionId;
  const comparisonMedia=comparison&&comparisonRevision?`/api/v1/admin/podcasts/review/${encodeURIComponent(id)}/comparison/${side}`:null;
  const mediaUrl=(kind:'audio'|'cover')=>comparisonMedia?`${comparisonMedia}/${kind}?revision=${encodeURIComponent(comparisonRevision!)}`:`${media}/${kind}${query}`;
  const text=(field:'title'|'description')=>comparison?markedText(comparison.before[field]??'',comparison.after[field]??'',side):shown?.[field]||'—';
  const statuses:Record<string,string>=fa?{published:'منتشرشده',pending:'در انتظار بررسی',draft:'پیش‌نویس',changes_requested:'نیازمند اصلاح'}:{published:'Published',pending:'Pending',draft:'Draft',changes_requested:'Changes requested'};
  if(reviewEdit&&working&&item?.reviewRevisionId)return <section className="administration-card podcast-management"><button type="button" className="admin-detail-back" onClick={()=>setReviewEdit(false)}>{fa?'بازگشت به بررسی':'Back to review'}</button><PodcastUploadForm owner review edit={{id,revisionId:item.reviewRevisionId,title:item.title,description:item.description??'',tags:item.tags,related:item.related}} onSubmitted={()=>{}}/></section>;
  return <section className="administration-card admin-card-rings admin-detail-profile podcast-management podcast-detail">
    <div className="podcast-detail__top"><span className="podcast-detail__eyebrow">{fa?'جزئیات پادکست':'Podcast details'}</span><Link className="admin-detail-back" href={fromUpload?'/admin/podcasts/upload':fromMine?(working?'/admin/podcasts/mine?view=pending':'/admin/podcasts/mine'):working?'/admin/podcasts/queue':'/admin/podcasts'}>{fromUpload?(fa?'بازگشت به آپلود پادکست':'Back to uploads'):fromMine?(fa?'بازگشت به پادکست‌های من':'Back to my podcasts'):working?(fa?'بازگشت به لیست انتظار':'Back to review queue'):(fa?'بازگشت به پادکست‌ها':'Back to podcasts')}</Link></div>
    {comparison&&<div className="podcast-compare" role="group" aria-label={fa?'مقایسه نسخه‌ها':'Compare versions'}><div className="podcast-compare__tabs">{(['before','after'] as const).map(value=><button key={value} type="button" className={side===value?'is-active':''} aria-pressed={side===value} onClick={()=>setSide(value)}>{value==='before'?(fa?'قبل از تغییر':'Before changes'):(fa?'بعد از تغییر':'After changes')}</button>)}</div><p>{side==='before'?(fa?'نسخهٔ منتشرشده · موارد حذف‌شده با قرمز':'Published version · removals in red'):(fa?'نسخهٔ پیشنهادی · موارد اضافه‌شده با سبز':'Proposed version · additions in green')}</p></div>}
    {comparisonError&&<p role="alert" className="podcast-compare__error">{fa?'مقایسه در دسترس نیست یا نسخه تغییر کرده است. برای دریافت دوباره تلاش کن.':'Comparison unavailable or the revision has changed. Reload to try again.'} <button type="button" onClick={()=>void load()}>{fa?'دریافت دوباره':'Reload'}</button></p>}
    {state==='loading'?<p role="status">{fa?'در حال دریافت…':'Loading…'}</p>:state==='error'||!item||!shown?<AdminContentEmpty icon="podcast" title={fa?'دریافت پادکست ممکن نشد':'Podcast unavailable'} description={fa?'اتصال، مجوز یا وضعیت پادکست را بررسی کن.':'Check your connection, permissions or the podcast status.'} retryLabel={fa?'تلاش دوباره':'Retry'} onRetry={()=>void load()}/>:<>
      <div className="podcast-detail__hero">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="podcast-detail__cover" src={mediaUrl('cover')} alt={fa?`کاور ${shown.title}`:`Cover for ${shown.title}`} />
        <div className="podcast-detail__summary">
          <div className="podcast-detail__intro"><h1 dir="auto">{text('title')}</h1><span className="podcast-status">{statuses[shown.status]??shown.status}</span></div>
        <div className="admin-detail-meta">
          <div className="admin-detail-field"><span>{fa?'ضبط‌کننده':'Recorded by'}</span><strong>{shown.authorName}</strong></div>
          <div className="admin-detail-field"><span>{fa?'منتشرکننده':'Published by'}</span><strong>{shown.publisherId?shown.publisherName:shown.publishedAt?(fa?'نامشخص':'Unknown'):(fa?'هنوز منتشر نشده':'Not published')}</strong></div>
          {shown.publishedAt&&!Number.isNaN(Date.parse(shown.publishedAt))&&<div className="admin-detail-field"><span>{fa?'زمان انتشار':'Published'}</span><strong>{new Intl.DateTimeFormat(fa?'fa-IR':'en-US',{dateStyle:'medium',timeStyle:'short'}).format(new Date(shown.publishedAt))}</strong></div>}
          {shown.audioFormat&&shown.audioBytes!=null&&<div className="admin-detail-field"><span>{fa?'فایل صوتی':'Audio file'}</span><strong><span className="podcast-detail__file-info" dir={fa?'rtl':'ltr'}><span className="podcast-detail__file-size" dir={fa?'rtl':'ltr'}><bdi dir="ltr">{new Intl.NumberFormat(fa?'fa-IR':'en-US',{maximumFractionDigits:1}).format(shown.audioBytes/1024/1024)}</bdi> {fa?'مگابایت':'MiB'}</span><span aria-hidden="true">·</span><bdi dir="ltr">{shown.audioFormat.toUpperCase()}</bdi></span></strong></div>}
        </div>
        </div>
      </div>
      {comparison&&comparison.mediaChanged.cover&&<p className={`podcast-compare__media podcast-compare__${side}`}>{side==='before'?(fa?'کاور قبلی حذف می‌شود':'Previous cover will be replaced'):(fa?'کاور جدید':'New cover')}</p>}
      {comparison&&comparison.mediaChanged.audio&&<p className={`podcast-compare__media podcast-compare__${side}`}>{side==='before'?(fa?'فایل صوتی قبلی جایگزین می‌شود':'Previous audio will be replaced'):(fa?'فایل صوتی جدید':'New audio file')}</p>}
      <AudioPlayer key={`${id}-${query}-${side}`} variant="wide" className="podcast-detail__audio" preload="metadata" src={mediaUrl('audio')} label={fa?`پخش ${shown.title}`:`Play ${shown.title}`} />
      <div className="podcast-detail__content">
        <section className="podcast-detail__section"><h2>{fa?'توضیحات':'Description'}</h2><p className="podcast-detail__description" dir="auto">{text('description')}</p></section>
        <section className="podcast-detail__section"><h2>{fa?'تگ‌ها':'Tags'}</h2><div className="podcast-tag-list">{shown.tags.length?shown.tags.map(tag=>{const changed=comparison&&!(side==='before'?comparison.after.tags:comparison.before.tags).includes(tag);return <span className={`podcast-tag${changed?` podcast-compare__${side}`:''}`} key={tag}>{tag}{changed&&<span className="podcast-compare__sign" aria-label={side==='before'?(fa?'حذف شده':'Removed'):(fa?'اضافه شده':'Added')}>{side==='before'?' −':' +'}</span>}</span>}):'—'}</div></section>
        <section className="podcast-detail__section podcast-detail__related"><h2>{fa?'پادکست‌های مرتبط':'Related podcasts'}</h2>{comparison&&comparison.before.related.map(x=>x.id).join('|')!==comparison.after.related.map(x=>x.id).join('|')&&<p className="podcast-compare__order">{fa?'فهرست یا ترتیب پادکست‌های مرتبط تغییر کرده است.':'The related podcast list or order has changed.'}</p>}{shown.related.length?<div className="users-list">{shown.related.map(related=>{const changed=comparison&&!(side==='before'?comparison.after.related:comparison.before.related).some(other=>other.id===related.id);return <div key={related.id} className={changed?`podcast-compare__related podcast-compare__${side}`:'podcast-compare__related'}>{changed&&<span className="podcast-compare__related-label">{side==='before'?(fa?'− حذف شده':'− Removed'):(fa?'+ اضافه شده':'+ Added')}</span>}<AccountRow name={related.title} subtitle={<small>{fa?'ضبط‌کننده: ':'Recorded by: '}{related.authorName}</small>} label={fa?`جزئیات ${related.title}`:`Details for ${related.title}`} href={`/admin/podcasts/detail/${encodeURIComponent(related.id)}`} visual={<Image className="podcast-related-cover" src={`/api/v1/podcasts/${encodeURIComponent(related.id)}/cover`} alt="" width={42} height={42} unoptimized />} /></div>})}</div>:<p>{fa?'پادکست مرتبطی انتخاب نشده است.':'No related podcasts selected.'}</p>}</section>
        {working&&item.reviewRevisionId&&<section className="admin-review-actions podcast-review-actions"><button type="button" className="users-action users-action--edit" disabled={approving} onClick={()=>setConfirmApprove(true)}>{fa?'تأیید و انتشار':'Approve and publish'}</button><button type="button" className="users-action users-action--edit" disabled={approving} onClick={()=>setReviewEdit(true)}>{fa?'ویرایش و انتشار':'Edit and publish'}</button><button type="button" className="users-action users-action--delete" disabled={approving} onClick={()=>setConfirmReject(true)}>{fa?'رد و حذف':'Reject and delete'}</button></section>}
        {approveError&&<p role="alert" className="administration-message">{approveError}</p>}
        {item.feedback&&<section className="podcast-detail__section"><h2>{fa?'پیام بررسی':'Review feedback'}</h2><p dir="auto">{item.feedback}</p></section>}
      </div>
    </>}
    {confirmReject&&<PodcastRejectDialog busy={approving} onCancel={()=>setConfirmReject(false)} onConfirm={(reason,confirmation)=>void reject(reason,confirmation)} />}
    {confirmApprove&&<PodcastApproveDialog busy={approving} onCancel={()=>setConfirmApprove(false)} onConfirm={()=>void approve()} />}
  </section>;
}
