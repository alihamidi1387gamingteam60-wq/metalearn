'use client';
import {useRef,useState,type FormEvent} from 'react';
import {useLocale} from '@/hooks/use-locale';
import {showToast} from '@/components/ui/toast/toast';

export function NotificationComposer({onSent,onBusyChange}:{onSent:()=>void;onBusyChange?:(busy:boolean)=>void}){
 const {language}=useLocale(),fa=language==='fa';
 const [title,setTitle]=useState(''),[message,setMessage]=useState(''),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');const lock=useRef(false);
 const valid=title.trim().length>0&&message.trim().length>0;
 function prepare(event:FormEvent){event.preventDefault();if(valid&&!busy){setError('');setConfirm(true)}}
 async function send(){
  if(lock.current||!valid)return;lock.current=true;setBusy(true);onBusyChange?.(true);setError('');
  try {
   const csrf=await fetch('/api/v1/notifications/csrf',{credentials:'same-origin',cache:'no-store'});if(!csrf.ok)throw new Error('csrf');
   const token:unknown=(await csrf.json())?.data?.csrfToken;if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))throw new Error('csrf');
   const response=await fetch('/api/v1/notifications',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','X-CSRF-Token':token},body:JSON.stringify({title:title.trim(),message:message.trim()})});
   if(response.status===403){setConfirm(false);setError(fa?'مجوز ارسال تأیید نشد؛ دسترسی خود را برسی کن.':'Sending permission was denied. Check your access.');return}
   if(!response.ok)throw new Error('send');
   setConfirm(false);setTitle('');setMessage('');showToast({fa:'اعلان ارسال شد.',en:'Notification sent.'},'success');onSent();
  }catch {setConfirm(false);setError(fa?'ارسال انجام نشد یا نتیجه نامشخص است؛ پیش از تلاش دوباره فهرست اعلان‌ها را برسی کن.':'Sending failed or the result is uncertain. Check the notification list before retrying.')}
  finally{lock.current=false;setBusy(false);onBusyChange?.(false)}
 }
 return <form className="notification-compose" onSubmit={prepare}>
  <div className="notification-compose__intro"><h2>{fa?'ساخت اعلان':'Create notification'}</h2><p>{fa?'این اعلان برای همهٔ ادمین‌ها، مدرس‌ها و Owner نمایش داده می‌شود؛ افراد واجد شرایط آینده هم آن را خواهند دید.':'This is visible to all admins, teachers and the Owner, including people who become eligible later.'}</p></div>
  <label>{fa?'عنوان اعلان':'Title'}<input type="text" maxLength={120} value={title} onChange={event=>setTitle(event.target.value)} disabled={busy||confirm} autoComplete="off" required /></label>
  <label>{fa?'متن اعلان':'Message'}<textarea maxLength={3000} value={message} onChange={event=>setMessage(event.target.value)} disabled={busy||confirm} rows={7} required /></label>
  {error&&<p className="notification-compose__error" role="alert">{error}</p>}
  {confirm?<div className="notification-compose__confirm" role="group" aria-label={fa?'تأیید ارسال اعلان':'Confirm notification'}><p>{fa?'اعلان برای همهٔ دریافت‌کنندگان واجد شرایط قابل مشاهده خواهد بود. ارسال شود؟':'This notification will be visible to all eligible recipients. Send it?'}</p><div><button type="button" disabled={busy} onClick={()=>setConfirm(false)}>{fa?'انصراف':'Cancel'}</button><button type="button" className="notification-compose__submit" disabled={busy} onClick={()=>void send()}>{busy?(fa?'در حال ارسال…':'Sending…'):(fa?'تأیید و ارسال':'Confirm and send')}</button></div></div>:<div className="notification-compose__footer"><button type="submit" className="notification-compose__submit" disabled={!valid||busy}>{fa?'ارسال اعلان':'Send notification'}</button></div>}
 </form>;
}
