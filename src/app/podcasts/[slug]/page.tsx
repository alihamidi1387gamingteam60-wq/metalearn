import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import {PublicPodcastDetail} from '@/features/home-podcasts/PublicPodcastDetail';
import {podcastIdFromSlug} from '@/features/home-podcasts/podcast-display';
import {podcastMetadata,publicSiteOrigin} from '@/features/home-podcasts/podcast-metadata';

type Props={params:Promise<{slug:string}>};
/** Social crawlers get only the currently published public detail; never use request Host as canonical. */
export async function generateMetadata({params}:Props):Promise<Metadata> {
 const {slug}=await params,id=podcastIdFromSlug(slug);if(!id)return {title:'پادکست پیدا نشد',robots:{index:false,follow:false}};
 try{
  const backend=publicSiteOrigin(process.env.BACKEND_INTERNAL_URL||'http://127.0.0.1:4000');if(!backend)throw Error('Invalid backend origin');
  const response=await fetch(new URL(`/api/v1/podcasts/detail/${encodeURIComponent(id)}`,backend),{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000)});
  if(response.status===404)return {title:'پادکست پیدا نشد',robots:{index:false,follow:false}};
  if(!response.ok)throw Error('Podcast unavailable');const body:unknown=await response.json();const data=(body as {data?:{id?:unknown;title?:unknown;description?:unknown;authorName?:unknown;publishedAt?:unknown;tags?:unknown}})?.data;
  if(!data||typeof data.id!=='string'||data.id.toLowerCase()!==id.toLowerCase()||typeof data.title!=='string'||!data.title.trim()||(data.description!==null&&typeof data.description!=='string')||typeof data.authorName!=='string'||typeof data.publishedAt!=='string'||!Array.isArray(data.tags)||!data.tags.every(tag=>typeof tag==='string'))throw Error('Invalid podcast metadata');
  const site=publicSiteOrigin(process.env.PUBLIC_SITE_URL)||(process.env.NODE_ENV!=='production'?new URL('http://localhost:3000'):null);
  return podcastMetadata(id,{title:data.title,description:data.description as string|null,authorName:data.authorName,publishedAt:data.publishedAt,tags:data.tags},site);
 }catch{return {title:'متاکست',description:'پادکست‌های متالرن',openGraph:{title:'متاکست',description:'پادکست‌های متالرن'},twitter:{card:'summary',title:'متاکست',description:'پادکست‌های متالرن'}}}
}
export default async function PodcastPage({params}:Props) {
 const {slug}=await params;const id=podcastIdFromSlug(slug);
 if(!id)notFound();
 return <PublicPodcastDetail id={id} />;
}
