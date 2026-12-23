'use client';
import {useEffect,useRef,useState} from 'react';
import {useBackdropDismiss} from '@/hooks/use-backdrop-dismiss';
import {useLocale} from '@/hooks/use-locale';
export function PodcastDeleteDialog({title,busy,onCancel,onConfirm}:{title:string;busy:boolean;onCancel:()=>void;onConfirm:()=>void}) {
  const {language}=useLocale(),fa=language==='fa';const [value,setValue]=useState('');const ref=useRef<HTMLDialogElement>(null);const input=useRef<HTMLInputElement>(null);
  const dismiss=useBackdropDismiss<HTMLDialogElement>(onCancel,busy);
  useEffect(()=>{const el=ref.current;if(!el)return;el.showModal();input.current?.focus();return()=>{if(el.open)el.close()}},[]);
  return <dialog ref={ref} {...dismiss} className="users-confirm administration-confirm" aria-labelledby="podcast-delete-title" onCancel={e=>{e.preventDefault();if(!busy)onCancel()}}>
    <h3 id="podcast-delete-title">{fa?'حذف دائمی پادکست':'Permanently delete podcast'}</h3>
    <p>{fa?'این عمل برگشت‌پذیر نیست. پادکست و نسخه‌های آن حذف می‌شوند و ارتباط آن از پادکست‌های دیگر برداشته می‌شود. فایل‌های اختصاصی نیز پاک می‌شوند. اگر خودت نسخهٔ پشتیبان جداگانه‌ای گرفته باشی، این عملیات آن را پاک نمی‌کند.':'This cannot be undone. The podcast and revisions are deleted and links from other podcasts are removed. Unshared files are deleted. Any separate backup you have made is not deleted.'}</p>
    <p>{fa?'برای تأیید نام پادکست را دقیق وارد کن:':'Type the exact podcast title:'} <strong dir="auto">{title}</strong></p>
    <input ref={input} value={value} disabled={busy} onChange={e=>setValue(e.target.value)} aria-label={fa?'نام پادکست':'Podcast title'} />
    <div><button type="button" disabled={busy} onClick={onCancel}>{fa?'انصراف':'Cancel'}</button><button type="button" className="users-confirm-delete" disabled={busy||value!==title} onClick={onConfirm}>{fa?'تأیید حذف دائمی':'Confirm permanent deletion'}</button></div>
  </dialog>;
}
