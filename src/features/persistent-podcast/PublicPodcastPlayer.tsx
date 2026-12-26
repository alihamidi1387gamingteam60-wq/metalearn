'use client';
import {useEffect,useState,type CSSProperties} from 'react';
import {useLocale} from '@/hooks/use-locale';
import {audioClock,usePodcastPlayer} from './PodcastPlayer';
import {loadWaveform,MAX_WAVEFORM_SECONDS} from './waveform';
import './podcast-player.css';

export function PublicPodcastPlayer({id,title}:{id:string;title:string}){
 const p=usePodcastPlayer(),{language}=useLocale(),fa=language==='fa',selected=p.track?.id===id;
 const [speedOpen,setSpeedOpen]=useState(false);
 const [peaks,setPeaks]=useState<number[]|null>(null),[waveState,setWaveState]=useState<'idle'|'loading'|'ready'|'unavailable'>('idle');
 useEffect(()=>{if(!selected||!p.duration)return;const controller=new AbortController();void Promise.resolve().then(async()=>{if(controller.signal.aborted)return;setPeaks(null);if(p.duration>MAX_WAVEFORM_SECONDS){setWaveState('unavailable');return}setWaveState('loading');try{const result=await loadWaveform(`/api/v1/podcasts/${encodeURIComponent(id)}/audio`,controller.signal);if(!controller.signal.aborted){setPeaks(result);setWaveState('ready')}}catch{if(!controller.signal.aborted)setWaveState('unavailable')}});return()=>controller.abort()},[id,selected,p.duration]);
 const duration=selected?p.duration:0,current=selected?p.current:0,percent=duration?current/duration*100:0;
 return <div className="public-podcast-player" role="group" aria-label={fa?`پخش ${title}`:`Play ${title}`}>
  <div className="public-podcast-player__wave" dir="ltr" style={{'--played':`${percent}%`} as CSSProperties}>
   {peaks&&waveState==='ready'?<div className="public-podcast-player__bars" aria-hidden="true">{peaks.map((v,i)=><span key={i} style={{height:`${Math.max(3,Math.min(100,v*100))}%`,background:i/peaks.length*100<percent?'var(--accent)':'var(--muted)'}} />)}</div>:<div className="public-podcast-player__fallback" aria-hidden="true" />}
   <input type="range" min="0" max={duration||0} value={Math.min(current,duration||0)} step="0.1" disabled={!duration} onChange={e=>p.seek(Number(e.target.value))} aria-label={fa?'موقعیت پخش':'Playback position'} aria-valuetext={fa?`${audioClock(current)} از ${audioClock(duration)}`:`${audioClock(current)} of ${audioClock(duration)}`} />
  </div>
  {selected&&waveState==='loading'&&<p className="public-podcast-player__hint" role="status">{fa?'در حال آماده‌سازی موج صوت…':'Preparing waveform…'}</p>}
  {selected&&waveState==='unavailable'&&<p className="public-podcast-player__hint">{fa?'نمایش موج برای این فایل در دسترس نیست؛ نوار جابه‌جایی فعال است.':'Waveform unavailable for this file; seeking is still available.'}</p>}
  <div className="public-podcast-player__controls" dir="ltr"><button className="public-podcast-player__play" type="button" onClick={()=>p.toggle({id,title})} aria-label={selected&&p.playing?(fa?'مکث':'Pause'):(fa?'پخش':'Play')}>{selected&&p.playing?'❚❚':'▶'}</button><button type="button" disabled={!duration} onClick={()=>p.seek(current-15)} aria-label={fa?'۱۵ ثانیه عقب':'Back 15 seconds'}>↶ ۱۵</button><button type="button" disabled={!duration} onClick={()=>p.seek(current+15)} aria-label={fa?'۱۵ ثانیه جلو':'Forward 15 seconds'}>↷ ۱۵</button><span>{audioClock(current)} / {duration?audioClock(duration):'--:--'}</span><div className="public-podcast-player__speed-wrap" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setSpeedOpen(false)}} onKeyDown={e=>{if(e.key==='Escape'){setSpeedOpen(false);e.currentTarget.querySelector<HTMLButtonElement>('.public-podcast-player__speed')?.focus()}}}><button type="button" className="public-podcast-player__speed" onClick={()=>setSpeedOpen(open=>!open)} aria-expanded={speedOpen} aria-haspopup="true" aria-label={fa?`سرعت پخش ${p.rate} برابر؛ تغییر سرعت`:`Playback speed ${p.rate}; change speed`}>{p.rate}</button>{speedOpen&&<div className="public-podcast-player__speed-menu" role="group" aria-label={fa?'گزینه‌های سرعت پخش':'Playback speed options'}>{[2,1.5,1.25,1,0.75,0.5,0.25].map(v=><button key={v} type="button" aria-pressed={p.rate===v} onClick={()=>{p.setRate(v);setSpeedOpen(false)}}>{v}</button>)}</div>}</div><button type="button" onClick={p.toggleMute} aria-label={p.muted?(fa?'وصل صدا':'Unmute'):(fa?'قطع صدا':'Mute')}>{p.muted?'🔇':'🔊'}</button><input type="range" min="0" max="1" step="0.05" value={p.muted?0:p.volume} onChange={e=>p.setVolume(Number(e.target.value))} aria-label={fa?'بلندی صدا':'Volume'} /></div>
 </div>
}
