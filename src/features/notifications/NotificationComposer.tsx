'use client';
import {useRef,useState,type FormEvent} from 'react';
import {useLocale} from '@/hooks/use-locale';
import {AuthApiError} from '@/features/auth/auth-api';
import {notificationWrite} from './notification-api';
import {NotificationSendDialog} from './NotificationSendDialog';
import {showToast} from '@/components/ui/toast/toast';

export function NotificationComposer({onSent,onBusyChange}:{onSent:()=>void;onBusyChange?:(busy:boolean)=>void}){
 const {language}=useLocale(),fa=language==='fa';
 const [title,setTitle]=useState(''),[message,setMessage]=useState(''),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');const lock=useRef(false);
 const valid=title.trim().length>0&&message.trim().length>0;
 function prepare(event:FormEvent){event.preventDefault();if(valid&&!busy){setError('');setConfirm(true)}}
 async function send(){
  if(lock.current||!valid)return;lock.current=true;setBusy(true);onBusyChange?.(true);setError('');
  try {
   await notificationWrite('POST','',{title:title.trim(),message:message.trim()});
   setConfirm(false);setTitle('');setMessage('');showToast({fa:'اعلان ارسال شد.',en:'Notification sent.'},'success');onSent();
  }catch (cause) {setConfirm(false);setError(cause instanceof AuthApiError&&cause.status===403?(fa?'مجوز ارسال تأیید نشد؛ دسترسی خود را بررسی کن.':'Sending permission was denied. Check your access.'):(fa?'ارسال انجام نشد یا نتیجه نامشخص است؛ پیش از تلاش دوباره فهرست اعلان‌ها را بررسی کن.':'Sending failed or the result is uncertain. Check the notification list before retrying.'))}
  finally{lock.current=false;setBusy(false);onBusyChange?.(false)}
 }
 return <form className="notification-compose" onSubmit={prepare}>
  <div className="notification-compose__intro"><h2>{fa?'ساخت اعلان':'Create notification'}</h2><p>{fa?'این اعلان برای همهٔ ادمین‌ها، مدرس‌ها و Owner نمایش داده می‌شود؛ افراد واجد شرایط آینده هم آن را خواهند دید.':'This is visible to all admins, teachers and the Owner, including people who become eligible later.'}</p></div>
  <label>{fa?'عنوان اعلان':'Title'}<input type="text" maxLength={120} value={title} onChange={event=>setTitle(event.target.value)} disabled={busy||confirm} autoComplete="off" required /></label>
  <label>{fa?'متن اعلان':'Message'}<textarea maxLength={3000} value={message} onChange={event=>setMessage(event.target.value)} disabled={busy||confirm} rows={7} required /></label>
  {error&&<p className="notification-compose__error" role="alert">{error}</p>}
  <div className="notification-compose__footer"><button type="submit" className="notification-compose__submit" disabled={!valid||busy||confirm}>{fa?'ارسال اعلان':'Send notification'}</button></div>
  {confirm&&<NotificationSendDialog busy={busy} onCancel={()=>setConfirm(false)} onConfirm={()=>void send()} />}

 </form>;
}
