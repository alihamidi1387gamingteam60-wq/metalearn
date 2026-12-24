'use client';
import {useEffect,useRef,useState} from 'react';
import {useBackdropDismiss} from '@/hooks/use-backdrop-dismiss';
import {useLocale} from '@/hooks/use-locale';

export function NotificationSendDialog({busy,onCancel,onConfirm}:{busy:boolean;onCancel:()=>void;onConfirm:()=>void}){
 const {language}=useLocale(),fa=language==='fa',[value,setValue]=useState('');
 const dialog=useRef<HTMLDialogElement>(null),input=useRef<HTMLInputElement>(null),backdrop=useBackdropDismiss<HTMLDialogElement>(onCancel,busy);
 useEffect(()=>{const el=dialog.current;if(!el)return;el.showModal();input.current?.focus();return()=>{if(el.open)el.close()}},[]);
 return <dialog ref={dialog} {...backdrop} className="notification-delete-dialog notification-send-dialog" aria-labelledby="notification-send-title" onCancel={event=>{event.preventDefault();if(!busy)onCancel()}}>
  <h2 id="notification-send-title">{fa?'تأیید ارسال اعلان':'Confirm notification'}</h2>
  <p>{fa?'اعلان برای همهٔ دریافت‌کنندگان واجد شرایط قابل مشاهده خواهد بود. برای تأیید، واژهٔ «تایید» را بنویس.':'This notification will be visible to all eligible recipients. Type تایید to confirm.'}</p>
  <input ref={input} value={value} onChange={event=>setValue(event.target.value)} disabled={busy} aria-label={fa?'تأیید ارسال':'Confirm sending'} autoComplete="off" />
  <div><button type="button" onClick={onCancel} disabled={busy}>{fa?'انصراف':'Cancel'}</button><button type="button" className="notification-send-dialog__submit" disabled={busy||value!=='تایید'} onClick={onConfirm}>{busy?(fa?'در حال ارسال…':'Sending…'):(fa?'تأیید و ارسال':'Confirm and send')}</button></div>
 </dialog>;
}
