import {notFound} from 'next/navigation';
import {PublicPodcastDetail} from '@/features/home-podcasts/PublicPodcastDetail';
import {podcastIdFromSlug} from '@/features/home-podcasts/podcast-display';
export default async function PodcastPage({params}:{params:Promise<{slug:string}>}) {
 const {slug}=await params;const id=podcastIdFromSlug(slug);
 if(!id)notFound();
 return <PublicPodcastDetail id={id} />;
}
