'use client';
import {useId} from 'react';
import './comments-section.css';

type Props={fa:boolean;firstMessage:string};

/** Presentation only until comment APIs and authorization are ready. */
export function CommentsSection({fa,firstMessage}:Props) {
 const id=useId(),titleId=`${id}-title`,statusId=`${id}-status`;
 return <section className="comments-section" dir={fa?'rtl':'ltr'} aria-labelledby={titleId}>
  <div className="comments-section__header">
   <div className="comments-section__heading"><span className="comments-section__heading-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 5.5h14v10H9l-4 3v-13Z"/><path d="M8.5 9h7M8.5 12h4"/></svg></span><div><h2 id={titleId}>{fa?'دیدگاه‌ها':'Comments'}</h2><p>{fa?'گفتگو و تبادل نظر':'Share your thoughts'}</p></div></div>
   <button className="comments-section__create" type="button" disabled aria-describedby={statusId}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 19 3.4-.7L19 7.7 16.3 5 5.7 15.6 5 19ZM14.8 6.5l2.7 2.7"/></svg>{fa?'ثبت دیدگاه':'Write a comment'}</button>
  </div>
  <div className="comments-section__empty"><div className="comments-section__empty-icon" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M12 12.5h24v17H22l-7 5v-5h-3v-17Z"/><path d="M18 19h12M18 24h8"/><circle cx="36" cy="35" r="6"/><path d="M36 32v6m-3-3h6"/></svg></div><strong>{firstMessage}</strong><p id={statusId}>{fa?'ثبت و نمایش دیدگاه‌ها هنوز فعال نشده است.':'Comments are not available yet.'}</p></div>
 </section>;
}
