'use client';
import {useEffect,useId,useRef} from 'react';
import {useBackdropDismiss} from '@/hooks/use-backdrop-dismiss';

export function CommentConfirm({fa,busy,onCancel,onConfirm}:{fa:boolean;busy:boolean;onCancel:()=>void;onConfirm:()=>void}) {
 const dialog=useRef<HTMLDialogElement>(null),no=useRef<HTMLButtonElement>(null),id=useId();
 const backdrop=useBackdropDismiss<HTMLDialogElement>(()=>{if(!busy)onCancel()});
 useEffect(()=>{const element=dialog.current;if(!element)return;element.showModal();no.current?.focus();return()=>{if(element.open)element.close()}},[]);
 return <dialog {...backdrop} ref={dialog} className="comment-confirm" dir={fa?'rtl':'ltr'} aria-labelledby={id} onCancel={event=>{event.preventDefault();if(!busy)onCancel()}}>
  <h3 id={id}>{fa?'از ارسال دیدگاه مطمئنی؟':'Are you sure you want to send your comment?'}</h3>
  <div className="comment-confirm__actions"><button type="button" ref={no} disabled={busy} onClick={onCancel}>{fa?'خیر':'No'}</button><button type="button" disabled={busy} onClick={onConfirm}>{fa?'بله':'Yes'}</button></div>
 </dialog>;
}
