'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useAuthUI} from '@/features/auth/auth-ui-context';
import {AuthApiError} from '@/features/auth/auth-api';
import {useLocale} from '@/hooks/use-locale';
import {formatStoredDateTime} from '@/lib/date/format-stored-date-time';
import {CursorPagination} from '@/components/ui/pagination/CursorPagination';
import {DashboardIcon} from '@/features/dashboard/dashboard-icons';
import {NotificationComposer} from './NotificationComposer';
import './notifications.css';

type Notice={id:string;title:string|null;message:string;senderName:string;createdAt:string};
type Page={items:Notice[];nextCursor:string|null;canSend:boolean};
async function getNotifications(cursor?:string):Promise<Page>{
 const read=async()=>{const params=new URLSearchParams();if(cursor)params.set('after',cursor);const response=await fetch(`/api/v1/notifications${cursor?`?${params}`:''}`,{credentials:'same-origin',cache:'no-store'});if(!response.ok)throw new AuthApiError(response.status,'request');return (await response.json() as {data:Page}).data};
 return read();
}
export function NotificationsPage(){
 const {profile}=useAuthUI();
 const allowed=profile.roles.some(role=>role==='owner'||role==='admin'||role==='teacher');
 return <NotificationsInbox key={profile.userId ?? 'anonymous'} allowed={allowed} />;
}
function NotificationsInbox({allowed}:{allowed:boolean}){
 const {language}=useLocale(),fa=language==='fa';
 const [tab,setTab]=useState<'list'|'create'>('list'),[sending,setSending]=useState(false);
 const [pages,setPages]=useState<Page[]>([]),[index,setIndex]=useState(0),[state,setState]=useState<'loading'|'ready'|'error'>('loading'),[busy,setBusy]=useState(false),[errorStatus,setErrorStatus]=useState<number|null>(null);
 const sequence=useRef(0);
 const load=useCallback(async()=>{const token=++sequence.current;setState('loading');setBusy(false);try{const page=await getNotifications();if(token===sequence.current){setPages([page]);setIndex(0);setState('ready')}}catch(error){if(token===sequence.current){setPages([]);setErrorStatus(error instanceof AuthApiError?error.status:null);setState('error')}}},[]);
 useEffect(()=>{if(!allowed)return;let active=true;const ref=sequence;void Promise.resolve().then(()=>{if(active)void load()});return()=>{active=false;ref.current++}},[allowed,load]);
 async function next(){const cursor=pages[index]?.nextCursor;if(!cursor||busy)return;if(pages[index+1]){setIndex(index+1);return}const token=sequence.current;setBusy(true);try{const page=await getNotifications(cursor);if(token===sequence.current){setPages(old=>[...old,page]);setIndex(old=>old+1)}}catch(error){if(token===sequence.current){setErrorStatus(error instanceof AuthApiError?error.status:null);setState('error')}}finally{if(token===sequence.current)setBusy(false)}}
 const page=pages[index];
 return <section className="notifications-page" aria-labelledby="notifications-title">
  <header className="notifications-header"><span className="notifications-header__icon" aria-hidden="true"><DashboardIcon name="bell" /></span><div><h1 id="notifications-title">{fa?'اعلان‌ها':'Notifications'}</h1><p>{fa?'پیام‌های مربوط به فعالیت‌ها و محتوای خود را اینجا ببین.':'Messages about your activity and content appear here.'}</p></div></header>
  {allowed&&state==='ready'&&page?.canSend&&<nav className="notification-tabs" aria-label={fa?'بخش‌های اعلان':'Notification sections'}><button type="button" aria-pressed={tab==='list'} disabled={sending} className={tab==='list'?'is-active':''} onClick={()=>setTab('list')}>{fa?'همهٔ اعلان‌ها':'All notifications'}</button><button type="button" aria-pressed={tab==='create'} disabled={sending} className={tab==='create'?'is-active':''} onClick={()=>setTab('create')}>{fa?'ساخت اعلان':'Create notification'}</button></nav>}
  {allowed&&state==='ready'&&page?.canSend&&tab==='create'?<NotificationComposer onBusyChange={setSending} onSent={()=>{setTab('list');void load()}} />:!allowed?<div className="notifications-state" role="alert">{fa?'دسترسی به این بخش برای حساب شما فعال نیست.':'This section is not available for your account.'}</div>:state==='loading'?<p className="notifications-state" role="status">{fa?'در حال دریافت اعلان‌ها…':'Loading notifications…'}</p>:state==='error'?<div className="notifications-state" role="alert"><p>{errorStatus===403?(fa?'دسترسی شما به اعلان‌ها تأیید نشد.':'Access to notifications was denied.'):(fa?'دریافت اعلان‌ها ممکن نشد.':'Could not load notifications.')}</p><button type="button" onClick={()=>void load()}>{fa?'تلاش دوباره':'Try again'}</button></div>:page?.items.length?<><div className="notifications-list">{page.items.map(notice=><article key={notice.id} className="notifications-item"><span className="notifications-item__icon" aria-hidden="true"><DashboardIcon name="bell" /></span><div className="notifications-item__content">{notice.title&&<h2 dir="auto">{notice.title}</h2>}<p dir="auto">{notice.message}</p><div className="notifications-item__meta"><span>{fa?'فرستنده: ':'From: '}<bdi>{notice.senderName}</bdi></span><time dateTime={notice.createdAt}>{formatStoredDateTime(notice.createdAt,language)}</time></div></div></article>)}</div><CursorPagination index={index} hasNext={!!page.nextCursor} busy={busy} onPrevious={()=>setIndex(i=>i-1)} onNext={()=>void next()} label={fa?'صفحه‌بندی اعلان‌ها':'Notifications pagination'} className="notifications-pagination" /></>:<div className="notifications-empty"><span aria-hidden="true"><DashboardIcon name="bell" /></span><h2>{fa?'هنوز اعلانی نداری':'No notifications yet'}</h2><p>{fa?'وقتی پیامی برایت ارسال شود، اینجا نمایش داده می‌شود.':'Messages sent to you will appear here.'}</p></div>}
 </section>;
}
