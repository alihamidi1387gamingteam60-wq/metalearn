'use client';
import {Fragment,useCallback,useEffect,useRef,useState} from 'react';
import {CommentCard,type CommentNode} from './CommentThread';

type Row=Omit<CommentNode,'replies'>&{parentId:string|null;hasReplies:boolean};
type Page={items:Row[];nextCursor:string|null};
// A large visible tree must not fire an unbounded number of parallel requests.
let activeReads=0;const waiting:Array<()=>void>=[];
async function fetchPage(url:string,signal?:AbortSignal){
 if(activeReads>=4)await new Promise<void>(resolve=>waiting.push(resolve));else activeReads++;
 try{if(signal?.aborted)throw new DOMException('Aborted','AbortError');return await fetch(url,{cache:'no-store',credentials:'omit',signal})}
 finally{const next=waiting.shift();if(next)next();else activeReads--}
}

export function CommentList({podcastId,parentId=null,fa,onReply,revision=0,depth=0,firstMessage,onPin,pinBusy=false}:{podcastId:string;parentId?:string|null;fa:boolean;onReply:(id:string)=>void;revision?:number;depth?:number;firstMessage?:string;onPin?:(id:string,pinned:boolean)=>void;pinBusy?:boolean}){
 const request=useRef(0),[paging,setPaging]=useState(false);
 const [items,setItems]=useState<Row[]>([]),[cursor,setCursor]=useState<string|null>(null),[state,setState]=useState<'loading'|'ready'|'error'>('loading');
 const load=useCallback(async(after:string|null,signal?:AbortSignal)=>{const sequence=++request.current;if(after)setPaging(true);try{const q=new URLSearchParams();if(parentId)q.set('parent',parentId);if(after)q.set('cursor',after);const response=await fetchPage(`/api/v1/comments/${encodeURIComponent(podcastId)}?${q}`,signal);if(!response.ok)throw Error();const page=(await response.json()).data as Page;if(!page||!Array.isArray(page.items)||page.items.length>7)throw Error();if(signal?.aborted||sequence!==request.current)return;setItems(old=>after?[...old,...page.items.filter(item=>!old.some(existing=>existing.id===item.id))]:page.items);setCursor(page.nextCursor);setState('ready')}catch{if(!signal?.aborted&&sequence===request.current)setState('error')}finally{if(sequence===request.current)setPaging(false)}},[podcastId,parentId]);
 useEffect(()=>{const abort=new AbortController(),sequence=request;void Promise.resolve().then(()=>{if(!abort.signal.aborted)void load(null,abort.signal)});return()=>{abort.abort();sequence.current++}},[load,revision]);
 useEffect(()=>{if(!parentId||!cursor||state!=='ready')return;const abort=new AbortController();void Promise.resolve().then(()=>{if(!abort.signal.aborted)void load(cursor,abort.signal)});return()=>abort.abort()},[parentId,cursor,state,load]);
 if(state==='loading')return <p role="status">{fa?'در حال دریافت دیدگاه‌ها…':'Loading comments…'}</p>;
 if(state==='error')return <p role="alert">{fa?'دریافت دیدگاه‌ها ممکن نشد.':'Could not load comments.'} <button type="button" onClick={()=>void load(null)}>{fa?'تلاش دوباره':'Retry'}</button></p>;
 if(!items.length)return parentId?null:<div className="comments-section__empty"><span className="comments-section__empty-icon" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M10 11h28v21H23l-8 6v-6h-5V11Z"/><path d="M17 19h14M17 25h9"/><circle cx="36" cy="35" r="7"/><path d="M36 31.5v7m-3.5-3.5h7"/></svg></span><strong>{firstMessage??(fa?'اولین نظر دهنده پادکست باش!':'Be the first to comment on this podcast!')}</strong></div>;
 return <div className={parentId?'comment-list comment-list--replies':'comment-list'}>{items.map(item=><Fragment key={item.id}>{parentId?<><CommentCard item={{...item,replies:[]}} podcastId={podcastId} fa={fa} highlightLabel={fa?'ضبط‌کننده':'Recorder'} reply />{depth<9&&item.hasReplies&&<CommentList podcastId={podcastId} parentId={item.id} fa={fa} onReply={onReply} revision={revision} depth={depth+1}/>}</>:<CommentCard item={{...item,replies:[]}} podcastId={podcastId} fa={fa} highlightLabel={fa?'ضبط‌کننده':'Recorder'} onReply={onReply} onPin={onPin} pinBusy={pinBusy}>{item.hasReplies&&<div className="comment-thread__replies"><CommentList podcastId={podcastId} parentId={item.id} fa={fa} onReply={onReply} revision={revision} depth={1}/></div>}</CommentCard>}</Fragment>)}{parentId&&paging&&<p role="status">{fa?'در حال دریافت پاسخ‌های بیشتر…':'Loading more replies…'}</p>}{!parentId&&cursor&&<button type="button" className="comment-list__toggle" disabled={paging} onClick={()=>void load(cursor)}>{fa?'دیدگاه‌های بیشتر':'Load more'}</button>}</div>;
}
