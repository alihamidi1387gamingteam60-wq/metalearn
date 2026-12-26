'use client';
import {useState,type CSSProperties} from 'react';
import {useLocale} from '@/hooks/use-locale';
import {audioClock,usePodcastPlayer} from './PodcastPlayer';
import {SkipButton} from './SkipButton';
import {PlayIcon} from './PlayIcon';
import './podcast-player.css';

export function PublicPodcastPlayer({id,title}:{id:string;title:string}){
 const p=usePodcastPlayer(),{language}=useLocale(),fa=language==='fa',selected=p.track?.id===id;
 const [speedOpen,setSpeedOpen]=useState(false);
 const duration=selected?p.duration:0,current=selected?p.current:0;
 const bars=[20,30,45,26,38,53,35,62,44,33,48,67,39,55,29,46,64,36,51,71,42,59,32,48,65,38,54,30,47,63,40,56];
 return <div className="public-podcast-player" role="group" aria-label={fa?`پخش ${title}`:`Play ${title}`}>
  <div className={`public-podcast-player__wave${selected&&p.playing?' is-playing':''}`} aria-hidden="true"><div className="public-podcast-player__bars">{bars.map((height,i)=><span key={i} style={{'--bar-height':`${height}%`,'--bar-delay':`${(i%11)*-0.13}s`} as CSSProperties} />)}</div></div>
  <div className="public-podcast-player__controls" dir="ltr"><button className="public-podcast-player__play" type="button" onClick={()=>p.toggle({id,title})} aria-label={selected&&p.playing?(fa?'مکث':'Pause'):(fa?'پخش':'Play')}><PlayIcon playing={!!(selected&&p.playing)} /></button><SkipButton direction="back" disabled={!duration} onSkip={()=>p.seek(current-15)} /><SkipButton direction="forward" disabled={!duration} onSkip={()=>p.seek(current+15)} /><span className="public-podcast-player__time">{audioClock(current)}</span><input className="public-podcast-player__timeline" type="range" min="0" max={duration||0} value={Math.min(current,duration||0)} step="0.1" disabled={!duration} style={{'--range-progress':`${duration?Math.min(100,current/duration*100):0}%`} as CSSProperties} onChange={e=>p.seek(Number(e.target.value))} aria-label={fa?'موقعیت پخش':'Playback position'} aria-valuetext={fa?`${audioClock(current)} از ${audioClock(duration)}`:`${audioClock(current)} of ${audioClock(duration)}`} /><span className="public-podcast-player__time">{duration?audioClock(duration):'--:--'}</span><div className="public-podcast-player__speed-wrap" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setSpeedOpen(false)}} onKeyDown={e=>{if(e.key==='Escape'){setSpeedOpen(false);e.currentTarget.querySelector<HTMLButtonElement>('.public-podcast-player__speed')?.focus()}}}><button type="button" className="public-podcast-player__speed" onClick={()=>setSpeedOpen(open=>!open)} aria-expanded={speedOpen} aria-haspopup="true" aria-label={fa?`سرعت پخش ${p.rate} برابر؛ تغییر سرعت`:`Playback speed ${p.rate}; change speed`}>{p.rate}</button>{speedOpen&&<div className="public-podcast-player__speed-menu" role="group" aria-label={fa?'گزینه‌های سرعت پخش':'Playback speed options'}>{[2,1.5,1.25,1,0.75,0.5,0.25].map(v=><button key={v} type="button" aria-pressed={p.rate===v} onClick={()=>{p.setRate(v);setSpeedOpen(false)}}>{v}</button>)}</div>}</div><button type="button" onClick={p.toggleMute} aria-label={p.muted?(fa?'وصل صدا':'Unmute'):(fa?'قطع صدا':'Mute')}>{p.muted?'🔇':'🔊'}</button><input type="range" min="0" max="1" step="0.05" value={p.muted?0:p.volume} style={{'--range-progress':`${p.muted?0:p.volume*100}%`} as CSSProperties} onChange={e=>p.setVolume(Number(e.target.value))} aria-label={fa?'بلندی صدا':'Volume'} /></div>
 </div>
}
