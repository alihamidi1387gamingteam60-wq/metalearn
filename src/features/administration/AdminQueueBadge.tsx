/** Shared unread-style count for review queues; zero and unknown are hidden. */
export function AdminQueueBadge({count,fa,subject}:{count:number|null;fa:boolean;subject:'comment'|'podcast'|'article'}){
 if(count===null||!Number.isSafeInteger(count)||count<=0)return null;
 const label=fa?`${count} ${subject==='comment'?'دیدگاه':subject==='podcast'?'پادکست':'مقاله'} در انتظار بررسی`:`${count} ${subject==='comment'?'comments':subject==='podcast'?'podcasts':'articles'} awaiting review`;
 return <span className="admin-queue-count" aria-label={label}>{new Intl.NumberFormat(fa?'fa-IR':'en-US').format(count)}</span>;
}
