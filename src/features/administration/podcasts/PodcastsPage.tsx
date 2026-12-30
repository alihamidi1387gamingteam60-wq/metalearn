'use client';
import {AdminContentEmpty} from '../AdminContentEmpty';
import {AdminQueueBadge} from '../AdminQueueBadge';
import Link from 'next/link';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useLocale} from '@/hooks/use-locale';
import {CursorPagination} from '@/components/ui/pagination/CursorPagination';
import {adminGet} from '../admin-api';
import {AuthApiError} from '@/features/auth/auth-api';
import {AccountRow} from '../AccountRow';
import {AdminContentHeader} from '../AdminContentHeader';
import {AdminContentTabs} from '../AdminContentTabs';
import {AdminContentSearch} from '../AdminContentSearch';
import {adminDeleteResult} from '../admin-api';
import {showToast} from '@/components/ui/toast/toast';
import {PodcastDeleteDialog} from './PodcastDeleteDialog';
import {PodcastUploadForm} from './PodcastUploadForm';
import './podcasts.css';

type Section='mine'|'upload'|'queue'|'all';
type Item={id:string;title:string;authorName:string;status:'draft'|'pending'|'changes_requested'|'published';feedback:string|null;isOwn:boolean;isEdit?:boolean};
type Page={items:Item[];nextCursor:string|null;totalPublished:number};
const tabs:{id:Section;fa:string;en:string;href:string}[]=[
  {id:'all',fa:'همه پادکست‌ها',en:'All podcasts',href:'/admin/podcasts'},
  {id:'mine',fa:'پادکست‌های من',en:'My podcasts',href:'/admin/podcasts/mine'},
  {id:'upload',fa:'آپلود پادکست',en:'Upload',href:'/admin/podcasts/upload'},
  {id:'queue',fa:'لیست انتظار',en:'Review queue',href:'/admin/podcasts/queue'}
];
export function PodcastsPage({section,staffPermissions}:{section:Section;staffPermissions?:string[]}) {
  const {language}=useLocale(),fa=language==='fa';
  const has=(p:string)=>staffPermissions===undefined||staffPermissions.includes(p);
  const canReview=has('podcasts:approve');
  const [queueCount,setQueueCount]=useState<number|null>(null),[countVersion,setCountVersion]=useState(0);
  useEffect(()=>{
    if(!canReview)return
    let active=true,sequence=0;
    const refresh=()=>{const current=++sequence;void adminGet<{count:number}>('podcasts/queue/count').then(result=>{if(active&&current===sequence)setQueueCount(Number.isSafeInteger(result.count)&&result.count>=0?result.count:null)}).catch(()=>{if(active&&current===sequence)setQueueCount(null)})};
    refresh();const timer=window.setInterval(refresh,30000);window.addEventListener('focus',refresh);
    return()=>{active=false;window.clearInterval(timer);window.removeEventListener('focus',refresh)};
  },[canReview,countVersion]);
  const visible=tabs.filter(t=>t.id==='mine'||(t.id==='all'?(has('podcasts:update')||has('podcasts:edit-others')||has('podcasts:delete')):has(t.id==='queue'?'podcasts:approve':'podcasts:update')));
  const [publicCount,setPublicCount]=useState<number|null>(null);
  useEffect(()=>{const controller=new AbortController();void fetch('/api/v1/podcasts/stats',{signal:controller.signal,credentials:'omit',cache:'no-store'}).then(async response=>{if(!response.ok)throw Error('Stats unavailable');const data=await response.json();const total=data?.data?.total;if(!Number.isSafeInteger(total)||total<0)throw Error('Invalid stats');if(!controller.signal.aborted)setPublicCount(total)}).catch(()=>{if(!controller.signal.aborted)setPublicCount(null)});return()=>controller.abort()},[countVersion]);
  const [pages,setPages]=useState<Page[]>([]);
  const [index,setIndex]=useState(0);
  const [state,setState]=useState<'loading'|'ready'|'error'>('loading');
  const [nextBusy,setNextBusy]=useState(false);
  const [errorStatus,setErrorStatus]=useState<number|null>(null);
  const fail=(error:unknown)=>{setErrorStatus(error instanceof AuthApiError?error.status:null);setState('error')};
  const [search,setSearch]=useState('');
  const [mineView,setMineView]=useState<'published'|'pending'>('published');
  const request=useRef(0),initialMineView=useRef(false);
  const query=section==='all'?search.trim():'';
  const [deleteItem,setDeleteItem]=useState<Item|null>(null),[deleteBusy,setDeleteBusy]=useState(false),[deleteError,setDeleteError]=useState('');
  const showList=section!=='upload';
  const view=section==='mine'&&mineView==='pending'?'working':section==='upload'?'mine':section;
  const endpoint=useCallback((q:string,cursor?:string)=>{const params=new URLSearchParams();if(q)params.set('q',q);if(cursor)params.set('after',cursor);const suffix=params.toString();return `podcasts/${view}${suffix?`?${suffix}`:''}`},[view]);
  const load=useCallback(async(q:string,token:number)=>{setState('loading');setNextBusy(false);try {const data=await adminGet<Page>(endpoint(q));if(request.current!==token)return;setPages([data]);setIndex(0);setState('ready')}catch(error){if(request.current===token)fail(error)}},[endpoint,setState,setIndex]);
  useEffect(()=>{const requestRef=request;const token=++requestRef.current;let timer:ReturnType<typeof setTimeout>|undefined;if(!showList)return()=>{++requestRef.current};if(section==='mine'&&!initialMineView.current){initialMineView.current=true;if(new URLSearchParams(window.location.search).get('view')==='pending'){timer=setTimeout(()=>setMineView('pending'),0);return()=>{clearTimeout(timer);++requestRef.current}}}if(search)timer=setTimeout(()=>void load(query,token),500);else void load(query,token);return()=>{if(timer)clearTimeout(timer);++requestRef.current}},[load,query,search,showList,section]);
  function changeMineView(view:'published'|'pending'){if(view===mineView)return;++request.current;setState('loading');setPages([]);setIndex(0);setNextBusy(false);setMineView(view);const url=new URL(window.location.href);if(view==='pending')url.searchParams.set('view','pending');else url.searchParams.delete('view');window.history.replaceState(window.history.state,'',url)}
  function reload(){const token=++request.current;if(showList)void load(query,token);setCountVersion(v=>v+1)}
  async function next() {
    const cursor=pages[index]?.nextCursor;if(!cursor||nextBusy)return;
    if(pages[index+1]){setIndex(index+1);return}
    const token=request.current;setNextBusy(true);try {const page=await adminGet<Page>(endpoint(query,cursor));if(request.current!==token)return;setPages(old=>[...old,page]);setIndex(i=>i+1)}catch(error){if(request.current===token)fail(error)}finally{if(request.current===token)setNextBusy(false)}
  }
  async function removePodcast() {
    if(!deleteItem||deleteBusy)return;setDeleteBusy(true);setDeleteError('');
    try {const result=await adminDeleteResult<{cleanupComplete:boolean}>(`podcasts/detail/${encodeURIComponent(deleteItem.id)}`,{confirmTitle:deleteItem.title});setDeleteItem(null);if(result.data.cleanupComplete)showToast({fa:'پادکست حذف شد.',en:'Podcast deleted.'},'success');else setDeleteError(fa?'اطلاعات پادکست حذف شد، اما پاک‌سازی بعضی فایل‌ها کامل نشد؛ پوشه رسانه را بررسی کن.':'Podcast data was deleted, but some media could not be cleaned up; check storage.');reload()}
    catch {setDeleteItem(null);setDeleteError(fa?'حذف انجام نشد یا نتیجه نامشخص است؛ پیش از تلاش دوباره فهرست و فایل‌ها را بررسی کن.':'Deletion failed or the outcome is unknown; check the list and files before retrying.');reload()}finally{setDeleteBusy(false)}
  }
  const listError=errorStatus===401?(fa?'نشست شما منقضی شده است؛ دوباره وارد حساب شوید.':'Your session has expired; please sign in again.'):errorStatus===403?(fa?'دسترسی دریافت فهرست در سرور تأیید نشد؛ مجوز پادکست و وضعیت نشست را بررسی کنید.':'The server denied access to this list. Check your podcast permission and session.'):errorStatus===404?(fa?'مسیر فهرست پادکست در سرور پیدا نشد؛ وضعیت و نسخهٔ بک‌اند را بررسی کنید.':'Podcast list endpoint not found. Check the backend and its version.'):errorStatus!==null&&errorStatus>=500?(fa?'سرور هنگام دریافت فهرست با خطا مواجه شد.':'The server encountered an error while loading podcasts.'):(fa?'دریافت فهرست ممکن نشد؛ اتصال یا درخواست را بررسی کنید.':'Could not load podcasts. Check the connection or request.');
  const statuses:Record<Item['status'],string>=fa?{draft:'پیش‌نویس',pending:'در انتظار بررسی',changes_requested:'نیازمند اصلاح',published:'منتشرشده'}:{draft:'Draft',pending:'Awaiting review',changes_requested:'Changes requested',published:'Published'};
  return <section className="administration-card podcast-management admin-content-page">
    <AdminContentHeader icon="podcast" fa={fa} title={fa?'مدیریت پادکست‌ها':'Podcast management'} description={fa?'محتوای صوتی و وضعیت انتشار را یک‌جا دنبال کن.':'Follow your audio content and publication status.'} count={publicCount} countLabel={fa?'پادکست عمومی':'Published podcasts'} />
    <AdminContentTabs label={fa?'بخش‌های پادکست':'Podcast sections'} active={section} tabs={visible.map(tab=>({id:tab.id,href:tab.href,label:<>{fa?tab.fa:tab.en}{tab.id==='queue'&&<AdminQueueBadge count={queueCount} fa={fa} subject="podcast"/>}</>}))} />
    <div className="admin-content-section-head"><div><h2>{fa?tabs.find(t=>t.id===section)?.fa:tabs.find(t=>t.id===section)?.en}</h2><p>{section==='queue'?(fa?'درخواست‌های آمادهٔ بررسی نمایش داده می‌شوند؛ آثار ضبط‌شده یا ارسال‌شده توسط خودت در این صف نیستند.':'Submissions eligible for your review appear here; podcasts you authored or submitted are excluded.'):section==='all'?(fa?'فقط نسخه‌های منتشرشده نمایش داده می‌شوند.':'Only published versions are shown.'):section==='upload'?(fa?'پادکست خود را برای انتشار آماده کن.':'Prepare your podcast for publication.'):mineView==='pending'?(fa?'نسخه‌های خودت در انتظار بررسی یا نیازمند اصلاح.':'Your submissions awaiting review or requiring changes.'):(fa?'نسخه‌های منتشرشده متعلق به تو.':'Your published podcasts.')}</p></div></div>
    {section==='upload'&&<PodcastUploadForm owner={staffPermissions===undefined} onSubmitted={reload} />}
    {section==='mine'&&<div className="podcast-mine-filter" role="group" aria-label={fa?'وضعیت پادکست‌های من':'My podcast status'}><button type="button" aria-pressed={mineView==='published'} onClick={()=>changeMineView('published')}>{fa?'منتشرشده':'Published'}</button><button type="button" aria-pressed={mineView==='pending'} onClick={()=>changeMineView('pending')}>{fa?'در انتظار بررسی':'Awaiting review'}</button></div>}
    {section==='all'&&<AdminContentSearch id="podcast-search" label={fa?'جست‌وجوی پادکست‌ها':'Search podcasts'} value={search} onChange={value=>{++request.current;setState('loading');setSearch(value)}} placeholder={fa?'جست‌وجو در عنوان یا توضیحات':'Search title or description'} />}
    {showList && (state==='loading'?<div className="admin-content-empty" role="status">{fa?'در حال دریافت پادکست‌ها…':'Loading podcasts…'}</div>:state==='error'?<AdminContentEmpty icon="podcast" title={fa?'دریافت پادکست‌ها ممکن نشد':'Podcasts unavailable'} description={errorStatus===429?(fa?'تعداد درخواست‌ها زیاد است؛ بعداً دوباره تلاش کن.':'Too many requests; please try again later.'):listError} retryLabel={fa?'تلاش دوباره':'Try again'} onRetry={reload}/>:pages[index]?.items.length?<div className="users-list">{pages[index].items.map(item=>{
      const owner=staffPermissions===undefined;
      const canEdit=section!=='queue'&&item.status==='published'&&(owner||item.isOwn||!!staffPermissions?.includes('podcasts:edit-others'));
      const canDelete=(owner&&section!=='queue'&&view!=='working')||(section!=='queue'&&view!=='working'&&item.status==='published'&&(item.isOwn||!!staffPermissions?.includes('podcasts:delete')));
      return <div key={item.id}>
        <AccountRow name={item.title} subtitle={<small>{fa?'ضبط‌کننده: ':'Recorded by: '}<bdi>{item.authorName}</bdi> · {statuses[item.status]}{(section==='queue'||view==='working')&&item.status==='pending'&&item.isEdit&&<> · <span className="podcast-status">{view==='working'?(fa?'ویرایش در انتظار بررسی':'Edit awaiting review'):(fa?'درخواست ویرایش':'Edit request')}</span></>}</small>} icon="podcast" label={fa?`جزئیات ${item.title}`:`Details for ${item.title}`} href={canEdit&&!owner&&!staffPermissions?.includes('podcasts:update')?`/admin/podcasts/edit/${encodeURIComponent(item.id)}`:owner||item.status==='published'||section==='queue'||(view==='working'&&item.status==='pending')?`/admin/podcasts/detail/${encodeURIComponent(item.id)}${section==='queue'?'?working=1&from=queue':section==='mine'?(view==='working'?'?working=1&from=mine':'?from=mine'):''}`:undefined} actions={canDelete||canEdit?<>{canDelete&&<button type="button" className="users-action users-action--delete" disabled={deleteBusy} onClick={()=>setDeleteItem(item)}>{fa?'حذف دائمی':'Delete permanently'}</button>}{canEdit&&<Link className="users-action users-action--edit" href={`/admin/podcasts/edit/${encodeURIComponent(item.id)}`}>{fa?'ویرایش':'Edit'}</Link>}</>:undefined} />
        {item.feedback&&<div className="podcast-feedback"><strong>{fa?'پیام بررسی':'Review feedback'}</strong><p dir="auto">{item.feedback}</p></div>}
      </div>})}</div>:<AdminContentEmpty icon="podcast" title={query?(fa?'پادکستی پیدا نشد':'No podcasts found'):(fa?'هنوز پادکستی اینجا نیست':'No podcasts here yet')} description={query?(fa?'عبارت جست‌وجو را تغییر بده.':'Try another search term.'):(fa?'وقتی محتوایی در این بخش باشد، اینجا نمایش داده می‌شود.':'Content in this section will appear here.')} />)}
    {deleteError&&<p role="alert" className="administration-message">{deleteError}</p>}
    {deleteItem&&<PodcastDeleteDialog title={deleteItem.title} busy={deleteBusy} onCancel={()=>setDeleteItem(null)} onConfirm={()=>void removePodcast()} />}
    {showList&&state==='ready'&&pages[index]&&<CursorPagination index={index} hasNext={!!pages[index].nextCursor} busy={nextBusy} onPrevious={()=>setIndex(i=>i-1)} onNext={()=>void next()} label={fa?'صفحه‌بندی پادکست‌ها':'Podcast pagination'} className="users-pagination" />}
  </section>;
}
