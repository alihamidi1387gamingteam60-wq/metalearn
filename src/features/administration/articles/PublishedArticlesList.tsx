'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useLocale} from '@/hooks/use-locale';
import Link from 'next/link';
import {CursorPagination} from '@/components/ui/pagination/CursorPagination';
import {AuthApiError} from '@/features/auth/auth-api';
import {adminGet,adminDeleteResult} from '../admin-api';
import {showToast} from '@/components/ui/toast/toast';
import {ArticleDeleteDialog} from './ArticleDeleteDialog';
import {AdminContentSearch} from '../AdminContentSearch';
import {AdminContentEmpty} from '../AdminContentEmpty';
import {AccountRow} from '../AccountRow';

type Item={id:string;title:string;authorName:string;isOwn:boolean;isEdit?:boolean;revisionId?:string;workingRevisionId?:string|null;workingStatus?:string|null;editLocked?:boolean;pendingSource?:'queue'|'my-queue'|null};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type Page={items:Item[];nextCursor:string|null;totalPublished?:number;totalQueue?:number};
export function PublishedArticlesList({section,canDelete=false,canEdit=false,onDeleted}:{section:'all'|'mine'|'queue'|'my-queue';canDelete?:boolean;canEdit?:boolean;onDeleted?:()=>void}) {
 const {language}=useLocale(),fa=language==='fa';
 const [deleteItem,setDeleteItem]=useState<Item|null>(null),[deleteBusy,setDeleteBusy]=useState(false),[deleteError,setDeleteError]=useState(''),[uncertainId,setUncertainId]=useState<string|null>(null);const deleteLock=useRef(false);
 const [search,setSearch]=useState(''),[pages,setPages]=useState<Page[]>([]),[index,setIndex]=useState(0);
 const [state,setState]=useState<'loading'|'ready'|'error'>('loading'),[status,setStatus]=useState<number|null>(null),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0);
 const sequence=useRef(0),query=section==='all'?search.trim():'';
 const endpoint=useCallback((cursor?:string)=>{const p=new URLSearchParams();if(query)p.set('q',query);if(cursor)p.set('after',cursor);const suffix=p.toString();return `${section==='queue'?'articles/queue':section==='my-queue'?'articles/my-queue':`articles/list/${section}`}${suffix?`?${suffix}`:''}`},[query,section]);
 useEffect(()=>{
  const requestRef=sequence;const token=++requestRef.current;
  const load=()=>{void adminGet<Page>(endpoint()).then(data=>{if(token!==requestRef.current)return;setPages([data]);setIndex(0);setState('ready');setStatus(null)}).catch((error:unknown)=>{if(token!==requestRef.current)return;setState('error');setStatus(error instanceof AuthApiError?error.status:null)})};
  const timer=search?window.setTimeout(load,500):undefined;if(timer===undefined)load();
  return()=>{if(timer!==undefined)window.clearTimeout(timer);if(requestRef.current===token)++requestRef.current};
 },[endpoint,retry,search]);
 function changeSearch(value:string){++sequence.current;setSearch(value);setState('loading');setBusy(false);setPages([]);setIndex(0)}
 async function next(){const cursor=pages[index]?.nextCursor;if(!cursor||busy)return;if(pages[index+1]){setIndex(index+1);return}const token=sequence.current;setBusy(true);try{const page=await adminGet<Page>(endpoint(cursor));if(token!==sequence.current)return;setPages(old=>[...old,page]);setIndex(old=>old+1)}catch(error){if(token===sequence.current){setState('error');setStatus(error instanceof AuthApiError?error.status:null)}}finally{if(token===sequence.current)setBusy(false)}}
 async function removeArticle(){
  const item=deleteItem;if(!item||!item.revisionId||!uuid.test(item.revisionId)||deleteLock.current)return;
  deleteLock.current=true;setDeleteBusy(true);setDeleteError('');
  try{
   const response=await adminDeleteResult<{cleanupComplete:boolean}>(`articles/published/${encodeURIComponent(item.id)}`,{revisionId:item.revisionId,workingRevisionId:item.workingRevisionId??null,title:item.title});
   if(!response?.data||typeof response.data.cleanupComplete!=='boolean')throw new Error('Invalid deletion response');
   setDeleteItem(null);setRetry(n=>n+1);onDeleted?.();
   if(response.data.cleanupComplete)showToast({fa:'مقاله و تصاویر آن حذف شدند.',en:'The article and its images were deleted.'},'success');
   else showToast({fa:'مقاله حذف شد، اما حذف کامل تصاویر تأیید نشد؛ لطفاً به مدیر فنی اطلاع بده.',en:'The article was deleted, but complete image cleanup could not be confirmed; please contact an administrator.'},'error')
  }catch(cause){
   setDeleteItem(null);
   if(cause instanceof AuthApiError&&[400,403,404,409].includes(cause.status)){setDeleteError(cause.status===409?(fa?'مقاله یا نسخه در انتظار تغییر کرده است؛ فهرست را دوباره بارگذاری کن.':'The article or working revision changed; reload the list.'):(fa?'حذف تأیید نشد؛ مجوز و وضعیت مقاله را بررسی کن.':'Deletion was rejected; check permissions and article status.'));setRetry(n=>n+1)}
   else {setUncertainId(item.id);setDeleteError(fa?'نتیجه حذف نامشخص است؛ پیش از تلاش دوباره وضعیت مقاله و پاک‌سازی سرور را بررسی کن.':'Deletion outcome is uncertain; check the article and server cleanup before retrying.')}
  }finally{deleteLock.current=false;setDeleteBusy(false)}
 }
 const message=status===401?(fa?'نشست شما منقضی شده است؛ دوباره وارد شوید.':'Your session has expired; please sign in again.'):status===403?(fa?'مجوز مشاهده این فهرست تأیید نشد.':'You do not have access to this list.'):(fa?'دریافت فهرست مقاله‌ها ممکن نشد؛ اتصال و سرور را بررسی کن.':'Could not load articles; check your connection and server.');
 return <>
  {section==='all'&&<AdminContentSearch id="article-search" label={fa?'جست‌وجوی مقاله‌ها':'Search articles'} placeholder={fa?'جست‌وجو در عنوان یا توضیحات':'Search title or description'} value={search} onChange={changeSearch} />}
  {deleteError&&<p className="podcast-input-error" role="alert">{deleteError}</p>}
  {state==='loading'?<div className="admin-content-empty" role="status">{fa?'در حال دریافت مقاله‌ها…':'Loading articles…'}</div>:state==='error'?<AdminContentEmpty icon="article" title={fa?'دریافت مقاله‌ها ممکن نشد':'Articles unavailable'} description={message} retryLabel={fa?'تلاش دوباره':'Try again'} onRetry={()=>{setState('loading');setRetry(n=>n+1)}}/>:pages[index]?.items.length?<><div className="users-list">{pages[index].items.map(item=><AccountRow key={item.id} name={item.title} subtitle={<small>{fa?'نویسنده: ':'Author: '}<bdi>{item.authorName}</bdi> · {section==='queue'||section==='my-queue'?(fa?'در انتظار بررسی':'Awaiting review'):(fa?'منتشرشده':'Published')}{(section==='queue'||section==='my-queue')&&item.isEdit&&<> · {fa?'درخواست ویرایش':'Edit request'}</>}{section==='queue'&&item.isOwn&&<> · {fa?'درخواست خودت؛ فقط مشاهده':'Your submission; view only'}</>}</small>} icon="article" label={fa?`مقاله ${item.title}`:`Article ${item.title}`} href={`/admin/articles/detail/${encodeURIComponent(item.id)}?from=${section}`} actions={(section==='all'||section==='mine')&&(item.isOwn===true||canDelete||canEdit)?<>{(item.isOwn===true||canDelete)&&<button type="button" className="users-action users-action--delete" disabled={deleteBusy||uncertainId===item.id||!item.revisionId||!uuid.test(item.revisionId)} onClick={()=>{setDeleteError('');setDeleteItem(item)}}>{fa?'حذف دائمی':'Delete permanently'}</button>}{(item.isOwn===true||canEdit)&&(item.editLocked===true?(item.pendingSource?<Link className="users-action users-action--edit" href={`/admin/articles/detail/${encodeURIComponent(item.id)}?from=${item.pendingSource}`} title={fa?'نسخه‌ای در انتظار بررسی است؛ مشاهده درخواست':'A revision is pending; view submission'}>{fa?'مشاهده درخواست':'View submission'}</Link>:<button type="button" className="users-action users-action--edit" onClick={()=>showToast(fa?'نسخه‌ای از این مقاله در حال ویرایش یا بررسی است؛ تا پایان آن نمی‌توان ویرایش جدیدی شروع کرد.':'A revision is being edited or reviewed; a new edit cannot be started until it is resolved.','info')}>{fa?'وضعیت ویرایش':'Edit status'}</button>):<Link className="users-action users-action--edit" href={`/admin/articles/edit/${encodeURIComponent(item.id)}?from=${section}`}>{fa?'ویرایش':'Edit'}</Link>)}</>:undefined} />)}</div></>:<AdminContentEmpty icon="article" title={query?(fa?'مقاله‌ای پیدا نشد':'No articles found'):(fa?'هنوز مقاله‌ای اینجا نیست':'No articles here yet')} description={query?(fa?'عبارت جست‌وجو را تغییر بده.':'Try another search term.'):(fa?'وقتی مقاله‌ای در این بخش باشد، اینجا نمایش داده می‌شود.':'Articles will appear here when available.')} />}
  {deleteItem&&<ArticleDeleteDialog title={deleteItem.title} busy={deleteBusy} onCancel={()=>setDeleteItem(null)} onConfirm={()=>void removeArticle()}/>}
  {state==='ready'&&pages[index]&&<CursorPagination index={index} hasNext={!!pages[index].nextCursor} busy={busy} onPrevious={()=>setIndex(i=>i-1)} onNext={()=>void next()} label={fa?'صفحه‌بندی مقاله‌ها':'Article pagination'} className="users-pagination" />}
 </>;
}
