'use client';
import {useEffect,useId,useRef,useState} from 'react';
import {useBackdropDismiss} from '@/hooks/use-backdrop-dismiss';
import {AuthApiError} from '@/features/auth/auth-api';
import {showToast} from '@/components/ui/toast/toast';
import {adminPut} from './admin-api';
import type {ModeratedComment} from './CommentModerationDialog';

type Decision='approve'|'reject';
/** One explicit decision, protected by a modal; requests are never replayed. */
export function CommentReviewDialog({item,fa,decision,onCancel,onCompleted}:{item:ModeratedComment;fa:boolean;decision:Decision;onCancel:()=>void;onCompleted:(decision:Decision,succeeded:boolean)=>void}) {
 const dialog=useRef<HTMLDialogElement>(null),cancel=useRef<HTMLButtonElement>(null),acting=useRef(false),titleId=useId(),messageId=useId();
 const [busy,setBusy]=useState(false),dismiss=useBackdropDismiss<HTMLDialogElement>(onCancel,busy);
 useEffect(()=>{const el=dialog.current;if(!el)return;el.showModal();cancel.current?.focus();return()=>{if(el.open)el.close()}},[]);
 const confirm=async()=>{if(acting.current)return;acting.current=true;setBusy(true);try{
  await adminPut(`comments/${encodeURIComponent(item.podcastId)}/${encodeURIComponent(item.id)}`,{action:decision});
  showToast(decision==='approve'?{fa:'دیدگاه تأیید و منتشر شد.',en:'Comment approved and published.'}:{fa:'دیدگاه رد و برای همیشه حذف شد.',en:'Comment rejected and permanently deleted.'},'success');onCompleted(decision,true);
 }catch(error){const message=error instanceof AuthApiError&&error.status===409?{fa:'وضعیت دیدگاه یا دیدگاه والد تغییر کرده یا والد هنوز منتشر نشده است؛ اطلاعات تازه‌سازی می‌شود.',en:'The comment or its parent changed, or the parent is not published; refreshing.'}:error instanceof AuthApiError&&error.status===403?{fa:'عملیات مجاز نبود؛ دسترسی و نشست را بررسی کن.',en:'Action not permitted; check access and session.'}:{fa:'عملیات انجام نشد یا نتیجه مشخص نیست؛ وضعیت دیدگاه را بررسی کن.',en:'The operation failed or its result is unknown; check the comment status.'};showToast(message,'error');onCompleted(decision,false)}finally{acting.current=false;setBusy(false)}};
 return <dialog ref={dialog} {...dismiss} className="users-confirm administration-confirm" aria-labelledby={titleId} aria-describedby={messageId} onCancel={event=>{event.preventDefault();if(!busy)onCancel()}}>
  <h3 id={titleId}>{decision==='approve'?(fa?'تأیید و انتشار دیدگاه':'Approve and publish comment'):(fa?'رد دیدگاه':'Reject comment')}</h3>
  <p id={messageId}>{decision==='approve'?(fa?'این دیدگاه پس از تأیید عمومی می‌شود و در فهرست همه دیدگاه‌ها قرار می‌گیرد.':'The comment will be published and appear in the comments list.'):(fa?'دیدگاه و همه پاسخ‌های زیر آن، حتی پاسخ‌های دیگران، برای همیشه حذف می‌شوند. این کار برگشت‌پذیر نیست.':'This comment and all its replies, including those by others, will be permanently deleted. This cannot be undone.')}</p>
  <div><button type="button" ref={cancel} disabled={busy} onClick={onCancel}>{fa?'انصراف':'Cancel'}</button><button type="button" className={decision==='reject'?'users-confirm-delete':undefined} disabled={busy} onClick={()=>void confirm()}>{decision==='approve'?(fa?'تأیید و انتشار':'Approve and publish'):(fa?'رد و حذف دائمی':'Reject and permanently delete')}</button></div>
 </dialog>;
}
