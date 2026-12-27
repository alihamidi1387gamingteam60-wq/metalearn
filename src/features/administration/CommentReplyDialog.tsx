'use client';
import {useEffect,useId,useRef,useState} from 'react';
import {useBackdropDismiss} from '@/hooks/use-backdrop-dismiss';
import {showToast} from '@/components/ui/toast/toast';
import {adminPut} from './admin-api';
import type {ModeratedComment} from './CommentModerationDialog';

/** Compose and confirm separately; the privileged write is never replayed. */
export function CommentReplyDialog({item,fa,onCancel,onCompleted}:{item:ModeratedComment;fa:boolean;onCancel:()=>void;onCompleted:()=>void}) {
 const dialog=useRef<HTMLDialogElement>(null),input=useRef<HTMLTextAreaElement>(null),acting=useRef(false),title=useId();
 const [body,setBody]=useState(''),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false);
 const dismiss=useBackdropDismiss<HTMLDialogElement>(()=>confirm?setConfirm(false):onCancel(),busy);
 useEffect(()=>{const el=dialog.current;if(!el)return;el.showModal();input.current?.focus();return()=>{if(el.open)el.close()}},[]);
 const send=async()=>{if(acting.current||!body.trim())return;acting.current=true;setBusy(true);try{
  await adminPut(`comments/${encodeURIComponent(item.podcastId)}/${encodeURIComponent(item.id)}`,{action:'reply',body});
  showToast({fa:'دیدگاه تأیید و پاسخ منتشر شد.',en:'Comment approved and reply published.'},'success');
 }catch{showToast({fa:'عملیات انجام نشد یا نتیجه مشخص نیست؛ وضعیت دیدگاه را بررسی کن.',en:'The operation failed or its result is unknown; check the comment status.'},'error')}finally{acting.current=false;setBusy(false);onCompleted()}};
 return <dialog ref={dialog} {...dismiss} className="users-confirm administration-confirm comment-reply-dialog" aria-labelledby={title} onCancel={event=>{event.preventDefault();if(!busy){if(confirm)setConfirm(false);else onCancel()}}}>
  <h3 id={title}>{confirm?(fa?'تأیید ارسال پاسخ':'Confirm reply'):(fa?'پاسخ به دیدگاه':'Reply to comment')}</h3>
  {confirm?<><p>{fa?'با ارسال پاسخ، دیدگاه نیز تأیید و هر دو منتشر می‌شوند.':'Sending your reply also approves the comment and publishes both.'}</p><p className="comments-admin__body" dir="auto">{body.trim()}</p></>:<><p>{fa?'پاسخ شما با نام خودتان منتشر می‌شود.':'Your reply will be published under your own name.'}</p><textarea ref={input} aria-label={fa?'متن پاسخ':'Reply text'} maxLength={1000} value={body} dir="auto" onChange={event=>setBody(event.target.value)}/></>}
  <div><button type="button" disabled={busy} onClick={()=>confirm?setConfirm(false):onCancel()}>{confirm?(fa?'بازگشت':'Back'):(fa?'انصراف':'Cancel')}</button><button type="button" disabled={busy||!body.trim()} onClick={()=>confirm?void send():setConfirm(true)}>{confirm?(fa?'تأیید و ارسال':'Confirm and send'):(fa?'ادامه':'Continue')}</button></div>
 </dialog>;
}
