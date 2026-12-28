import type {Metadata} from 'next';
import {AllPodcasts} from '@/features/home-podcasts/AllPodcasts';

export const metadata:Metadata={title:'همه پادکست‌ها | متالرن',description:'پادکست‌های منتشرشده متالرن'};
export default function PodcastsPage(){return <AllPodcasts/>}
