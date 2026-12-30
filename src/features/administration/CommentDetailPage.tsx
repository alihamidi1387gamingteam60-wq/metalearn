'use client';
import {guardedPush} from '@/lib/navigation/guarded-navigation';
import {useCallback,useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useLocale} from '@/hooks/use-locale';
import {formatStoredDateTime} from '@/lib/date/format-stored-date-time';
import {AuthApiError} from '@/features/auth/auth-api';
import {PodcastCard,type Podcast} from '@/features/home-podcasts/PodcastCard';
import {adminGet} from './admin-api';
import type {ModeratedComment} from './CommentModerationDialog';
import {CommentReplyDialog} from './CommentReplyDialog';
import {CommentReviewDialog} from './CommentReviewDialog';
import './comments-admin.css';

type Detail=ModeratedComment&{status:'approved'|'pending';parentId:string|null;parent:{body:string;authorName:string}|null;createdAt:string};
type LoadState='loading'|'ready'|'missing'|'error';
export function CommentDetailPage({id,fromPending=false,fromMine=false}:{id:string;fromPending?:boolean;fromMine?:boolean}){
 const {language}=useLocale(),fa=language==='fa',router=useRouter(),sequence=useRef(0);
 const backHref=fromPending?'/admin/comments?status=pending':fromMine?'/admin/comments?scope=own':'/admin/comments',backLabel=fromPending?(fa?'بازگشت به لیست انتظار':'Back to pending review'):(fa?'بازگشت به دیدگاه‌ها':'Back to comments');
 const [item,setItem]=useState<Detail|null>(null),[state,setState]=useState<LoadState>('loading'),[podcast,setPodcast]=useState<Podcast|null>(null),[podcastState,setPodcastState]=useState<LoadState>('loading'),[mode,setMode]=useState<'approve'|'reject'|'reply'|null>(null);
 const load=useCallback(async()=>{const token=++sequence.current;setState('loading');setPodcast(null);setPodcastState('loading');try{
  const data=await adminGet<Detail>(`comments/${encodeURIComponent(id)}`);if(token!==sequence.current)return;
  if(!data||data.id.toLowerCase()!==id.toLowerCase()||typeof data.podcastId!=='string'||typeof data.body!=='string'||typeof data.authorName!=='string'||!['pending','approved'].includes(data.status))throw Error('Invalid comment');
  setItem(data);setState('ready');
  try{const response=await fetch(`/api/v1/podcasts/detail/${encodeURIComponent(data.podcastId)}`,{credentials:'omit',cache:'no-store'});if(response.status===404){if(token===sequence.current)setPodcastState('missing');return}if(!response.ok)throw Error();const p=(await response.json()).data as Podcast;if(!p||p.id?.toLowerCase()!==data.podcastId.toLowerCase()||typeof p.title!=='string'||typeof p.authorName!=='string'||!Number.isSafeInteger(p.episodeNumber)||p.episodeNumber<1)throw Error();if(token===sequence.current){setPodcast(p);setPodcastState('ready')}}catch{if(token===sequence.current)setPodcastState('error')}
 }catch(error){if(token===sequence.current){setItem(null);setState(error instanceof AuthApiError&&error.status===404?'missing':'error')}}},[id]);
 useEffect(()=>{let active=true;const request=sequence;void Promise.resolve().then(()=>{if(active)void load()});return()=>{active=false;request.current++}},[load]);
 return <div className="admin-user-detail" dir={fa?'rtl':'ltr'}>{state!=='ready'&&<Link href={backHref} className="admin-detail-back">{backLabel}</Link>}
 {state==='loading'?<section className="administration-state" role="status">{fa?'در حال دریافت دیدگاه…':'Loading comment…'}</section>:state!=='ready'||!item?<section className="administration-state" role="alert"><p>{state==='missing'?(fa?'دیدگاه پیدا نشد.':'Comment not found.'):(fa?'دریافت دیدگاه ممکن نشد.':'Could not load the comment.')}</p>{state==='error'&&<button type="button" onClick={()=>void load()}>{fa?'تلاش دوباره':'Retry'}</button>}</section>:<>

 <section className="administration-card admin-detail-section comment-detail"><div className="comment-detail__head"><h1>{fa?'جزئیات دیدگاه':'Comment details'}</h1><Link href={backHref} className="admin-detail-back">{backLabel}</Link></div>
 <div className="admin-detail-meta"><div className="admin-detail-field"><span>{fa?'نویسنده':'Author'}</span><strong dir="auto">{item.authorName}</strong></div><div className="admin-detail-field"><span>{fa?'وضعیت':'Status'}</span><strong>{item.status==='approved'?(fa?'منتشرشده':'Published'):(fa?'در انتظار بررسی':'Pending review')}</strong></div><div className="admin-detail-field"><span>{fa?'نوع دیدگاه':'Comment type'}</span><strong>{item.parentId?(fa?'پاسخ':'Reply'):(fa?'دیدگاه اصلی':'Main comment')}</strong></div>{item.createdAt&&<div className="admin-detail-field"><span>{fa?'تاریخ ثبت':'Created'}</span><strong><time dateTime={item.createdAt}>{formatStoredDateTime(item.createdAt,language)}</time></strong></div>}</div>
 <section className="comment-detail__podcast" aria-label={fa?'پادکست دیدگاه':'Comment podcast'}>{podcastState==='ready'&&podcast?<PodcastCard item={podcast} fa={fa} fullLink layout="row"/>:podcastState==='loading'?<p role="status">{fa?'در حال دریافت پادکست…':'Loading podcast…'}</p>:<div role="alert"><p>{podcastState==='missing'?(fa?'پادکست دیگر در دسترس نیست.':'This podcast is no longer available.'):(fa?'دریافت پادکست ممکن نشد.':'Could not load podcast.')}</p><button type="button" onClick={()=>void load()}>{fa?'تلاش دوباره':'Retry'}</button></div>}</section>
 <div className="comment-detail__body"><h2>{item.parentId?(fa?'متن پاسخ':'Reply'):(fa?'متن دیدگاه':'Comment')}</h2><p dir="auto">{item.body}</p></div>
 {item.parentId&&<div className="comment-detail__parent"><h2>{fa?'در پاسخ به دیدگاه':'In reply to'}{item.parent&&<> <span aria-hidden="true">–</span> <bdi>{item.parent.authorName}</bdi></>}</h2>{item.parent?<p dir="auto">{item.parent.body}</p>:<p>{fa?'دیدگاه والد در دسترس نیست.':'The parent comment is unavailable.'}</p>}</div>}
 {item.status==='pending'&&<div className="admin-review-actions comment-detail__review"><button type="button" className="users-action users-action--edit" onClick={()=>setMode('approve')}>{fa?'تأیید و انتشار':'Approve and publish'}</button><button type="button" className="users-action" onClick={()=>setMode('reply')}>{fa?'پاسخ':'Reply'}</button><button type="button" className="users-action users-action--delete" onClick={()=>setMode('reject')}>{fa?'رد و حذف':'Reject and delete'}</button></div>}</section>
 {mode==='reply'&&<CommentReplyDialog item={item} fa={fa} onCancel={()=>setMode(null)} onCompleted={()=>{setMode(null);void load()}}/>}
 {(mode==='approve'||mode==='reject')&&<CommentReviewDialog item={item} fa={fa} decision={mode} onCancel={()=>setMode(null)} onCompleted={(decision,succeeded)=>{setMode(null);if(decision==='reject'&&succeeded){guardedPush(router,backHref);router.refresh()}else void load()}}/>}</>}
 </div>;
}
