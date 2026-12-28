'use client';
import {useRef,useState} from 'react';
import {AuthApiError} from '@/features/auth/auth-api';
import {showToast} from '@/components/ui/toast/toast';
import {adminPut} from './admin-api';
import {ConfirmUserAction} from './ConfirmUserAction';

export type ModeratedComment={id:string;podcastId:string;authorName:string;body:string};
type Action='edit'|'delete';
/** Shared moderation dialog for list and detail; privileged requests are never retried. */
export function CommentModerationDialog({item,fa,mode,onClose,onCompleted}:{item:ModeratedComment;fa:boolean;mode:'edit'|'delete';onClose:()=>void;onCompleted:(action:Action,succeeded:boolean)=>void}) {
 const [body,setBody]=useState(item.body),[busy,setBusy]=useState(false),acting=useRef(false);
 const unchanged=!body.trim()||body.length>1000||body.trim()===item.body.trim();
 const act=async(action:Action)=>{if(acting.current||(action==='edit'&&unchanged))return;acting.current=true;setBusy(true);try{
  await adminPut(`comments/${encodeURIComponent(item.podcastId)}/${encodeURIComponent(item.id)}`,action==='edit'?{action,body}:{action});
  showToast({fa:'تغییرات انجام شد.',en:'Changes saved.'},'success');onCompleted(action,true);
 }catch(error){const message=error instanceof AuthApiError&&error.status===403?{fa:'عملیات مجاز نبود؛ دسترسی و نشست را بررسی کن.',en:'Action not permitted; check your access and session.'}:error instanceof AuthApiError&&error.status===404?{fa:'دیدگاه پیدا نشد؛ فهرست تازه‌سازی می‌شود.',en:'Comment not found; refreshing the list.'}:{fa:'عملیات انجام نشد یا نتیجه مشخص نیست؛ فهرست را بررسی کن.',en:'The operation failed or its result is unknown; check the list.'};showToast(message,'error');onCompleted(action,false)}finally{acting.current=false;setBusy(false)}};
 if(mode==='delete')return <ConfirmUserAction name={item.authorName} busy={busy} destructive title={fa?'حذف دائمی دیدگاه':'Permanently delete comment'} confirmLabel={fa?'تأیید حذف دائمی':'Confirm permanent deletion'} message={fa?'این دیدگاه و همه پاسخ‌های زیر آن، حتی پاسخ‌های دیگران، برای همیشه حذف می‌شوند.':'This comment and all replies under it, including replies by others, will be permanently deleted.'} onCancel={()=>{if(!busy)onClose()}} onConfirm={()=>void act('delete')}/>;
 return <div className="comments-admin__overlay" onClick={()=>{if(!busy)onClose()}}><section role="dialog" aria-modal="true" aria-label={fa?'ویرایش دیدگاه':'Edit comment'} onClick={e=>e.stopPropagation()}><textarea aria-label={fa?'متن دیدگاه':'Comment text'} aria-describedby="comment-edit-counter" dir="auto" value={body} maxLength={1000} onChange={e=>setBody(e.target.value)}/><small id="comment-edit-counter" className="comments-admin__counter" dir="ltr">{new Intl.NumberFormat(fa?'fa-IR':'en-US').format(body.length)} / {new Intl.NumberFormat(fa?'fa-IR':'en-US').format(1000)}</small><div className="comments-admin__actions"><button type="button" className="users-action users-action--edit" disabled={busy||unchanged} onClick={()=>void act('edit')}>{fa?'ذخیره':'Save'}</button><button type="button" className="users-action" disabled={busy} onClick={onClose}>{fa?'لغو':'Cancel'}</button></div></section></div>;
}
