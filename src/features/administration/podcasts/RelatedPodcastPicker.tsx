'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useLocale} from '@/hooks/use-locale';
import {useBackdropDismiss} from '@/hooks/use-backdrop-dismiss';
import {adminGet} from '../admin-api';

export type RelatedPodcast={id:string;title:string;authorName:string};
type Page={items:RelatedPodcast[];nextCursor:string|null};
export function RelatedPodcastPicker({selected,onCancel,onSave}:{selected:RelatedPodcast[];onCancel:()=>void;onSave:(items:RelatedPodcast[])=>void}) {
  const {language}=useLocale(),fa=language==='fa';
  const [chosen,setChosen]=useState(selected);
  const [items,setItems]=useState<RelatedPodcast[]>([]);
  const [cursor,setCursor]=useState<string|null>(null);
  const [loading,setLoading]=useState(true),[error,setError]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  const dismiss=useBackdropDismiss<HTMLDialogElement>(onCancel);
  const initial=useCallback(async()=>{setLoading(true);setError(false);try {const page=await adminGet<Page>('podcasts/related');setItems(page.items);setCursor(page.nextCursor)}catch{setError(true)}finally{setLoading(false)}},[]);
  useEffect(()=>{const element=dialog.current;if(!element)return;element.showModal();void initial();return()=>{if(element.open)element.close()}},[initial]);
  async function more(){if(!cursor||loading)return;setLoading(true);setError(false);try{const page=await adminGet<Page>(`podcasts/related?after=${encodeURIComponent(cursor)}`);setItems(old=>[...old,...page.items]);setCursor(page.nextCursor)}catch{setError(true)}finally{setLoading(false)}}
  function toggle(item:RelatedPodcast){setChosen(old=>old.some(entry=>entry.id===item.id)?old.filter(entry=>entry.id!==item.id):old.length<4?[...old,item]:old)}
  return <dialog ref={dialog} {...dismiss} className="podcast-picker" aria-labelledby="related-picker-title" onCancel={event=>{event.preventDefault();onCancel()}}>
    <div className="podcast-picker__head"><div><h2 id="related-picker-title">{fa?'انتخاب پادکست‌های مرتبط':'Choose related podcasts'}</h2><p>{fa?'فقط پادکست‌های منتشرشده قابل انتخاب‌اند.':'Only published podcasts can be selected.'}</p></div><button type="button" onClick={onCancel} aria-label={fa?'بستن':'Close'}>×</button></div>
    <div className="podcast-picker__count">{fa?'انتخاب‌شده':'Selected'}: {new Intl.NumberFormat(fa?'fa-IR':'en-US').format(chosen.length)} / {fa?'۴':'4'}</div>
    <div className={`podcast-picker__list${!loading&&!error&&items.length===0?' podcast-picker__list--empty':''}`} tabIndex={0} aria-label={fa?'فهرست پادکست‌های منتشرشده':'Published podcasts'}>
      {items.map(item=>{const checked=chosen.some(entry=>entry.id===item.id);return <button type="button" className="podcast-picker__item" aria-pressed={checked} key={item.id} disabled={!checked&&chosen.length>=4} onClick={()=>toggle(item)}><span className="podcast-picker__check" aria-hidden="true">{checked?'✓':''}</span><span><strong dir="auto">{item.title}</strong><small dir="auto">{item.authorName}</small></span></button>})}
      {loading&&<p className="podcast-picker__state" role="status">{fa?'در حال دریافت…':'Loading…'}</p>}
      {!loading&&error&&<p className="podcast-picker__state" role="alert">{fa?'دریافت فهرست ممکن نشد.':'Could not load podcasts.'} <button type="button" onClick={()=>void (items.length?more():initial())}>{fa?'تلاش دوباره':'Retry'}</button></p>}
      {!loading&&!error&&items.length===0&&<p className="podcast-picker__state">{fa?'هنوز پادکست منتشرشده‌ای وجود ندارد.':'No podcasts have been published yet.'}</p>}
      {!loading&&!error&&cursor&&<button type="button" className="podcast-picker__more" onClick={()=>void more()}>{fa?'نمایش بیشتر':'Load more'}</button>}
    </div>
    <div className="podcast-picker__footer"><button type="button" onClick={onCancel}>{fa?'انصراف':'Cancel'}</button><button type="button" onClick={()=>onSave(chosen)}>{fa?'ثبت انتخاب':'Save selection'}</button></div>
  </dialog>;
}
