'use client';
import {useEffect,useRef,useState} from 'react';
import {useBackdropDismiss} from '@/hooks/use-backdrop-dismiss';
import {useLocale} from '@/hooks/use-locale';

export function ArticleDeleteDialog({title,busy,onCancel,onConfirm}:{title:string;busy:boolean;onCancel:()=>void;onConfirm:()=>void}) {
 const {language}=useLocale(),fa=language==='fa';const [value,setValue]=useState('');
 const dialog=useRef<HTMLDialogElement>(null),input=useRef<HTMLInputElement>(null),dismiss=useBackdropDismiss<HTMLDialogElement>(onCancel,busy);
 useEffect(()=>{const element=dialog.current;if(!element)return;element.showModal();input.current?.focus();return()=>{if(element.open)element.close()}},[]);
 return <dialog ref={dialog} {...dismiss} className="users-confirm administration-confirm" aria-labelledby="article-delete-title" onCancel={event=>{event.preventDefault();if(!busy)onCancel()}}>
  <h3 id="article-delete-title">{fa?'حذف دائمی مقاله':'Permanently delete article'}</h3>
  <p>{fa?'این عمل برگشت‌پذیر نیست. همه نسخه‌ها، از جمله ویرایش در انتظار، و تصاویر مقاله حذف و ارتباط آن از مقاله‌های دیگر برداشته می‌شود. پاک‌سازی تصاویر تا تکمیل به‌طور خودکار تکرار می‌شود.':'This cannot be undone. All revisions, including pending edits, and images are deleted, and links from other articles are removed. Image cleanup is retried until complete.'}</p>
  <p>{fa?'برای تأیید عنوان مقاله را دقیق وارد کن:':'Type the exact article title:'} <strong dir="auto">{title}</strong></p>
  <input ref={input} value={value} disabled={busy} onChange={event=>setValue(event.target.value)} aria-label={fa?'عنوان مقاله':'Article title'} />
  <div><button type="button" disabled={busy} onClick={onCancel}>{fa?'انصراف':'Cancel'}</button><button type="button" className="users-confirm-delete" disabled={busy||value!==title} onClick={onConfirm}>{fa?'تأیید حذف دائمی':'Confirm permanent deletion'}</button></div>
 </dialog>;
}
