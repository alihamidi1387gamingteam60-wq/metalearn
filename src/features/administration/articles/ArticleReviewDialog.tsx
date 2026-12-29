'use client';
import {useEffect,useRef,useState} from 'react';
import dynamic from 'next/dynamic';
import type {JSONContent} from '@tiptap/core';
import {useBackdropDismiss} from '@/hooks/use-backdrop-dismiss';
import {adminGet,adminPost} from '../admin-api';
import './article-review.css';
const Body=dynamic(()=>import('./ArticleReviewBody'),{ssr:false});
type Detail={id:string;revisionId:string;title:string;description:string;slug:string;authorName:string;coverId:string;tags:string[];related:{id:string;title:string|null;authorName:string|null}[];content:JSONContent};
export function ArticleReviewDialog({id,fa,onClose,onComplete}:{id:string;fa:boolean;onClose:()=>void;onComplete:()=>void}) {
 const ref=useRef<HTMLDialogElement>(null),lock=useRef(false),[data,setData]=useState<Detail|null>(null),[error,setError]=useState(''),[action,setAction]=useState<'approve'|'reject'|null>(null),[reason,setReason]=useState(''),[phrase,setPhrase]=useState(''),[busy,setBusy]=useState(false),[uncertain,setUncertain]=useState(false);
 const dismiss=()=>{if(!lock.current)onClose()},backdrop=useBackdropDismiss<HTMLDialogElement>(dismiss);
 useEffect(()=>{const element=ref.current;if(!element)return;element.showModal();return()=>{if(element.open)element.close()}},[]);
 useEffect(()=>{let live=true;void adminGet<Detail>(`articles/review/${encodeURIComponent(id)}`).then(value=>{if(live)setData(value)}).catch(()=>{if(live)setError(fa?'دریافت مقاله ممکن نشد؛ مجوز یا وضعیت درخواست را بررسی کن.':'Could not load the article; check access and its status.')});return()=>{live=false}},[id,fa]);
 async function decide(){if(!action||!data||lock.current||uncertain)return;const expected=action==='approve'?'تایید نهایی':'رد درخواست';if(phrase!==expected||(action==='reject'&&!reason.trim()))return;
  lock.current=true;setBusy(true);setError('');try{await adminPost(`articles/review/${encodeURIComponent(id)}/${action}`,{revisionId:data.revisionId,reason:action==='reject'?reason.trim():'',confirmation:expected});onComplete()}
  catch{setUncertain(true);setError(fa?'عملیات انجام نشد یا نتیجه نامشخص است؛ صف را دوباره بارگذاری کن.':'The operation failed or its result is uncertain; reload the queue.')}
  finally{lock.current=false;setBusy(false)}
 }
 return <dialog ref={ref} {...backdrop} className="article-review" aria-labelledby="article-review-title" onCancel={event=>{event.preventDefault();dismiss()}}>
  <header className="article-review__header"><h2 id="article-review-title">{fa?'بررسی مقاله':'Review article'}</h2><button type="button" disabled={busy} onClick={dismiss} aria-label={fa?'بستن':'Close'}>×</button></header>
  {error&&<p role="alert" className="podcast-input-error">{error}</p>}
  {!data&&!error&&<p role="status">{fa?'در حال دریافت…':'Loading…'}</p>}
  {data&&<><div className="article-review__meta"><h3>{data.title}</h3><p>{fa?'نویسنده: ':'Author: '}{data.authorName}</p><p>{data.description}</p><p>{fa?'اسلاگ: ':'Slug: '}<bdi>{data.slug}</bdi></p><p>{fa?'تگ‌ها: ':'Tags: '}<bdi>{data.tags.join(' · ')||'—'}</bdi></p><p>{fa?'مقاله‌های مرتبط:':'Related articles:'}</p>{data.related.length?<ul>{data.related.map(item=><li key={item.id}><bdi>{item.title??(fa?'دیگر منتشر نیست':'No longer published')}</bdi>{item.authorName&&<> · <bdi>{item.authorName}</bdi></>}</li>)}</ul>:<p>—</p>}</div>
   {/* The cover is a server-authorized working-revision image. */}
   {/* eslint-disable-next-line @next/next/no-img-element */}
   <img className="article-review__cover" src={`/api/v1/admin/articles/media/${encodeURIComponent(data.coverId)}`} alt=""/><Body content={data.content}/>
   {!action&&!uncertain&&<div className="admin-review-actions"><button type="button" onClick={()=>setAction('reject')}>{fa?'رد درخواست':'Reject'}</button><button type="button" onClick={()=>setAction('approve')}>{fa?'تأیید و انتشار':'Approve and publish'}</button></div>}
   {action&&!uncertain&&<section className="article-review__confirm"><h3>{action==='approve'?(fa?'تأیید انتشار':'Confirm publication'):(fa?'رد درخواست':'Reject submission')}</h3>
    {action==='reject'&&<label>{fa?'دلیل رد':'Reason'}<textarea value={reason} maxLength={2000} onChange={event=>setReason(event.target.value)}/></label>}
    <label>{fa?'برای ادامه بنویس:':'Type to continue:'} <strong>{action==='approve'?'تایید نهایی':'رد درخواست'}</strong><input value={phrase} onChange={event=>setPhrase(event.target.value)}/></label>
    <div className="admin-review-actions"><button type="button" disabled={busy} onClick={()=>{setAction(null);setPhrase('')}}>{fa?'انصراف':'Cancel'}</button><button type="button" disabled={busy||phrase!==(action==='approve'?'تایید نهایی':'رد درخواست')||(action==='reject'&&!reason.trim())} onClick={()=>void decide()}>{fa?'ثبت':'Confirm'}</button></div>
   </section>}
  </>}
 </dialog>;
}
