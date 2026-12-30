'use client';
import {useEffect,useState} from 'react';
import type {JSONContent} from '@tiptap/core';
import {useLocale} from '@/hooks/use-locale';
import {adminGet} from '../admin-api';
import {AdminContentEmpty} from '../AdminContentEmpty';
import {ArticleCreateForm,type ArticleInitialDraft} from './ArticleCreateForm';
import type {RelatedArticle} from './RelatedArticlePicker';

type Draft={id:string;revisionId:string;status:string;feedback:string|null;title:string;description:string;slug:string;tags:string[];content:JSONContent;coverId:string|null;related:RelatedArticle[]};
const idPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function ArticleDraftLoader({id,owner}:{id:string;owner:boolean}) {
 const {language}=useLocale(),fa=language==='fa';const [draft,setDraft]=useState<ArticleInitialDraft|null>(null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{const controller=new AbortController(),urls:string[]=[];let live=true;
  async function file(id:string){if(!idPattern.test(id))throw Error('invalid media');const response=await fetch(`/api/v1/admin/articles/media/${id}`,{credentials:'same-origin',cache:'no-store',signal:controller.signal});if(!response.ok)throw Error('media unavailable');const blob=await response.blob();if(blob.type!=='image/webp'||blob.size<1||blob.size>10*1024*1024)throw Error('invalid image');return new File([blob],'article-image.webp',{type:'image/webp'})}
  async function load(){const value=await adminGet<Draft>(`articles/drafts/${encodeURIComponent(id)}`);const files=new Map<string,File>(),byId=new Map<string,string>();
   async function copy(node:JSONContent):Promise<JSONContent>{const result={...node};if(node.type==='image'){const match=typeof node.attrs?.src==='string'?/^article-media:([0-9a-f-]{36})$/i.exec(node.attrs.src):null;if(!match||!idPattern.test(match[1]))throw Error('invalid image');let url=byId.get(match[1]);if(!url){const image=await file(match[1]);if(!live)throw Error('cancelled');url=URL.createObjectURL(image);urls.push(url);files.set(url,image);byId.set(match[1],url)}result.attrs={...node.attrs,src:url}}if(node.content){result.content=[];for(const child of node.content)result.content.push(await copy(child))}return result}
   const content=await copy(value.content),cover=value.coverId?await file(value.coverId):null;
   if(!live)return;const coverUrl=cover?URL.createObjectURL(cover):null;if(coverUrl)urls.push(coverUrl);setDraft({...value,content,cover,coverUrl,files});
  }
  void load().catch(()=>{for(const url of urls)URL.revokeObjectURL(url);urls.length=0;if(live)setError(true)});return()=>{live=false;controller.abort();for(const url of urls)URL.revokeObjectURL(url)};
 },[id,attempt]);
 return error?<AdminContentEmpty icon="article" title={fa?'دریافت پیش‌نویس ممکن نشد':'Draft unavailable'} description={fa?'دریافت پیش‌نویس یا تصاویر آن ممکن نشد.':'Could not load the draft or its images.'} retryLabel={fa?'تلاش دوباره':'Try again'} onRetry={()=>{setError(false);setDraft(null);setAttempt(n=>n+1)}}/>:draft?<ArticleCreateForm key={`${id}-${attempt}`} owner={owner} initialDraft={draft}/>:<p role="status">{fa?'در حال دریافت پیش‌نویس…':'Loading draft…'}</p>;
}
