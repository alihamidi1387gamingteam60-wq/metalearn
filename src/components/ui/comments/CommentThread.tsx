'use client';
import {Icon} from '@/components/ui/icon/Icon';
import './comment-thread.css';

/** Only pass publicly visible entries from an authorized, validated API response.
 * highlighted is a server-established domain role, never a permission decision. */
export type CommentNode={id:string;authorName:string;avatarId:number|null;body:string;createdAt:string;highlighted:boolean;replies:CommentNode[]};
type Props={items:CommentNode[];fa:boolean;highlightLabel:string;onReply?:(id:string)=>void};

export function CommentThread({items,fa,highlightLabel,onReply}:Props) {
 return <div className="comment-thread" dir={fa?'rtl':'ltr'}>{items.map(item=><CommentCard key={item.id} item={item} fa={fa} highlightLabel={highlightLabel} onReply={onReply} depth={0} />)}</div>;
}
function CommentCard({item,fa,highlightLabel,onReply,depth}:{item:CommentNode;fa:boolean;highlightLabel:string;onReply?:Props['onReply'];depth:number}) {
 const date=new Date(item.createdAt),valid=Number.isFinite(date.getTime()),avatar=item.avatarId&&Number.isInteger(item.avatarId)&&item.avatarId>=1&&item.avatarId<=8?item.avatarId:null;
 return <article className="comment-thread__card" data-reply={depth>0?'true':undefined} data-deep={depth>=3?'true':undefined}>
  <header className="comment-thread__header"><div className="comment-thread__identity"><span className="comment-thread__avatar" aria-hidden="true">{avatar?<CommentAvatar id={avatar}/>:<Icon name="user" />}</span><div className="comment-thread__meta"><div className="comment-thread__author"><strong dir="auto">{item.authorName}</strong>{item.highlighted?<span className="comment-thread__badge"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>{highlightLabel}</span>:<span className="comment-thread__role">{fa?'کاربر عادی':'User'}</span>}</div>{valid&&<time dateTime={date.toISOString()}>{new Intl.DateTimeFormat(fa?'fa-IR':'en-US',{dateStyle:'medium'}).format(date)}</time>}</div></div>
   <button className="comment-thread__reply" type="button" disabled={!onReply} aria-label={fa?`پاسخ به ${item.authorName}`:`Reply to ${item.authorName}`} onClick={()=>onReply?.(item.id)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7 4 12l5 5M5 12h8a6 6 0 0 1 6 6" /></svg></button>
  </header><p className="comment-thread__body" dir="auto">{item.body}</p>
  {item.replies.length>0&&<div className="comment-thread__replies">{item.replies.map(reply=><CommentCard key={reply.id} item={reply} fa={fa} highlightLabel={highlightLabel} onReply={onReply} depth={depth+1} />)}</div>}
 </article>;
}

function CommentAvatar({id}:{id:number}) {
 // Built-in public avatars only; private photo keys are not accepted here.
 // eslint-disable-next-line @next/next/no-img-element
 return <img src={`/avatars/avatar-${id}.png`} alt="" loading="lazy" />;
}
