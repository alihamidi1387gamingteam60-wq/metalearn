'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {notificationGet} from './notification-api';
import {useLocale} from '@/hooks/use-locale';
import './notifications.css';

export const unreadChangedEvent='metalearn-notification-unread-changed';
export function notifyUnreadChanged(){window.dispatchEvent(new Event(unreadChangedEvent))}
export function NotificationUnreadBadge({userId}:{userId:string|null|undefined}){
 const {language}=useLocale(),[result,setResult]=useState<{userId:string;count:number|null}|null>(null),sequence=useRef(0);
 const refresh=useCallback(async()=>{if(!userId)return;const token=++sequence.current;try{const data=await notificationGet<{count:number}>('/unread-count');if(token===sequence.current)setResult({userId,count:Number.isSafeInteger(data.count)&&data.count>=0?data.count:null})}catch{if(token===sequence.current)setResult({userId,count:null})}},[userId]);
 useEffect(()=>{let active=true;const ref=sequence;const run=()=>{if(active&&!document.hidden)void refresh()};run();window.addEventListener('focus',run);window.addEventListener(unreadChangedEvent,run);document.addEventListener('visibilitychange',run);const timer=window.setInterval(run,30000);return()=>{active=false;ref.current++;window.removeEventListener('focus',run);window.removeEventListener(unreadChangedEvent,run);document.removeEventListener('visibilitychange',run);window.clearInterval(timer)}},[refresh]);
 if(!result||result.userId!==userId)return null;const {count}=result;if(count===null)return <span className="notification-unread-badge notification-unread-badge--error" aria-label={language==='fa'?'دریافت تعداد اعلان‌ها ممکن نشد':'Unread count unavailable'} title={language==='fa'?'دریافت تعداد اعلان‌ها ممکن نشد':'Unread count unavailable'}>!</span>;if(!count)return null;
 return <span className="notification-unread-badge" aria-label={language==='fa'?`${count} اعلان خوانده‌نشده`:`${count} unread notifications`}>{count>99?'99+':count}</span>;
}
