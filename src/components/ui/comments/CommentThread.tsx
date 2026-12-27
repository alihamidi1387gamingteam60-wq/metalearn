'use client';
import {useState,type ReactNode} from 'react';
import {Icon} from '@/components/ui/icon/Icon';
import './comment-thread.css';

/** Only pass publicly visible entries from an authorized, validated API response.
 * highlighted is a server-established domain role, never a permission decision. */
export type CommentNode={id:string;authorName:string;avatarId:number|null;hasPhoto?:boolean;body:string;createdAt:string;highlighted:boolean;replies:CommentNode[]};
type Props={items:CommentNode[];fa:boolean;highlightLabel:string;onReply?:(id:string)=>void;podcastId?:string};

// Legacy nested data is flattened visually; relationships remain unchanged on the server.
function flattenReplies(items:CommentNode[]):CommentNode[]{
 const result:CommentNode[]=[],stack=[...items].reverse();
 while(stack.length){const item=stack.pop()!;result.push(item);for(let i=item.replies.length-1;i>=0;i--)stack.push(item.replies[i])}
 return result;
}
export function CommentThread({items,fa,highlightLabel,onReply,podcastId}:Props) {
 return <div className="comment-thread" dir={fa?'rtl':'ltr'}>{items.map(item=><CommentCard key={item.id} item={item} fa={fa} highlightLabel={highlightLabel} onReply={onReply} podcastId={podcastId}>{item.replies.length>0&&<div className="comment-thread__replies">{flattenReplies(item.replies).map(reply=><CommentCard key={reply.id} item={reply} fa={fa} highlightLabel={highlightLabel} podcastId={podcastId} reply />)}</div>}</CommentCard>)}</div>;
}
export function CommentCard({item,fa,highlightLabel,onReply,podcastId,reply=false,children}:{item:CommentNode;fa:boolean;highlightLabel:string;onReply?:Props['onReply'];podcastId?:string;reply?:boolean;children?:ReactNode}) {
 const date=new Date(item.createdAt),valid=Number.isFinite(date.getTime());
 return <article className="comment-thread__card" data-reply={reply?'true':undefined}>
  <header className="comment-thread__header"><div className="comment-thread__identity"><span className="comment-thread__avatar" aria-hidden="true"><CommentAvatar key={`${podcastId}:${item.id}:${item.hasPhoto}:${item.avatarId}`} item={item} podcastId={podcastId}/></span><div className="comment-thread__meta"><div className="comment-thread__author"><strong dir="auto">{item.authorName}</strong>{item.highlighted?<span className="comment-thread__badge"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>{highlightLabel}</span>:<span className="comment-thread__role">{fa?'کاربر عادی':'User'}</span>}</div>{valid&&<time dateTime={date.toISOString()}>{new Intl.DateTimeFormat(fa?'fa-IR':'en-US',{dateStyle:'medium'}).format(date)}</time>}</div></div>
   {!reply&&<button className="comment-thread__reply" type="button" disabled={!onReply} aria-label={fa?`پاسخ به ${item.authorName}`:`Reply to ${item.authorName}`} onClick={()=>onReply?.(item.id)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7 4 12l5 5M5 12h8a6 6 0 0 1 6 6" /></svg></button>}
  </header><p className="comment-thread__body" dir="auto">{item.body}</p>
  {children}
 </article>;
}

function CommentAvatar({item,podcastId}:{item:CommentNode;podcastId?:string}) {
 const [failed,setFailed]=useState<string[]>([]);
 const avatar=item.avatarId&&Number.isInteger(item.avatarId)&&item.avatarId>=1&&item.avatarId<=8?item.avatarId:null;
 const photo=item.hasPhoto&&podcastId?`/api/v1/comments/${encodeURIComponent(podcastId)}/${encodeURIComponent(item.id)}/author-photo`:null;
 const fallback=avatar?`/avatars/avatar-${avatar}.png`:null;
 const src=photo&&!failed.includes(photo)?photo:fallback&&!failed.includes(fallback)?fallback:null;
 if(!src)return <Icon name="user" />;
 // eslint-disable-next-line @next/next/no-img-element
 return <img src={src} alt="" loading="lazy" onError={()=>setFailed(old=>[...old,src])} />;
}
