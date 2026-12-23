'use client';
import {useEffect,useRef,useState} from 'react';
import {useBackdropDismiss} from '@/hooks/use-backdrop-dismiss';
import {useLocale} from '@/hooks/use-locale';
export function PodcastSubmitDialog({owner,busy,progress,uploaded,onCancel,onConfirm}:{owner:boolean;busy:boolean;progress:number|null;uploaded:boolean;onCancel:()=>void;onConfirm:()=>void}) {
  const {language}=useLocale(),fa=language==='fa';const [value,setValue]=useState('');const ref=useRef<HTMLDialogElement>(null);const input=useRef<HTMLInputElement>(null);
  const backdrop=useBackdropDismiss<HTMLDialogElement>(onCancel,busy);
  const phrase=owner?'تایید نهایی':'ارسال برای بررسی';
  useEffect(()=>{const el=ref.current;if(!el)return;el.showModal();input.current?.focus();return()=>{if(el.open)el.close()}},[]);
  return <dialog ref={ref} {...backdrop} className="users-confirm administration-confirm" aria-labelledby="podcast-confirm-title" onCancel={event=>{event.preventDefault();if(!busy)onCancel()}}>
    <h3 id="podcast-confirm-title">{owner?(fa?'انتشار پادکست':'Publish podcast'):(fa?'ارسال برای بررسی':'Submit for review')}</h3>
    <p>{owner?(fa?'این پادکست پس از ثبت، مستقیماً عمومی و منتشر می‌شود.':'This podcast will be published immediately.'):(fa?'پادکست پس از ارسال خصوصی می‌ماند تا بررسی شود.':'Your podcast remains private until reviewed.')}</p>
    {!owner&&<p>{fa?'عملیات بررسی هنوز فعال نیست؛ تا زمان فعال‌شدن، پادکست در انتظار می‌ماند.':'Review actions are not available yet; your podcast will remain pending.'}</p>}
    <p>{fa?'برای ادامه دقیقاً بنویس:':'Type exactly to continue:'} <strong>{phrase}</strong></p>
    <input ref={input} value={value} disabled={busy} onChange={event=>setValue(event.target.value)} aria-label={fa?'عبارت تأیید':'Confirmation phrase'} />
    {busy&&<div className="podcast-progress"><div><span>{uploaded?(fa?'ارسال کامل شد؛ در حال پردازش سرور':'Upload complete; processing on server'):(fa?'در حال ارسال':'Uploading')}</span><strong>{progress===null?(fa?'در حال آماده‌سازی یا ارسال…':'Preparing or uploading…'):`${progress}%`}</strong></div><progress max={100} value={progress??undefined} aria-label={fa?'پیشرفت ارسال':'Upload progress'} /></div>}
    <div><button type="button" disabled={busy} onClick={onCancel}>{fa?'انصراف':'Cancel'}</button><button type="button" disabled={busy||value!==phrase} onClick={onConfirm}>{owner?(fa?'انتشار':'Publish'):(fa?'ارسال':'Submit')}</button></div>
  </dialog>;
}
