'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useAuthUI} from '@/features/auth/auth-ui-context';
import {AuthApiError} from '@/features/auth/auth-api';
import {useLocale} from '@/hooks/use-locale';
import {AccountRow} from '@/features/administration/AccountRow';
import '@/features/administration/administration.css';
import {notificationGet,notificationWrite} from './notification-api';
import {notifyUnreadChanged} from './NotificationUnreadBadge';
import {NotificationDeleteDialog} from './NotificationDeleteDialog';
import {showToast} from '@/components/ui/toast/toast';
import {CursorPagination} from '@/components/ui/pagination/CursorPagination';
import {DashboardIcon} from '@/features/dashboard/dashboard-icons';
import {NotificationComposer} from './NotificationComposer';
import './notifications.css';

type Notice={id:string;title:string|null;senderName:string;isRead:boolean};
type Page={items:Notice[];nextCursor:string|null;canSend:boolean;canDelete:boolean};
async function getNotifications(cursor?:string):Promise<Page>{
 const params=new URLSearchParams();if(cursor)params.set('after',cursor);
 return notificationGet<Page>(cursor?`?${params}`:'');
}
export function NotificationsPage(){
 const {profile}=useAuthUI();
 const allowed=profile.roles.some(role=>role==='owner'||role==='admin'||role==='teacher');
 return <NotificationsInbox key={`${profile.userId ?? 'anonymous'}:${allowed}`} allowed={allowed} />;
}
function NotificationsInbox({allowed}:{allowed:boolean}){
 const {language}=useLocale(),fa=language==='fa';
 const [tab,setTab]=useState<'list'|'create'>('list'),[sending,setSending]=useState(false);
 const [pages,setPages]=useState<Page[]>([]),[index,setIndex]=useState(0),[state,setState]=useState<'loading'|'ready'|'error'>('loading'),[busy,setBusy]=useState(false),[errorStatus,setErrorStatus]=useState<number|null>(null);
 const [deleting,setDeleting]=useState<Notice|null>(null),[deleteBusy,setDeleteBusy]=useState(false),[deleteError,setDeleteError]=useState('');
 const sequence=useRef(0),deleteLock=useRef(false),mounted=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
 const load=useCallback(async()=>{const token=++sequence.current;setState('loading');setBusy(false);try{const page=await getNotifications();if(token===sequence.current){setPages([page]);setIndex(0);setState('ready')}}catch(error){if(token===sequence.current){setPages([]);setErrorStatus(error instanceof AuthApiError?error.status:null);setState('error')}}},[]);
 useEffect(()=>{if(!allowed)return;let active=true;const ref=sequence;void Promise.resolve().then(()=>{if(active)void load()});return()=>{active=false;ref.current++}},[allowed,load]);
 // Keep the first page current while preserving the user's place on older pages.
 useEffect(()=>{
  if(!allowed||tab!=='list'||state!=='ready'||index!==0||busy||deleting||deleteBusy)return;
  let active=true;const refresh=()=>{if(document.hidden)return;const token=sequence.current;void getNotifications().then(page=>{if(active&&token===sequence.current)setPages([page])}).catch(()=>{})};
  window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);const timer=window.setInterval(refresh,30000);
  return()=>{active=false;window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);window.clearInterval(timer)};
 },[allowed,tab,state,index,busy,deleting,deleteBusy]);
 async function next(){const cursor=pages[index]?.nextCursor;if(!cursor||busy)return;if(pages[index+1]){setIndex(index+1);return}const token=sequence.current;setBusy(true);try{const page=await getNotifications(cursor);if(token===sequence.current){setPages(old=>[...old,page]);setIndex(old=>old+1)}}catch(error){if(token===sequence.current){setErrorStatus(error instanceof AuthApiError?error.status:null);setState('error')}}finally{if(token===sequence.current)setBusy(false)}}
 async function remove(){if(!deleting||deleteLock.current)return;deleteLock.current=true;setDeleteBusy(true);setDeleteError('');try{await notificationWrite('DELETE',`/${encodeURIComponent(deleting.id)}`,{confirmation:'حذف'});if(!mounted.current)return;setDeleting(null);notifyUnreadChanged();showToast({fa:'اعلان برای همه حذف شد.',en:'Notification deleted for everyone.'},'success');await load()}catch(error){if(!mounted.current)return;setDeleting(null);setDeleteError(error instanceof AuthApiError&&error.status===403?(fa?'مجوز حذف تأیید نشد.':'Deletion permission was denied.'):(fa?'حذف انجام نشد یا نتیجه نامشخص است؛ پیش از تلاش دوباره فهرست اعلان‌ها را بررسی کن.':'Deletion failed or the result is uncertain. Check the notification list before retrying.'))}finally{deleteLock.current=false;if(mounted.current)setDeleteBusy(false)}}
 const page=pages[index];
 return <section className="notifications-page" aria-labelledby="notifications-title">
  <header className="notifications-header"><span className="notifications-header__icon" aria-hidden="true"><DashboardIcon name="bell" /></span><div><h1 id="notifications-title">{fa?'اعلان‌ها':'Notifications'}</h1><p>{fa?'پیام‌های مربوط به فعالیت‌ها و محتوای خود را اینجا ببین.':'Messages about your activity and content appear here.'}</p></div></header>
  {allowed&&state==='ready'&&page?.canSend&&<nav className="notification-tabs" aria-label={fa?'بخش‌های اعلان':'Notification sections'}><button type="button" aria-pressed={tab==='list'} disabled={sending} className={tab==='list'?'is-active':''} onClick={()=>setTab('list')}>{fa?'همهٔ اعلان‌ها':'All notifications'}</button><button type="button" aria-pressed={tab==='create'} disabled={sending} className={tab==='create'?'is-active':''} onClick={()=>setTab('create')}>{fa?'ساخت اعلان':'Create notification'}</button></nav>}
  {allowed&&state==='ready'&&page?.canSend&&tab==='create'?<NotificationComposer onBusyChange={setSending} onSent={()=>{setTab('list');notifyUnreadChanged();void load()}} />:!allowed?<div className="notifications-state" role="alert">{fa?'دسترسی به این بخش برای حساب شما فعال نیست.':'This section is not available for your account.'}</div>:state==='loading'?<p className="notifications-state" role="status">{fa?'در حال دریافت اعلان‌ها…':'Loading notifications…'}</p>:state==='error'?<div className="notifications-state" role="alert"><p>{errorStatus===403?(fa?'دسترسی شما به اعلان‌ها تأیید نشد.':'Access to notifications was denied.'):(fa?'دریافت اعلان‌ها ممکن نشد.':'Could not load notifications.')}</p><button type="button" onClick={()=>void load()}>{fa?'تلاش دوباره':'Try again'}</button></div>:page?.items.length?<><div className="users-list notifications-list">{page.items.map(notice=><AccountRow key={notice.id} name={notice.title|| (fa?'اعلان':'Notification')} subtitle={<small>{fa?'فرستنده: ':'From: '}<bdi>{notice.senderName}</bdi>{!notice.isRead&&<span className="notification-unread-label">{fa?'خوانده‌نشده':'Unread'}</span>}</small>} icon="bell" label={fa?`جزئیات ${notice.title||'اعلان'}${notice.isRead?'':'، خوانده‌نشده'}`:`Details of ${notice.title||'notification'}${notice.isRead?'':', unread'}`} href={`/admin/notifications/${encodeURIComponent(notice.id)}`} actions={page.canDelete?<button type="button" className="users-action notification-delete-button" disabled={deleteBusy} onClick={()=>{setDeleteError('');setDeleting(notice)}} aria-label={fa?`حذف دائمی ${notice.title||'اعلان'}`:`Permanently delete ${notice.title||'notification'}`}>{fa?'حذف دائمی':'Delete permanently'}</button>:undefined} />)}</div><CursorPagination index={index} hasNext={!!page.nextCursor} busy={busy} onPrevious={()=>setIndex(i=>i-1)} onNext={()=>void next()} label={fa?'صفحه‌بندی اعلان‌ها':'Notifications pagination'} className="notifications-pagination" /></>:<div className="notifications-empty"><span aria-hidden="true"><DashboardIcon name="bell" /></span><h2>{fa?'هنوز اعلانی نداری':'No notifications yet'}</h2><p>{fa?'وقتی پیامی برایت ارسال شود، اینجا نمایش داده می‌شود.':'Messages sent to you will appear here.'}</p></div>}
  {deleteError&&<p className="notification-compose__error" role="alert">{deleteError}</p>}
  {deleting&&<NotificationDeleteDialog busy={deleteBusy} onCancel={()=>setDeleting(null)} onConfirm={()=>void remove()} />}
 </section>;
}
