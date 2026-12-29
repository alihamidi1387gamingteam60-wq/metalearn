'use client';
import {useEffect,useRef,useState} from 'react';
import {useBackdropDismiss} from '@/hooks/use-backdrop-dismiss';
export function ArticleSubmitDialog({owner,fa,onCancel,onConfirm}:{owner:boolean;fa:boolean;onCancel:()=>void;onConfirm:()=>void}) {
 const [value,setValue]=useState(''),dialog=useRef<HTMLDialogElement>(null),input=useRef<HTMLInputElement>(null),backdrop=useBackdropDismiss<HTMLDialogElement>(onCancel);
 const phrase=owner?'تایید نهایی':'ارسال برای بررسی';
 useEffect(()=>{const element=dialog.current;if(!element)return;element.showModal();input.current?.focus();return()=>{if(element.open)element.close()}},[]);
 return <dialog ref={dialog} {...backdrop} className="users-confirm administration-confirm" aria-labelledby="article-submit-title" onCancel={event=>{event.preventDefault();onCancel()}}>
  <h3 id="article-submit-title">{owner?(fa?'انتشار مقاله':'Publish article'):(fa?'ارسال برای بررسی':'Submit for review')}</h3>
  <p>{owner?(fa?'مقاله مستقیماً منتشر خواهد شد.':'This article will be published immediately.'):(fa?'مقاله خصوصی می‌ماند و برای بررسی ارسال می‌شود.':'The article remains private and is submitted for review.')}</p>
  <p>{fa?'برای ادامه دقیقاً بنویس:':'Type exactly to continue:'} <strong>{phrase}</strong></p>
  <input ref={input} value={value} onChange={event=>setValue(event.target.value)} aria-label={fa?'عبارت تأیید':'Confirmation phrase'}/>
  <div><button type="button" onClick={onCancel}>{fa?'انصراف':'Cancel'}</button><button type="button" disabled={value!==phrase} onClick={onConfirm}>{owner?(fa?'انتشار':'Publish'):(fa?'ارسال':'Submit')}</button></div>
 </dialog>;
}
