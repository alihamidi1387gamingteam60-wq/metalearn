'use client';
import {useState} from 'react';
import Link from 'next/link';
import {podcastDuration,podcastHref} from './podcast-display';
import {Icon} from '@/components/ui/icon/Icon';
import './latest-podcasts.css';
import '@/components/ui/card-media/card-media.css';

export type Podcast={id:string;title:string;authorName:string;episodeNumber:number};
export type ArchivePodcast=Podcast&{description:string};

export function PodcastCard({item,fa,fullLink=false,layout='grid',reveal=false}:{item:Podcast;fa:boolean;fullLink?:boolean;layout?:'grid'|'row'|'archive';reveal?:boolean}) {
 const [duration,setDuration]=useState<number|null>(null);
 return <article data-reveal={reveal?'end':undefined} className={`latest-podcasts__card card-media-owner${fullLink?' latest-podcasts__card--full-link':''}${layout==='row'?' latest-podcasts__card--row':''}${layout==='archive'?' latest-podcasts__card--archive':''}`}>
  {fullLink&&<Link className="latest-podcasts__row-link" href={podcastHref(item.id)} aria-label={fa?`مشاهده پادکست ${item.title}`:`View podcast ${item.title}`} />}
  <Link href={podcastHref(item.id)} className="latest-podcasts__media card-media" aria-label={fa?`جزئیات ${item.title}`:`Details of ${item.title}`}>
   {/* Public media always resolves the published revision. */}
   {/* eslint-disable-next-line @next/next/no-img-element */}
   <img className="latest-podcasts__cover card-media__image" src={`/api/v1/podcasts/${encodeURIComponent(item.id)}/cover`} alt="" loading="lazy" />
  </Link>
  <div className="latest-podcasts__content"><h3 dir="auto"><Link href={podcastHref(item.id)}>{item.title}</Link></h3>{layout==='archive'&&'description' in item&&typeof item.description==='string'&&item.description&&<p className="latest-podcasts__description" dir="auto">{item.description}</p>}<p className="latest-podcasts__meta"><bdi>{item.authorName}</bdi><span className="latest-podcasts__meta-separator" aria-hidden="true"> - </span><span className="latest-podcasts__duration" aria-label={fa?'مدت پادکست':'Podcast duration'}><Icon name="clock" /><bdi dir="ltr">{duration!==null?podcastDuration(duration,fa?'fa':'en'):'--:--'}</bdi></span></p></div>
  <audio hidden preload="metadata" src={`/api/v1/podcasts/${encodeURIComponent(item.id)}/audio`} onLoadedMetadata={e=>setDuration(Number.isFinite(e.currentTarget.duration)&&e.currentTarget.duration>0?e.currentTarget.duration:null)} onDurationChange={e=>setDuration(Number.isFinite(e.currentTarget.duration)&&e.currentTarget.duration>0?e.currentTarget.duration:null)} onError={()=>setDuration(null)} />
  <div className="latest-podcasts__footer"><span className="latest-podcasts__episode">{fa?'اپیزود شماره':'Episode'} {new Intl.NumberFormat(fa?'fa-IR':'en-US').format(item.episodeNumber)}</span><Link className="latest-podcasts__listen ui-button-sheen" href={podcastHref(item.id)} aria-label={fa?`گوش دادن به ${item.title}`:`Listen to ${item.title}`}><span>{fa?'گوش دادن':'Listen'}</span></Link></div>
 </article>;
}
