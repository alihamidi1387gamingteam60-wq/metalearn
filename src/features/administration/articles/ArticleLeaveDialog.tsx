'use client';
import {useEffect,useRef} from 'react';

export function ArticleLeaveDialog({fa,busy,onStay,onDiscard,onSave,canSave=true}:{fa:boolean;busy:boolean;canSave?:boolean;onStay:()=>void;onDiscard:()=>void;onSave:()=>void}) {
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const el=ref.current;if(!el)return;el.showModal();return()=>{if(el.open)el.close()}},[]);
 return <dialog ref={ref} className="users-confirm administration-confirm article-leave-dialog" aria-labelledby="article-leave-title" aria-describedby="article-leave-description" onCancel={event=>{event.preventDefault();if(!busy)onStay()}}>
  <h3 id="article-leave-title">{fa?'خروج از مقاله؟':'Leave this article?'}</h3>
  <p id="article-leave-description">{canSave?(fa?'تغییرات ذخیره‌نشده با خروج از بین می‌روند. می‌خواهی ابتدا پیش‌نویس را ذخیره کنی؟':'Unsaved changes will be lost. Save a draft before leaving?'):(fa?'تغییرات ذخیره‌نشده با خروج از بین می‌روند.':'Unsaved changes will be lost.')}</p>
  <div className="article-leave-dialog__actions"><button type="button" autoFocus disabled={busy} onClick={onStay}>{fa?'ماندن':'Stay'}</button><button type="button" className="article-leave-dialog__discard" disabled={busy} onClick={onDiscard}>{fa?'خروج بدون ذخیره':'Discard and leave'}</button>{canSave&&<button type="button" className="article-leave-dialog__save" disabled={busy} onClick={onSave}>{busy?(fa?'در حال ذخیره…':'Saving…'):(fa?'ذخیرهٔ پیش‌نویس و خروج':'Save draft and leave')}</button>}</div>
 </dialog>;
}
