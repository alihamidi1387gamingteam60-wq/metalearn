'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useAuthUI} from '@/features/auth/auth-ui-context';
import {AuthApiError} from '@/features/auth/auth-api';
import {showToast} from '@/components/ui/toast/toast';
import {useLocale} from '@/hooks/use-locale';
import {formatStoredDateTime} from '@/lib/date/format-stored-date-time';
import {notificationGet,notificationWrite} from './notification-api';
import {NotificationDeleteDialog} from './NotificationDeleteDialog';
import './notifications.css';
type Notice={id:string;title:string|null;message:string;senderName:string;createdAt:string;recipients:{id:string;displayName:string}[]|null;canDelete:boolean};
export function NotificationDetailPage({id}:{id:string}){
 const {profile}=useAuthUI(),allowed=profile.roles.some(role=>role==='owner'||role==='admin'||role==='teacher');
 return <NotificationDetail key={`${profile.userId??'anonymous'}:${id}:${allowed}`} id={id} allowed={allowed} />;
}
function NotificationDetail({id,allowed}:{id:string;allowed:boolean}){
 const {language}=useLocale(),fa=language==='fa',router=useRouter();const [notice,setNotice]=useState<Notice|null>(null),[state,setState]=useState<'loading'|'ready'|'error'>('loading'),[errorStatus,setErrorStatus]=useState<number|null>(null),[confirmation,setConfirmation]=useState(false),[busy,setBusy]=useState(false),[deleteError,setDeleteError]=useState('');const sequence=useRef(0),lock=useRef(false),mounted=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
 const load=useCallback(async()=>{const token=++sequence.current;setState('loading');try{const data=await notificationGet<Notice>(`/${encodeURIComponent(id)}`);if(token===sequence.current){setNotice(data);setState('ready')}}catch(error){if(token===sequence.current){setNotice(null);setErrorStatus(error instanceof AuthApiError?error.status:null);setState('error')}}},[id]);
 useEffect(()=>{if(!allowed)return;let active=true;const ref=sequence;void Promise.resolve().then(()=>{if(active)void load()});return()=>{active=false;ref.current++}},[allowed,load]);
 async function remove(){if(lock.current)return;lock.current=true;setBusy(true);setDeleteError('');try{await notificationWrite('DELETE',`/${encodeURIComponent(id)}`,{confirmation:'حذف'});if(!mounted.current)return;setConfirmation(false);showToast({fa:'اعلان برای همه حذف شد.',en:'Notification deleted for everyone.'},'success');router.push('/admin/notifications');router.refresh()}catch(error){if(!mounted.current)return;setConfirmation(false);setDeleteError(error instanceof AuthApiError&&error.status===403?(fa?'مجوز حذف تأیید نشد.':'Deletion permission was denied.'):(fa?'حذف انجام نشد یا نتیجه نامشخص است؛ پیش از تلاش دوباره فهرست اعلان‌ها را برسی کن.':'Deletion failed or the result is uncertain. Check the notification list before retrying.'))}finally{if(mounted.current)setBusy(false);lock.current=false}}
 return <section className="notifications-page notification-detail admin-card-rings"><div className="notification-detail__top"><span>{fa?'جزئیات اعلان':'Notification details'}</span><Link href="/admin/notifications">{fa?'بازگشت به اعلان‌ها':'Back to notifications'}</Link></div>
 {!allowed?<p role="alert" className="notifications-state">{fa?'دسترسی به این بخش برای حساب شما فعال نیست.':'This section is not available for your account.'}</p>:state==='loading'?<p role="status" className="notifications-state">{fa?'در حال دریافت اعلان…':'Loading notification…'}</p>:state==='error'||!notice?<div role="alert" className="notifications-state"><p>{errorStatus===404?(fa?'این اعلان پیدا نشد یا دیگر در دسترس نیست.':'This notification was not found or is no longer available.'):(fa?'دریافت اعلان ممکن نشد.':'Could not load notification.')}</p><button type="button" onClick={()=>void load()}>{fa?'تلاش دوباره':'Try again'}</button></div>:<><h1 dir="auto">{notice.title|| (fa?'اعلان':'Notification')}</h1><div className="notification-detail__meta"><div><span>{fa?'فرستنده':'Sender'}</span><strong dir="auto">{notice.senderName}</strong></div><div><span>{fa?'زمان ارسال':'Sent'}</span><strong><time dateTime={notice.createdAt}>{formatStoredDateTime(notice.createdAt,language)}</time></strong></div></div>{Array.isArray(notice.recipients)&&<section className="notification-detail__recipients" aria-labelledby="notification-recipients-title"><h2 id="notification-recipients-title">{fa?'گیرنده':'Recipient'}</h2>{notice.recipients.length?<ul>{notice.recipients.map(recipient=><li key={recipient.id}><strong dir="auto">{recipient.displayName}</strong></li>)}</ul>:<p>{fa?'گیرنده‌ای برای این اعلان ثبت نشده است.':'No recipients are currently recorded for this notification.'}</p>}</section>}<section className="notification-detail__body"><h2>{fa?'متن اعلان':'Message'}</h2><p dir="auto">{notice.message}</p></section>{notice.canDelete&&<div className="notification-detail__actions"><button type="button" className="notification-delete-button" disabled={busy} onClick={()=>setConfirmation(true)}>{fa?'حذف دائمی اعلان':'Delete notification'}</button></div>}{deleteError&&<p className="notification-compose__error" role="alert">{deleteError}</p>}</>}
 {confirmation&&<NotificationDeleteDialog busy={busy} onCancel={()=>setConfirmation(false)} onConfirm={()=>void remove()} />}</section>;
}
