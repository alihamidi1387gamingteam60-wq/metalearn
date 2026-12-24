'use client';
import {useEffect,useRef,useState} from 'react';
import {useBackdropDismiss} from '@/hooks/use-backdrop-dismiss';
import {useLocale} from '@/hooks/use-locale';
export function NotificationDeleteDialog({busy,onCancel,onConfirm}:{busy:boolean;onCancel:()=>void;onConfirm:()=>void}){
 const {language}=useLocale(),fa=language==='fa',[value,setValue]=useState('');const dialog=useRef<HTMLDialogElement>(null),input=useRef<HTMLInputElement>(null),backdrop=useBackdropDismiss<HTMLDialogElement>(onCancel,busy);
 useEffect(()=>{const el=dialog.current;if(!el)return;el.showModal();input.current?.focus();return()=>{if(el.open)el.close()}},[]);
 return <dialog ref={dialog} {...backdrop} className="notification-delete-dialog" aria-labelledby="notification-delete-title" onCancel={event=>{event.preventDefault();if(!busy)onCancel()}}><h2 id="notification-delete-title">{fa?'حذف دائمی اعلان':'Delete notification permanently'}</h2><p>{fa?'این اعلان برای همهٔ گیرندگان حذف می‌شود و قابل بازگشت نیست. برای تأیید، واژهٔ «حذف» را بنویس.':'This notification will be removed for all recipients and cannot be restored. Type حذف to confirm.'}</p><input ref={input} value={value} onChange={event=>setValue(event.target.value)} disabled={busy} aria-label={fa?'تأیید حذف':'Confirm deletion'} autoComplete="off" /><div><button type="button" onClick={onCancel} disabled={busy}>{fa?'انصراف':'Cancel'}</button><button type="button" className="notification-delete-button" disabled={busy||value!=='حذف'} onClick={onConfirm}>{busy?(fa?'در حال حذف…':'Deleting…'):(fa?'حذف دائمی':'Delete permanently')}</button></div></dialog>;
}
