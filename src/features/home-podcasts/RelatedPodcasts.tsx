import Link from 'next/link';
import {podcastHref} from './podcast-display';
import '@/components/ui/card-media/card-media.css';

type Related={id:string;title:string;authorName:string};
export function RelatedPodcasts({items,fa}:{items:Related[];fa:boolean}) {
 if(items.length===0)return null;
 return <section className="public-podcast__section public-podcast__related" aria-labelledby="related-podcasts-title"><h2 id="related-podcasts-title">{fa?'پادکست‌های مرتبط':'Related podcasts'}</h2><div className="public-podcast__related-list">{items.map(item=><Link key={item.id} href={podcastHref(item.id)} className="public-podcast__related-card card-media-owner" aria-label={fa?`جزئیات ${item.title}`:`Details of ${item.title}`}>
  <span className="public-podcast__related-cover card-media">{/* eslint-disable-next-line @next/next/no-img-element */}
  <img className="card-media__image" src={`/api/v1/podcasts/${encodeURIComponent(item.id)}/cover`} alt="" loading="lazy" /></span>
  <span className="public-podcast__related-text"><strong dir="auto">{item.title}</strong><small dir="auto">{item.authorName}</small></span>
 </Link>)}</div></section>
}
