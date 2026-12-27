'use client';
import {useId,useRef,useState} from 'react';
import {useAuthUI} from '@/features/auth/auth-ui-context';
import {showToast} from '@/components/ui/toast/toast';
import './comments-section.css';

type Props={fa:boolean;firstMessage:string};

/** Presentation only until comment APIs and authorization are ready. */
export function CommentsSection({fa,firstMessage}:Props) {
 const id=useId(),titleId=`${id}-title`,statusId=`${id}-status`,formId=`${id}-form`,hintId=`${id}-hint`,inputId=`${id}-input`;
 const [open,setOpen]=useState(false),[body,setBody]=useState('');const createRef=useRef<HTMLButtonElement>(null);
 const {isSignedIn,sessionStatus}=useAuthUI();
 const formOpen=open&&isSignedIn&&sessionStatus==='ready';
 const begin=()=>{
  if(sessionStatus==='loading'){showToast({fa:'در حال بررسی وضعیت حساب هستیم.',en:'Checking your account status.'},'info');return}
  if(sessionStatus==='error'){showToast({fa:'بررسی وضعیت حساب ممکن نشد؛ دوباره تلاش کن.',en:'Could not check your account. Please try again.'},'error');return}
  if(!isSignedIn){showToast({fa:'برای ثبت دیدگاه ابتدا وارد حساب شو یا ثبت‌نام کن.',en:'Sign in or register before writing a comment.'},'info');return}
  setOpen(true);
 };
 const cancel=()=>{setBody('');setOpen(false);createRef.current?.focus()};
 return <section className="comments-section" dir={fa?'rtl':'ltr'} aria-labelledby={titleId}>
  <div className="comments-section__header">
   <div className="comments-section__heading"><span className="comments-section__heading-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 5.5h14v10H9l-4 3v-13Z"/><path d="M8.5 9h7M8.5 12h4"/></svg></span><div><h2 id={titleId}>{fa?'دیدگاه‌ها':'Comments'}</h2><p>{fa?'گفتگو و تبادل نظر':'Share your thoughts'}</p></div></div>
   <button ref={createRef} className="comments-section__create ui-button-sheen" type="button" aria-expanded={formOpen} aria-controls={formOpen?formId:undefined} onClick={begin}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 19 3.4-.7L19 7.7 16.3 5 5.7 15.6 5 19ZM14.8 6.5l2.7 2.7"/></svg>{fa?'ثبت دیدگاه':'Write a comment'}</button>
  </div>
  {formOpen&&<form id={formId} className="comments-section__form" onSubmit={event=>event.preventDefault()}>
   <p id={hintId} className="comments-section__notice">{fa?'نظر شما بعد از تأیید به صورت عمومی نمایش داده می‌شود.':'Your comment will be displayed publicly after approval.'}</p>
   <label className="comments-section__label" htmlFor={inputId}>{fa?'متن دیدگاه':'Your comment'}</label>
   <textarea id={inputId} name="comment" maxLength={1000} rows={6} dir={fa?'rtl':'ltr'} value={body} onChange={event=>setBody(event.target.value)} aria-describedby={`${hintId} ${statusId}`} placeholder={fa?'دیدگاهت رو اینجا بنویس…':'Write your comment here…'} />
   <small className="comments-section__counter">{new Intl.NumberFormat(fa?'fa-IR':'en-US').format(body.length)} / {new Intl.NumberFormat(fa?'fa-IR':'en-US').format(1000)}</small>
   <div className="comments-section__actions"><button type="submit" className="comments-section__submit" disabled aria-describedby={statusId}>{fa?'ارسال':'Send'}</button><button type="button" className="comments-section__cancel" onClick={cancel}>{fa?'لغو':'Cancel'}</button></div>
  </form>}
  <div className="comments-section__empty"><div className="comments-section__empty-icon" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M12 12.5h24v17H22l-7 5v-5h-3v-17Z"/><path d="M18 19h12M18 24h8"/><circle cx="36" cy="35" r="6"/><path d="M36 32v6m-3-3h6"/></svg></div><strong>{firstMessage}</strong><p id={statusId}>{fa?'ثبت و نمایش دیدگاه‌ها هنوز فعال نشده است.':'Comments are not available yet.'}</p></div>
 </section>;
}
