import {notFound,permanentRedirect} from 'next/navigation';
import {podcastHref} from '@/features/home-podcasts/podcast-display';
/** Preserve old shared links by resolving their immutable ID, never the mutable episode number. */
export default async function LegacyPodcastPage({params}:{params:Promise<{slug:string;id:string}>}) {
 const {slug,id}=await params;
 if(!/^[1-9]\d{0,15}$/.test(slug)||!/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))notFound();
 permanentRedirect(podcastHref(id));
}
