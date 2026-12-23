'use client';
import {useEffect,useState} from 'react';
import {useLocale} from '@/hooks/use-locale';
import {adminGet} from '../admin-api';
import './podcast-notifications.css';
type Notice={id:string;message:string;senderName:string;createdAt:string};
export function PodcastNotifications(){
 const {language}=useLocale(),fa=language==='fa';const [page,setPage]=useState(0),[items,setItems]=useState<Notice[]>([]),[state,setState]=useState<'loading'|'ready'|'error'>('loading');
 useEffect(()=>{let active=true;void adminGet<Notice[]>(`podcasts/my-notifications?offset=${page*7}`).then(data=>{if(active){setItems(data);setState('ready')}}).catch(()=>{if(active)setState('error')});return()=>{active=false}},[page]);
 return <section className="podcast-notifications"><h2>{fa?'پیام‌های بررسی':'Review messages'}</h2>{state==='loading'?<p role="status">{fa?'در حال دریافت…':'Loading…'}</p>:state==='error'?<p role="alert">{fa?'دریافت پیام‌ها ممکن نشد.':'Could not load messages.'}</p>:items.length?<><div>{items.slice(0,7).map(item=><article key={item.id} className="podcast-notifications__item"><p dir="auto" style={{whiteSpace:'pre-wrap'}}>{item.message}</p><small>{item.senderName} · {new Intl.DateTimeFormat(fa?'fa-IR':'en-US',{dateStyle:'medium',timeStyle:'short'}).format(new Date(item.createdAt))}</small></article>)}</div><div className="podcast-notifications__pagination"><button type="button" disabled={page===0} onClick={()=>{setState('loading');setPage(p=>p-1)}}>{fa?'قبلی':'Previous'}</button><button type="button" disabled={items.length<8} onClick={()=>{setState('loading');setPage(p=>p+1)}}>{fa?'بعدی':'Next'}</button></div></>:<p>{fa?'پیامی وجود ندارد.':'No messages.'}</p>}</section>;
}
