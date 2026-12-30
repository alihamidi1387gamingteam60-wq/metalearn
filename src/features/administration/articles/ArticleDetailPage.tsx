'use client';
import {guardedPush} from '@/lib/navigation/guarded-navigation';
import {useCallback,useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {useRouter,useSearchParams} from 'next/navigation';
import type {JSONContent} from '@tiptap/core';
import {useLocale} from '@/hooks/use-locale';
import {useBackdropDismiss} from '@/hooks/use-backdrop-dismiss';
import {adminGet,adminPost} from '../admin-api';
import {AuthApiError} from '@/features/auth/auth-api';
import {AccountRow} from '../AccountRow';
import {DashboardIcon} from '@/features/dashboard/dashboard-icons';
import {ArticleDraftLoader} from './ArticleDraftLoader';
import {AdminContentEmpty} from '../AdminContentEmpty';
import {showToast} from '@/components/ui/toast/toast';
import '../podcasts/podcasts.css';
import './article-review.css';
const Body=dynamic(()=>import('./ArticleReviewBody'),{ssr:false});
type Detail={canReview?:boolean;id:string;revisionId:string;workingRevisionId:string|null;title:string;description:string;slug:string;authorName:string;coverId:string|null;publishedAt?:string|null;tags:string[];related:{id:string;title:string|null;authorName:string|null;coverId:string|null}[];content:JSONContent};
function RelatedCover({id}:{id:string}) {
 const [failed,setFailed]=useState(false);
 if(failed)return <DashboardIcon name="article"/>;
 // eslint-disable-next-line @next/next/no-img-element
 return <img className="article-related-cover" src={`/api/v1/articles/media/${encodeURIComponent(id)}`} alt="" loading="lazy" onError={()=>setFailed(true)}/>;
}
function ArticleReviewConfirm({action,fa,busy,reason,phrase,onReason,onPhrase,onCancel,onConfirm}:{action:'approve'|'reject';fa:boolean;busy:boolean;reason:string;phrase:string;onReason:(value:string)=>void;onPhrase:(value:string)=>void;onCancel:()=>void;onConfirm:()=>void}) {
 const dialog=useRef<HTMLDialogElement>(null),input=useRef<HTMLInputElement>(null),expected=action==='approve'?'تایید نهایی':'رد درخواست';
 const backdrop=useBackdropDismiss<HTMLDialogElement>(onCancel,busy);
 useEffect(()=>{const el=dialog.current;if(!el)return;el.showModal();input.current?.focus();return()=>{if(el.open)el.close()}},[]);
 return <dialog ref={dialog} {...backdrop} className="users-confirm administration-confirm" aria-labelledby="article-review-confirm-title" onCancel={event=>{event.preventDefault();if(!busy)onCancel()}}>
  <h3 id="article-review-confirm-title">{action==='approve'?(fa?'تأیید و انتشار مقاله':'Approve and publish article'):(fa?'رد و حذف درخواست':'Reject and delete submission')}</h3>
  <p>{action==='approve'?(fa?'این نسخه پس از تأیید منتشر و از لیست انتظار خارج می‌شود.':'This revision will be published and removed from the review queue.'):(fa?'نسخه ارسالی و فایل‌های اختصاصی آن حذف می‌شوند. اگر نسخه‌ای قبلاً منتشر شده باشد، آن نسخه باقی می‌ماند. دلیل رد به نویسنده ارسال می‌شود.':'The submitted revision and its exclusive files will be deleted. Any previously published version remains. The reason will be sent to the author.')}</p>
  {action==='reject'&&<><label htmlFor="article-review-reason">{fa?'دلیل رد':'Reason'}</label><textarea id="article-review-reason" value={reason} maxLength={2000} disabled={busy} onChange={event=>onReason(event.target.value)}/></>}
  <p>{fa?'برای ادامه بنویس:':'Type to continue:'} <strong>{expected}</strong></p><input ref={input} value={phrase} disabled={busy} aria-label={fa?'عبارت تأیید':'Confirmation phrase'} onChange={event=>onPhrase(event.target.value)}/>
  <div><button type="button" disabled={busy} onClick={onCancel}>{fa?'انصراف':'Cancel'}</button><button type="button" disabled={busy||phrase!==expected||(action==='reject'&&!reason.trim())} onClick={onConfirm}>{fa?'ثبت':'Confirm'}</button></div>
 </dialog>;
}
export function ArticleDetailPage({id}:{id:string}) {
 const {language}=useLocale(),fa=language==='fa',params=useSearchParams(),router=useRouter();
 const source=params.get('from'),queue=source==='queue',ownPending=source==='my-queue',published=!queue&&!ownPending;
 const back=queue||source==='related-queue'?'/admin/articles/queue':ownPending||source==='related-pending'?'/admin/articles/mine?view=pending':source==='mine'||source==='related-mine'?'/admin/articles/mine':'/admin/articles';
 const relatedSource=queue||source==='related-queue'?'related-queue':ownPending||source==='related-pending'?'related-pending':source==='mine'||source==='related-mine'?'related-mine':'related';
 const [reviewEdit,setReviewEdit]=useState(false);
 const [data,setData]=useState<Detail|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[action,setAction]=useState<'approve'|'reject'|null>(null),[reason,setReason]=useState(''),[phrase,setPhrase]=useState(''),[busy,setBusy]=useState(false),[uncertain,setUncertain]=useState(false);const lock=useRef(false),sequence=useRef(0);
 const load=useCallback(async()=>{const token=++sequence.current;setLoading(true);setError('');try{const value=await adminGet<Detail>(queue?`articles/review/${encodeURIComponent(id)}`:`articles/detail/${ownPending?'own-pending':'published'}/${encodeURIComponent(id)}`);if(token===sequence.current)setData(value)}catch(cause){if(token===sequence.current){setData(null);const code=cause instanceof AuthApiError?cause.code:undefined,status=cause instanceof AuthApiError?cause.status:0;setError(code==='MEDIA_UNAVAILABLE'?(fa?'کاور یا تصاویر نسخه در فضای ذخیره‌سازی موجود یا قابل خواندن نیستند. محل ذخیره‌سازی سرور را بررسی کن.':'The revision cover or images are missing or unreadable. Check server media storage.'):code==='INVALID'?(fa?'اطلاعات ذخیره‌شده این نسخه معتبر نیست؛ جزئیات را در گزارش سرور بررسی کن.':'The stored revision is invalid; check server logs.'):status===401?(fa?'نشست منقضی شده؛ دوباره وارد شو.':'Your session expired; sign in again.'):status===403?(fa?'مجوز بررسی معتبر نیست یا اجازه بررسی درخواست خودت را نداری.':'Review access is denied or this is your own submission.'):status===404||status===409?(fa?'مقاله پیدا نشد یا دیگر در انتظار بررسی نیست؛ فهرست را تازه کن.':'The article was not found or is no longer pending; refresh the list.'):(fa?'دریافت مقاله ممکن نشد؛ اتصال و وضعیت سرور را بررسی کن.':'Could not load the article; check your connection and server.'))}}finally{if(token===sequence.current)setLoading(false)}},[id,queue,ownPending,fa]);
 useEffect(()=>{let live=true;const counter=sequence;void Promise.resolve().then(()=>{if(live)void load()});return()=>{live=false;++counter.current}},[load]);
 async function decide(){if(!action||!data||data.canReview!==true||lock.current||uncertain)return;const expected=action==='approve'?'تایید نهایی':'رد درخواست';if(phrase!==expected||(action==='reject'&&!reason.trim()))return;
  lock.current=true;setBusy(true);setError('');try{const result=await adminPost<{data:{status:string;cleanupComplete?:boolean}}>(`articles/review/${encodeURIComponent(id)}/${action}`,{revisionId:data.revisionId,reason:action==='reject'?reason.trim():'',confirmation:expected});if(action==='reject'&&result.data.cleanupComplete!==true){setUncertain(true);setError(fa?'نسخه ارسالی حذف شد، اما پاک‌سازی بعضی فایل‌ها کامل نشد؛ journal حذف را بررسی کن.':'The submitted revision was deleted, but some files could not be cleaned up; check the deletion journal.');return}showToast(action==='approve'?{fa:'مقاله تأیید و منتشر شد.',en:'Article approved and published.'}:{fa:'نسخه ارسالی رد و حذف شد.',en:'The submission was rejected and deleted.'},'success');guardedPush(router,back);router.refresh()}
  catch{setUncertain(true);setError(fa?'عملیات انجام نشد یا نتیجه نامشخص است؛ صف را دوباره بارگذاری کن.':'The operation failed or its result is uncertain; reload the queue.')}
  finally{lock.current=false;setBusy(false)}
 }
 if(queue&&reviewEdit)return <section className="administration-card podcast-management"><ArticleDraftLoader id={id} owner={false} review onBack={()=>setReviewEdit(false)} onComplete={()=>{showToast({fa:'مقاله اصلاح و منتشر شد.',en:'Article edited and published.'},'success');guardedPush(router,back);router.refresh()}}/></section>;
 const media=`/api/v1/${published?'articles':'admin/articles'}/media`;
 return <section className="administration-card admin-card-rings admin-detail-profile podcast-management podcast-detail article-detail" dir={fa?'rtl':'ltr'}>
  <div className="podcast-detail__top"><span className="podcast-detail__eyebrow">{fa?'جزئیات مقاله':'Article details'}</span><Link className="admin-detail-back" href={back}>{(queue||source==='related-queue')?(fa?'بازگشت به لیست انتظار':'Back to review queue'):(source==='mine'||ownPending||source==='related-mine'||source==='related-pending')?(fa?'بازگشت به مقاله‌های من':'Back to my articles'):(fa?'بازگشت به مقاله‌ها':'Back to articles')}</Link></div>
  {loading?<p role="status">{fa?'در حال دریافت…':'Loading…'}</p>:error&&!data?<AdminContentEmpty icon="article" title={fa?'دریافت مقاله ممکن نشد':'Article unavailable'} description={error} retryLabel={fa?'تلاش دوباره':'Retry'} onRetry={()=>void load()}/>:data&&<>
   <div className="article-detail__hero">{data.coverId&&
    // eslint-disable-next-line @next/next/no-img-element
    <img className="article-detail__cover" src={`${media}/${encodeURIComponent(data.coverId)}`} alt={fa?`کاور ${data.title}`:`Cover for ${data.title}`}/>}
    <div className="podcast-detail__intro"><h1 dir="auto">{data.title}</h1><span className="podcast-status">{published?(fa?'منتشرشده':'Published'):(fa?'در انتظار بررسی':'Awaiting review')}</span></div>
    <div className="admin-detail-meta article-detail__meta"><div className="admin-detail-field"><span>{fa?'نویسنده':'Author'}</span><strong>{data.authorName}</strong></div><div className="admin-detail-field"><span>{fa?'زمان انتشار':'Published'}</span><strong>{data.publishedAt&&!Number.isNaN(Date.parse(data.publishedAt))?new Intl.DateTimeFormat(fa?'fa-IR':'en-US',{dateStyle:'medium',timeStyle:'short'}).format(new Date(data.publishedAt)):'—'}</strong></div></div>
   </div>
   <div className="podcast-detail__content"><section className="podcast-detail__section"><h2>{fa?'اسلاگ':'Slug'}</h2><p><bdi>{data.slug}</bdi></p></section>
    <section className="podcast-detail__section"><h2>{fa?'توضیحات':'Description'}</h2><p className="podcast-detail__description" dir="auto">{data.description}</p></section>
    <section className="podcast-detail__section"><h2>{fa?'تگ‌ها':'Tags'}</h2><div className="podcast-tag-list">{data.tags.length?data.tags.map(tag=><span className="podcast-tag" key={tag}><bdi>{tag}</bdi></span>):'—'}</div></section>
    <section className="podcast-detail__section podcast-detail__related"><h2>{fa?'مقاله‌های مرتبط':'Related articles'}</h2>{data.related.length?<div className="users-list">{data.related.map(item=><AccountRow key={item.id} name={item.title??(fa?'دیگر منتشر نیست':'No longer published')} subtitle={<small>{item.authorName??''}</small>} icon="article" label={item.title?(fa?`جزئیات ${item.title}`:`Details for ${item.title}`):(fa?'مقاله دیگر منتشر نیست':'Article no longer published')} href={item.title?`/admin/articles/detail/${encodeURIComponent(item.id)}?from=${relatedSource}`:undefined} visual={item.title&&item.coverId?<RelatedCover key={item.coverId} id={item.coverId}/>:undefined}/>)}</div>:<p>{fa?'مقاله مرتبطی انتخاب نشده است.':'No related articles selected.'}</p>}</section>
    <section className="podcast-detail__section"><h2>{fa?'متن مقاله':'Article content'}</h2><Body content={data.content} published={published}/></section>
    {queue&&data.canReview===false&&<p className="podcast-notice">{fa?'این درخواست مربوط به خودت است و نمی‌توانی آن را بررسی کنی.':'This is your own submission and you cannot review it.'}</p>}
    {queue&&data.canReview===true&&!action&&!uncertain&&<div className="admin-review-actions podcast-review-actions"><button type="button" className="users-action users-action--edit" onClick={()=>setAction('approve')}>{fa?'تأیید و انتشار':'Approve and publish'}</button><button type="button" className="users-action users-action--edit" onClick={()=>setReviewEdit(true)}>{fa?'ویرایش و انتشار':'Edit and publish'}</button><button type="button" className="users-action users-action--delete" onClick={()=>setAction('reject')}>{fa?'رد و حذف':'Reject and delete'}</button></div>}
    {queue&&data.canReview===true&&action&&!uncertain&&<ArticleReviewConfirm action={action} fa={fa} busy={busy} reason={reason} phrase={phrase} onReason={setReason} onPhrase={setPhrase} onCancel={()=>{setAction(null);setPhrase('');setReason('')}} onConfirm={()=>void decide()}/> }
    {error&&<p role="alert" className="podcast-input-error">{error}</p>}
   </div>
  </>}
 </section>;
}
