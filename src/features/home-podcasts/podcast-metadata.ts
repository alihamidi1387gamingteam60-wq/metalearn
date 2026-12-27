import type {Metadata} from 'next';
import {podcastHref} from './podcast-display';

/** Only a configured public origin is used in social tags, never an untrusted Host header. */
export function publicSiteOrigin(value:string|undefined):URL|null {
 if(!value)return null;
 try{const url=new URL(value);return ['http:','https:'].includes(url.protocol)&&!url.username&&!url.password&&url.pathname==='/'&&!url.search&&!url.hash?url:null}catch{return null}
}
const clean=(value:string,max:number)=>Array.from(value.replace(/\s+/gu,' ').trim()).slice(0,max).join('');
export function podcastMetadata(id:string,data:{title:string;description:string|null;authorName?:string;publishedAt?:string;tags?:string[]},origin:URL|null):Metadata {
 const title=clean(data.title,200),description=clean(data.description||data.title,190),path=podcastHref(id);
 const canonical=origin?new URL(path,origin).href:undefined;
 const author=clean(data.authorName||'',100),date=data.publishedAt&&!Number.isNaN(Date.parse(data.publishedAt))?new Date(data.publishedAt).toISOString():undefined;
 const keywords=(data.tags||[]).slice(0,12).map(tag=>clean(tag,80)).filter(Boolean);
 const image=origin?new URL(`/api/v1/podcasts/${encodeURIComponent(id)}/social-cover`,origin).href:undefined;
 return {title:{absolute:title},description,...(author?{authors:[{name:author}]}:{}),...(keywords.length?{keywords}:{}),...(origin?{metadataBase:origin,alternates:{canonical}}:{}),openGraph:{type:'article',locale:'fa_IR',title,description,...(author?{authors:[author]}:{}),...(date?{publishedTime:date}:{}),...(keywords.length?{tags:keywords}:{}),...(canonical?{url:canonical}:{}),...(image?{images:[{url:image,width:1200,height:630,alt:title,type:'image/jpeg'}]}:{})},twitter:{card:image?'summary_large_image':'summary',title,description,...(image?{images:[image]}:{})}};
}
