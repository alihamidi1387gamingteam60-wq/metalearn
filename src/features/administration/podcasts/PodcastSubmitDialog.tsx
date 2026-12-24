'use client';
import {useEffect,useRef,useState} from 'react';
import {useBackdropDismiss} from '@/hooks/use-backdrop-dismiss';
import {useLocale} from '@/hooks/use-locale';
export function PodcastSubmitDialog({owner,editing=false,onCancel,onConfirm}:{owner:boolean;editing?:boolean;onCancel:()=>void;onConfirm:()=>void}) {
  const {language}=useLocale(),fa=language==='fa';const [value,setValue]=useState('');const ref=useRef<HTMLDialogElement>(null);const input=useRef<HTMLInputElement>(null);
  const backdrop=useBackdropDismiss<HTMLDialogElement>(onCancel);
  const phrase=owner?'تایید نهایی':'ارسال برای برسی';
  const normalized=value.normalize('NFKC').replace(/ك/g,'ک').replace(/ي/g,'ی').replace(/\s+/gu,' ').trim();
  const confirmed=owner?value===phrase:normalized===phrase||normalized==='ارسال برای بررسی';
  useEffect(()=>{const el=ref.current;if(!el)return;el.showModal();input.current?.focus();return()=>{if(el.open)el.close()}},[]);
  return <dialog ref={ref} {...backdrop} className="users-confirm administration-confirm" aria-labelledby="podcast-confirm-title" onCancel={event=>{event.preventDefault();onCancel()}}>
    <h3 id="podcast-confirm-title">{owner?(fa?'انتشار پادکست':'Publish podcast'):(fa?'ارسال برای برسی':'Submit for review')}</h3>
    <p>{owner?(editing?(fa?'ویرایش پس از ثبت مستقیماً منتشر می‌شود.':'The edit will be published immediately.'):(fa?'این پادکست پس از ثبت، مستقیماً عمومی و منتشر می‌شود.':'This podcast will be published immediately.')):(editing?(fa?'تغییرات برای برسی ارسال می‌شوند. تا زمان تأیید، مخاطبان همچنان نسخهٔ قبلی را می‌بینند.':'Your changes will be sent for review. Until approved, listeners will continue to see the previous version.'):(fa?'پادکست پس از ارسال خصوصی می‌ماند تا برسی شود.':'Your podcast remains private until reviewed.'))}</p>
    <p>{fa?'برای ادامه دقیقاً بنویس:':'Type exactly to continue:'} <strong>{phrase}</strong></p>
    <input ref={input} value={value} onChange={event=>setValue(event.target.value)} aria-label={fa?'عبارت تأیید':'Confirmation phrase'} />
    <div><button type="button" onClick={onCancel}>{fa?'انصراف':'Cancel'}</button><button type="button" disabled={!confirmed} onClick={onConfirm}>{owner?(fa?'انتشار':'Publish'):(fa?'ارسال':'Submit')}</button></div>
  </dialog>;
}
