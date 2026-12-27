'use client';
import {useEffect,useId,useRef,useState} from 'react';
import {useAuthUI} from '@/features/auth/auth-ui-context';
import {showToast} from '@/components/ui/toast/toast';
import './comments-section.css';
import {CommentList} from './CommentList';
import {CommentConfirm} from './CommentConfirm';

type Props={fa:boolean;firstMessage:string;podcastId?:string};

/** Shared comment composer for supported content domains. */
export function CommentsSection({fa,firstMessage,podcastId}:Props) {
 const id=useId(),titleId=`${id}-title`,statusId=`${id}-status`,formId=`${id}-form`,hintId=`${id}-hint`,inputId=`${id}-input`;
 const [open,setOpen]=useState(false),[body,setBody]=useState(''),[parentId,setParentId]=useState<string|null>(null),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false),[revision,setRevision]=useState(0);const createRef=useRef<HTMLButtonElement>(null),sending=useRef(false);
 const {isSignedIn,sessionStatus,profile}=useAuthUI();
 const [pinAccess,setPinAccess]=useState<string|null>(null),[pinBusy,setPinBusy]=useState(false);const pinLock=useRef(false);
 const accessKey=podcastId&&profile?.userId?`${podcastId}:${profile.userId}`:null,canPin=!!accessKey&&isSignedIn&&sessionStatus==='ready'&&pinAccess===accessKey;
 useEffect(()=>{const abort=new AbortController();if(!podcastId||!accessKey||!isSignedIn||sessionStatus!=='ready')return()=>abort.abort();void fetch(`/api/v1/comments/${encodeURIComponent(podcastId)}/pin-access`,{credentials:'same-origin',cache:'no-store',signal:abort.signal}).then(async response=>response.ok?(await response.json())?.data?.canPin===true:false).then(allowed=>{if(!abort.signal.aborted)setPinAccess(allowed?accessKey:null)}).catch(()=>{});return()=>abort.abort()},[podcastId,isSignedIn,sessionStatus,accessKey]);
 const pin=async(id:string,pinned:boolean)=>{if(!podcastId||!canPin||pinLock.current)return;pinLock.current=true;setPinBusy(true);try{const csrf=await fetch('/api/v1/comments/csrf',{credentials:'same-origin',cache:'no-store'});if(!csrf.ok)throw Error();const token=(await csrf.json())?.data?.csrfToken;if(typeof token!=='string'||! /^[A-Za-z0-9_-]{43}$/.test(token))throw Error();const response=await fetch(`/api/v1/comments/${encodeURIComponent(podcastId)}/${encodeURIComponent(id)}/pin`,{method:'PUT',credentials:'same-origin',headers:{'Content-Type':'application/json','X-CSRF-Token':token},body:JSON.stringify({pinned})});if(!response.ok)throw Error();showToast(pinned?{fa:'دیدگاه پین شد.',en:'Comment pinned.'}:{fa:'پین دیدگاه برداشته شد.',en:'Comment unpinned.'},'success');setRevision(n=>n+1)}catch{showToast({fa:'نتیجه مشخص نیست؛ پیش از تلاش دوباره وضعیت پین را بررسی کن.',en:'The result is unknown; check the pin before trying again.'},'error');setRevision(n=>n+1)}finally{pinLock.current=false;setPinBusy(false)}};
 const formOpen=open&&isSignedIn&&sessionStatus==='ready';
 const begin=()=>{
  if(busy)return;
  if(sessionStatus==='loading'){showToast({fa:'در حال بررسی وضعیت حساب هستیم.',en:'Checking your account status.'},'info');return}
  if(sessionStatus==='error'){showToast({fa:'بررسی وضعیت حساب ممکن نشد؛ دوباره تلاش کن.',en:'Could not check your account. Please try again.'},'error');return}
  if(!isSignedIn){showToast({fa:'برای ثبت دیدگاه ابتدا وارد حساب شو یا ثبت‌نام کن.',en:'Sign in or register before writing a comment.'},'info');return}
  setOpen(true);
 };
 const cancel=()=>{setConfirm(false);setBody('');setParentId(null);setOpen(false);createRef.current?.focus()};
 const reply=(id:string)=>{if(busy)return;if(sessionStatus!=='ready'||!isSignedIn){begin();return}setParentId(id);setOpen(true);document.getElementById(inputId)?.focus()};
 const submit=async()=>{if(!podcastId||busy||sending.current||!body.trim()||!isSignedIn||sessionStatus!=='ready')return;sending.current=true;setBusy(true);try{const csrf=await fetch('/api/v1/comments/csrf',{credentials:'same-origin',cache:'no-store'});if(!csrf.ok)throw Error('csrf');const token=(await csrf.json())?.data?.csrfToken;if(typeof token!=='string'||! /^[A-Za-z0-9_-]{43}$/.test(token))throw Error('csrf');const response=await fetch(`/api/v1/comments/${encodeURIComponent(podcastId)}`,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-CSRF-Token':token},body:JSON.stringify({body,parentId})});if(!response.ok){if(response.status===429)showToast({fa:'تعداد درخواست‌ها زیاد است؛ بعداً دوباره تلاش کن.',en:'Too many requests; try again later.'},'error');else if(response.status===503)showToast({fa:'نتیجه ارسال مشخص نشد؛ پیش از ارسال دوباره وضعیت دیدگاه را بررسی کن.',en:'The result is unknown; check before submitting again.'},'error');else showToast({fa:'ارسال دیدگاه ممکن نشد.',en:'Could not send comment.'},'error');return}const data=(await response.json()).data;showToast(data.status==='approved'?{fa:'دیدگاه منتشر شد.',en:'Comment published.'}:{fa:'دیدگاه برای بررسی ارسال شد.',en:'Comment submitted for review.'},'success');cancel();setRevision(n=>n+1)}catch{showToast({fa:'نتیجه ارسال ممکن است نامشخص باشد؛ پیش از تلاش دوباره بررسی کن.',en:'The result may be unknown; check before trying again.'},'error')}finally{sending.current=false;setBusy(false);setConfirm(false)}};
 return <section className="comments-section" dir={fa?'rtl':'ltr'} aria-labelledby={titleId}>
  <div className="comments-section__header">
   <div className="comments-section__heading"><span className="comments-section__heading-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 5.5h14v10H9l-4 3v-13Z"/><path d="M8.5 9h7M8.5 12h4"/></svg></span><div><h2 id={titleId}>{fa?'دیدگاه‌ها':'Comments'}</h2><p>{fa?'گفتگو و تبادل نظر':'Share your thoughts'}</p></div></div>
   <button ref={createRef} className="comments-section__create ui-button-sheen" type="button" aria-expanded={formOpen} aria-controls={formOpen?formId:undefined} onClick={begin}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 19 3.4-.7L19 7.7 16.3 5 5.7 15.6 5 19ZM14.8 6.5l2.7 2.7"/></svg>{fa?'ثبت دیدگاه':'Write a comment'}</button>
  </div>
  {formOpen&&<form id={formId} className="comments-section__form" onSubmit={event=>{event.preventDefault();if(podcastId&&!busy&&body.trim())setConfirm(true)}}>
   <p id={hintId} className="comments-section__notice">{fa?'دیدگاه کاربران پس از بررسی نمایش داده می‌شود؛ دیدگاه ضبط‌کننده مستقیماً منتشر می‌شود.':'Comments are reviewed; the recorder’s comments publish immediately.'}{parentId&&(fa?' در پاسخ به یک دیدگاه.':' In reply to a comment.')}</p>
   <label className="comments-section__label" htmlFor={inputId}>{fa?'متن دیدگاه':'Your comment'}</label>
   <textarea id={inputId} name="comment" maxLength={1000} rows={6} disabled={busy} dir={fa?'rtl':'ltr'} value={body} onChange={event=>setBody(event.target.value)} aria-describedby={podcastId?hintId:`${hintId} ${statusId}`} placeholder={fa?'دیدگاهت رو اینجا بنویس…':'Write your comment here…'} />
   <small className="comments-section__counter">{new Intl.NumberFormat(fa?'fa-IR':'en-US').format(body.length)} / {new Intl.NumberFormat(fa?'fa-IR':'en-US').format(1000)}</small>
   <div className="comments-section__actions"><button type="submit" className="comments-section__submit" disabled={!podcastId||busy||!body.trim()} aria-describedby={podcastId?hintId:statusId}>{fa?'ارسال':'Send'}</button><button type="button" className="comments-section__cancel" disabled={busy} onClick={cancel}>{fa?'لغو':'Cancel'}</button></div>
  </form>}
  {confirm&&formOpen&&<CommentConfirm fa={fa} busy={busy} onCancel={()=>{if(!busy)setConfirm(false)}} onConfirm={()=>void submit()}/>}
  {podcastId?<CommentList key={revision} podcastId={podcastId} firstMessage={firstMessage} fa={fa} onReply={reply} revision={revision} onPin={canPin?pin:undefined} pinBusy={pinBusy}/>:<div className="comments-section__empty"><div className="comments-section__empty-icon" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M12 12.5h24v17H22l-7 5v-5h-3v-17Z"/><path d="M18 19h12M18 24h8"/><circle cx="36" cy="35" r="6"/><path d="M36 32v6m-3-3h6"/></svg></div><strong>{firstMessage}</strong><p id={statusId}>{fa?'ثبت و نمایش دیدگاه‌ها هنوز فعال نشده است.':'Comments are not available yet.'}</p></div>}
 </section>;
}
