'use client';
import type {CSSProperties} from 'react';
import {useLocale} from '@/hooks/use-locale';
import {usePodcastPlayer} from './PodcastPlayer';
import './podcast-player.css';

const bars=[20,30,45,26,38,53,35,62,44,33,48,67,39,55,29,46,64,36,51,71,42,59,32,48,65,38,54,30,47,63,40,56];
export function PublicPodcastPlayer({id,title}:{id:string;title:string}){
 const p=usePodcastPlayer(),{language}=useLocale(),fa=language==='fa',selected=p.track?.id===id;
 return <div className="public-podcast-player">
  <div className={`public-podcast-player__wave${selected&&p.playing?' is-playing':''}`} aria-hidden="true"><div className="public-podcast-player__bars">{bars.map((height,i)=><span key={i} style={{'--bar-height':`${height}%`,'--bar-delay':`${(i%11)*-0.13}s`} as CSSProperties} />)}</div></div>
  <button type="button" className="public-podcast-player__action public-podcast-player__open ui-button-sheen" onClick={()=>{if(!selected)p.prepare({id,title})}}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>{fa?'افزودن به پخش‌کننده':'Open in player'}</button>
  <a className="public-podcast-player__action public-podcast-player__download ui-button-sheen" href={`/api/v1/podcasts/${encodeURIComponent(id)}/download`} download><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 17v3h16v-3" /></svg>{fa?'دانلود پادکست':'Download podcast'}</a>
 </div>
}
