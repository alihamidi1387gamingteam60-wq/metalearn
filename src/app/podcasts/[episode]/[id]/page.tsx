import {PublicPodcastDetail} from '@/features/home-podcasts/PublicPodcastDetail';
export default async function PodcastPage({params}:{params:Promise<{episode:string;id:string}>}) {
 const {episode,id}=await params;
 return <PublicPodcastDetail id={id} episode={episode} />;
}
