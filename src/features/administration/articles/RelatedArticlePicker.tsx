'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useLocale} from '@/hooks/use-locale';
import {useBackdropDismiss} from '@/hooks/use-backdrop-dismiss';
import {CursorPagination} from '@/components/ui/pagination/CursorPagination';
import {adminGet} from '../admin-api';

export type RelatedArticle={id:string;title:string;authorName:string};
type Page={items:RelatedArticle[];nextCursor:string|null};
export function RelatedArticlePicker({selected,onCancel,onSave,excludeId}:{selected:RelatedArticle[];onCancel:()=>void;onSave:(items:RelatedArticle[])=>void;excludeId?:string}) {
  const {language}=useLocale(),fa=language==='fa';
  const [chosen,setChosen]=useState(selected),[search,setSearch]=useState('');
  const [pages,setPages]=useState<Page[]>([]),[index,setIndex]=useState(0);
  const [loading,setLoading]=useState(true),[error,setError]=useState(false),[retry,setRetry]=useState(0);
  const dialog=useRef<HTMLDialogElement>(null),request=useRef(0);
  const dismiss=useBackdropDismiss<HTMLDialogElement>(onCancel);
  const query=search.trim();
  const endpoint=useCallback((cursor?:string)=>{const params=new URLSearchParams();if(query)params.set('q',query);if(excludeId)params.set('exclude',excludeId);if(cursor)params.set('after',cursor);const suffix=params.toString();return `articles/related${suffix?`?${suffix}`:''}`},[query,excludeId]);
  useEffect(()=>{const element=dialog.current;if(!element)return;element.showModal();return()=>{if(element.open)element.close()}},[]);
  useEffect(()=>{const requestRef=request;const token=++requestRef.current;const load=()=>{void adminGet<Page>(endpoint()).then(page=>{if(requestRef.current!==token)return;setPages([page]);setIndex(0);setError(false);setLoading(false)}).catch(()=>{if(requestRef.current!==token)return;setError(true);setLoading(false)})};const timer=query?window.setTimeout(load,500):undefined;if(timer===undefined)load();return()=>{if(timer!==undefined)window.clearTimeout(timer);if(requestRef.current===token)++requestRef.current}},[endpoint,query,retry,search]);
  async function next(){const cursor=pages[index]?.nextCursor;if(!cursor||loading)return;if(pages[index+1]){setIndex(index+1);return}const token=request.current;setLoading(true);setError(false);try{const page=await adminGet<Page>(endpoint(cursor));if(request.current!==token)return;setPages(old=>[...old,page]);setIndex(i=>i+1)}catch{if(request.current===token)setError(true)}finally{if(request.current===token)setLoading(false)}}
  function updateSearch(value:string){++request.current;setSearch(value);setPages([]);setIndex(0);setError(false);setLoading(true)}
  function toggle(item:RelatedArticle){setChosen(old=>old.some(entry=>entry.id===item.id)?old.filter(entry=>entry.id!==item.id):old.length<4?[...old,item]:old)}
  const items=(pages[index]?.items??[]).filter(item=>item.id!==excludeId);
  return <dialog ref={dialog} {...dismiss} className="podcast-picker" aria-labelledby="article-related-picker-title" onCancel={event=>{event.preventDefault();onCancel()}}>
    <div className="podcast-picker__head"><div><h2 id="article-related-picker-title">{fa?'انتخاب مقاله‌های مرتبط':'Choose related articles'}</h2><p>{fa?'فقط مقاله‌های منتشرشده قابل انتخاب‌اند.':'Only published articles can be selected.'}</p></div><button type="button" onClick={onCancel} aria-label={fa?'بستن':'Close'}>×</button></div>
    <div className="podcast-picker__count">{fa?'انتخاب‌شده':'Selected'}: {new Intl.NumberFormat(fa?'fa-IR':'en-US').format(chosen.length)} / {fa?'۴':'4'}</div>
    <div className="admin-content-search podcast-picker__search"><input type="search" maxLength={100} value={search} onChange={event=>updateSearch(event.target.value)} aria-label={fa?'جست‌وجوی مقاله‌های مرتبط':'Search related articles'} placeholder={fa?'جست‌وجو در عنوان یا توضیحات':'Search title or description'} /></div>
    <div className={`podcast-picker__list${!loading&&!error&&items.length===0?' podcast-picker__list--empty':''}`} tabIndex={0} aria-label={fa?'فهرست مقاله‌های منتشرشده':'Published articles'}>
      {!loading&&!error&&items.map(item=>{const checked=chosen.some(entry=>entry.id===item.id);return <button type="button" className="podcast-picker__item" dir={fa?'rtl':'ltr'} aria-pressed={checked} key={item.id} disabled={!checked&&chosen.length>=4} onClick={()=>toggle(item)}><span><strong dir="auto">{item.title}</strong><small dir="auto">{item.authorName}</small></span></button>})}
      {loading&&<p className="podcast-picker__state" role="status">{fa?'در حال دریافت…':'Loading…'}</p>}
      {!loading&&error&&<p className="podcast-picker__state" role="alert">{fa?'دریافت فهرست ممکن نشد.':'Could not load articles.'} <button type="button" onClick={()=>{setLoading(true);setError(false);setRetry(n=>n+1)}}>{fa?'تلاش دوباره':'Retry'}</button></p>}
      {!loading&&!error&&items.length===0&&<p className="podcast-picker__state">{query?(fa?'مقاله‌ای پیدا نشد.':'No articles found.'):(fa?'هنوز مقاله منتشرشده‌ای وجود ندارد.':'No articles have been published yet.')}</p>}
    </div>
    {!loading&&!error&&pages[index]&&<CursorPagination index={index} hasNext={!!pages[index].nextCursor} busy={loading} onPrevious={()=>setIndex(i=>i-1)} onNext={()=>void next()} label={fa?'صفحه‌بندی مقاله‌های مرتبط':'Related article pagination'} className="users-pagination podcast-picker__pagination" />}
    <div className="podcast-picker__footer"><button type="button" onClick={onCancel}>{fa?'انصراف':'Cancel'}</button><button type="button" onClick={()=>onSave(chosen)}>{fa?'ثبت انتخاب':'Save selection'}</button></div>
  </dialog>;
}
