'use client';
import {useState} from 'react';
import {Icon} from '@/components/ui/icon/Icon';
import {podcastHref} from './podcast-display';

type Props={id:string;authorName:string;authorAvatarId:number|null;authorHasPhoto:boolean;fa:boolean};
const platforms=[
 {name:'X',url:(link:string)=>`https://twitter.com/intent/tweet?url=${encodeURIComponent(link)}`,path:'M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-7.5L5.4 22H2.2l7.3-8.4L1.8 2h6.5l4.4 6.8L18.9 2Zm-1.1 18h1.7L7.3 3.9H5.5L17.8 20Z'},
 {name:'LinkedIn',url:(link:string)=>`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(link)}`,path:'M4.9 3.4a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4ZM3 9h3.8v12H3V9Zm6.1 0h3.7v1.6h.1a4 4 0 0 1 3.6-2c3.8 0 4.5 2.5 4.5 5.8V21h-3.8v-5.8c0-1.4 0-3.2-2-3.2s-2.3 1.5-2.3 3.1V21H9.1V9Z'},
 {name:'Telegram',url:(link:string)=>`https://t.me/share/url?url=${encodeURIComponent(link)}`,path:'M21.8 3.8 18.6 20c-.2 1.1-.8 1.3-1.7.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.3-5 9-8.1c.4-.4-.1-.6-.6-.2L6.2 13.8l-4.8-1.5c-1-.3-1.1-1 .2-1.5L20.4 3c.9-.3 1.7.2 1.4.8Z'}
] as const;

export function PodcastSidebar({id,authorName,authorAvatarId,authorHasPhoto,fa}:Props) {
 const [photoFailed,setPhotoFailed]=useState(false);
 const image=!photoFailed&&authorHasPhoto?`/api/v1/podcasts/${encodeURIComponent(id)}/author-photo`:!photoFailed&&authorAvatarId!==null?`/avatars/avatar-${authorAvatarId}.png`:null;
 // No network call is made to a share provider until the visitor chooses a link.
 const link=typeof window==='undefined'?'':new URL(podcastHref(id),window.location.origin).href;
 return <aside className="public-podcast__sidebar" aria-label={fa?'اطلاعات ضبط‌کننده و اشتراک‌گذاری':'Recorder information and sharing'}>
  <section className="public-podcast__recorder">
   <div className="public-podcast__avatar" aria-hidden="true">{image?
    // Same-origin image is either the published podcast author's photo or a built-in avatar.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={image} alt="" onError={()=>setPhotoFailed(true)} />:<Icon name="user" />}</div>
   <h2 dir="auto">{authorName}</h2>
   <button type="button" className="public-podcast__profile" disabled title={fa?'پروفایل ضبط‌کننده هنوز در دسترس نیست':'Recorder profile is not available yet'}>{fa?'پروفایل ضبط‌کننده':'Recorder profile'}</button>
  </section>
  <section className="public-podcast__share" aria-labelledby="podcast-share-title">
   <h2 id="podcast-share-title"><Icon name="share" />{fa?'اشتراک‌گذاری':'Share'}</h2>
   <div className="public-podcast__socials" dir="ltr">{platforms.map(platform=><a key={platform.name} href={platform.url(link)} target="_blank" rel="noopener noreferrer" aria-label={fa?`اشتراک‌گذاری در ${platform.name}`:`Share on ${platform.name}`} title={platform.name}><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={platform.path} /></svg></a>)}</div>
  </section>
 </aside>;
}
