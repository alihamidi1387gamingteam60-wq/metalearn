import {PodcastCard,type Podcast} from './PodcastCard';

export function RelatedPodcasts({items,fa}:{items:Podcast[];fa:boolean}) {
 if(items.length===0)return null;
 return <section className="public-podcast__section public-podcast__related" aria-labelledby="related-podcasts-title"><h2 id="related-podcasts-title">{fa?'پادکست‌های مرتبط':'Related podcasts'}</h2><div className="public-podcast__related-list" dir={fa?'rtl':'ltr'}>{items.map(item=><PodcastCard key={item.id} item={item} fa={fa} layout="row" />)}</div></section>;
}
