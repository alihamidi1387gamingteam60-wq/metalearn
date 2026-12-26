'use client';
import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState,type ReactNode,type CSSProperties} from 'react';
import Link from 'next/link';
import {podcastHref} from '@/features/home-podcasts/podcast-display';
import {useLocale} from '@/hooks/use-locale';
import {SkipButton} from './SkipButton';
import {PlayIcon,TrackIcon} from './PlayIcon';
import './podcast-player.css';

type Track={id:string;title:string};
type Neighbors={previous:Track|null;next:Track|null};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function validNeighbor(value:unknown):value is Track|null {if(value===null)return true;if(typeof value!=='object'||value===null)return false;const v=value as Partial<Track>;return typeof v.id==='string'&&uuid.test(v.id)&&typeof v.title==='string'&&v.title.length<=200}
type Player={prepare:(track:Track)=>void;track:Track|null;playing:boolean;current:number;duration:number;volume:number;muted:boolean;rate:number;error:boolean;toggle:(track:Track)=>void;seek:(seconds:number)=>void;setVolume:(value:number)=>void;toggleMute:()=>void;setRate:(value:number)=>void;close:()=>void};
const Context=createContext<Player|null>(null);
export function usePodcastPlayer(){const value=useContext(Context);if(!value)throw Error('PodcastPlayerProvider missing');return value}
export const audioClock=(value:number)=>{const seconds=Number.isFinite(value)&&value>0?Math.floor(value):0;const h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=String(seconds%60).padStart(2,'0');return h?`${h}:${String(m).padStart(2,'0')}:${s}`:`${m}:${s}`};

export function PodcastPlayerProvider({children}:{children:ReactNode}){
 const audio=useRef<HTMLAudioElement>(null),selected=useRef<string|null>(null),operation=useRef(0);
 const [neighborResult,setNeighborResult]=useState<{track:Track;data:Neighbors|null;error:boolean}|null>(null),[neighborAttempt,setNeighborAttempt]=useState(0);
 const [track,setTrack]=useState<Track|null>(null),[playing,setPlaying]=useState(false),[current,setCurrent]=useState(0),[duration,setDuration]=useState(0),[volume,setVolumeState]=useState(1),[muted,setMuted]=useState(false),[rate,setRateState]=useState(1),[error,setError]=useState(false);
 const prepare=useCallback((next:Track)=>{const el=audio.current;if(!el)return;operation.current++;el.pause();setPlaying(false);setError(false);if(selected.current!==next.id){selected.current=next.id;setCurrent(0);setDuration(0);el.src=`/api/v1/podcasts/${encodeURIComponent(next.id)}/audio`}setTrack(current=>current?.id===next.id&&current.title===next.title?current:next)},[]);
 const toggle=useCallback((next:Track)=>{const el=audio.current;if(!el)return;const token=++operation.current;if(selected.current!==next.id){selected.current=next.id;setTrack(next);setCurrent(0);setDuration(0);setError(false);el.src=`/api/v1/podcasts/${encodeURIComponent(next.id)}/audio`;void el.play().catch(()=>{if(operation.current===token&&selected.current===next.id)setError(true)});return}if(el.paused){setError(false);void el.play().catch(()=>{if(operation.current===token&&selected.current===next.id)setError(true)})}else el.pause()},[]);
 const seek=useCallback((n:number)=>{const el=audio.current;if(el&&Number.isFinite(el.duration)&&el.duration>0&&Number.isFinite(n))el.currentTime=Math.max(0,Math.min(el.duration,n))},[]);
 const setVolume=useCallback((n:number)=>{const el=audio.current;if(el){el.volume=Math.max(0,Math.min(1,n));el.muted=false}},[]);
 const toggleMute=useCallback(()=>{if(audio.current)audio.current.muted=!audio.current.muted},[]);
 const setRate=useCallback((n:number)=>{if(audio.current)audio.current.playbackRate=n},[]);
 const close=useCallback(()=>{const el=audio.current;operation.current++;selected.current=null;if(el){el.pause();el.removeAttribute('src');el.load()}setTrack(null);setPlaying(false);setCurrent(0);setDuration(0);setError(false)},[]);
 useEffect(()=>{if(!track)return;const id=track.id,controller=new AbortController();void (async()=>{try{const response=await fetch(`/api/v1/podcasts/neighbors/${encodeURIComponent(id)}`,{credentials:'omit',cache:'no-store',signal:controller.signal});if(!response.ok)throw Error();const payload=await response.json(),data=payload?.data;if(!data||!validNeighbor(data.previous)||!validNeighbor(data.next)||(data.previous?.id===id)||(data.next?.id===id))throw Error();if(!controller.signal.aborted&&selected.current===id)setNeighborResult({track,data:{previous:data.previous,next:data.next},error:false})}catch{if(!controller.signal.aborted&&selected.current===id)setNeighborResult({track,data:null,error:true})}})();return()=>controller.abort()},[track,neighborAttempt]);
 useEffect(()=>{document.body.classList.toggle('has-persistent-podcast',!!track);return()=>document.body.classList.remove('has-persistent-podcast')},[track]);
 const value=useMemo(()=>({prepare,track,playing,current,duration,volume,muted,rate,error,toggle,seek,setVolume,toggleMute,setRate,close}),[prepare,track,playing,current,duration,volume,muted,rate,error,toggle,seek,setVolume,toggleMute,setRate,close]);
 return <Context.Provider value={value}>{children}<audio ref={audio} preload="metadata" data-audio-player="" className="persistent-podcast__audio" onPlay={e=>{document.querySelectorAll<HTMLAudioElement>('audio[data-audio-player]').forEach(other=>{if(other!==e.currentTarget&&!other.paused)other.pause()});setPlaying(true);setError(false)}} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)} onTimeUpdate={e=>setCurrent(e.currentTarget.currentTime)} onDurationChange={e=>setDuration(Number.isFinite(e.currentTarget.duration)?e.currentTarget.duration:0)} onError={()=>{if(selected.current)setError(true)}} onVolumeChange={e=>{setVolumeState(e.currentTarget.volume);setMuted(e.currentTarget.muted)}} onRateChange={e=>setRateState(e.currentTarget.playbackRate)} />{track&&<PersistentBar player={value} neighbors={neighborResult?.track===track?neighborResult.data:null} neighborError={neighborResult?.track===track&&neighborResult.error} retryNeighbors={()=>setNeighborAttempt(n=>n+1)} />}</Context.Provider>
}
function PersistentBar({player:p,neighbors,neighborError,retryNeighbors}:{player:Player;neighbors:Neighbors|null;neighborError:boolean;retryNeighbors:()=>void}){
 const {language}=useLocale(),fa=language==='fa';const [speedOpen,setSpeedOpen]=useState(false);if(!p.track)return null;
 return <aside className="persistent-podcast" aria-label={fa?'پخش‌کننده پادکست':'Podcast player'}>
 <button className="persistent-podcast__close" type="button" aria-label={fa?'بستن پخش‌کننده':'Close player'} onClick={p.close}>×</button>
 <div className="persistent-podcast__controls" dir="ltr">
  <button type="button" className="persistent-podcast__track-nav" aria-label={fa?'پادکست قبلی':'Previous podcast'} title={fa?'پادکست قبلی':'Previous podcast'} disabled={!neighbors?.previous} onClick={()=>{if(neighbors?.previous)p.toggle(neighbors.previous)}}><TrackIcon direction="previous" /></button>
  <SkipButton direction="back" disabled={!p.duration} onSkip={()=>p.seek(p.current-15)} />
  <button type="button" className="persistent-podcast__play" onClick={()=>p.toggle(p.track!)} aria-label={p.playing?(fa?'مکث':'Pause'):(fa?'پخش':'Play')}><PlayIcon playing={p.playing} /></button>
  <SkipButton direction="forward" disabled={!p.duration} onSkip={()=>p.seek(p.current+15)} />
  <button type="button" className="persistent-podcast__track-nav" aria-label={fa?'پادکست بعدی':'Next podcast'} title={fa?'پادکست بعدی':'Next podcast'} disabled={!neighbors?.next} onClick={()=>{if(neighbors?.next)p.toggle(neighbors.next)}}><TrackIcon direction="next" /></button>
  <span>{audioClock(p.current)}</span><input type="range" min="0" max={p.duration||0} step="0.1" value={Math.min(p.current,p.duration||0)} disabled={!p.duration} style={{'--range-progress':`${p.duration?Math.min(100,p.current/p.duration*100):0}%`} as CSSProperties} aria-label={fa?'موقعیت پخش':'Playback position'} onChange={e=>p.seek(Number(e.target.value))} /><span>{audioClock(p.duration)}</span>
  <div className="persistent-podcast__speed-wrap" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setSpeedOpen(false)}} onKeyDown={e=>{if(e.key==='Escape'){setSpeedOpen(false);e.currentTarget.querySelector<HTMLButtonElement>('.persistent-podcast__speed')?.focus()}}}>
   <button type="button" className="persistent-podcast__speed" onClick={()=>setSpeedOpen(open=>!open)} aria-expanded={speedOpen} aria-haspopup="true" aria-label={fa?`سرعت پخش ${p.rate} برابر؛ تغییر سرعت`:`Playback speed ${p.rate}; change speed`}>{p.rate}</button>
   {speedOpen&&<div className="persistent-podcast__speed-menu" role="group" aria-label={fa?'گزینه‌های سرعت پخش':'Playback speed options'}>{[2,1.5,1.25,1,0.75,0.5,0.25].map(v=><button key={v} type="button" aria-pressed={p.rate===v} onClick={()=>{p.setRate(v);setSpeedOpen(false)}}>{v}</button>)}</div>}
  </div>
  <button type="button" className="persistent-podcast__mute" onClick={p.toggleMute} aria-label={p.muted?(fa?'وصل صدا':'Unmute'):(fa?'قطع صدا':'Mute')}>{p.muted?'🔇':'🔊'}</button><input className="persistent-podcast__volume" type="range" min="0" max="1" step="0.05" value={p.muted?0:p.volume} style={{'--range-progress':`${p.muted?0:p.volume*100}%`} as CSSProperties} aria-label={fa?'بلندی صدا':'Volume'} onChange={e=>p.setVolume(Number(e.target.value))} />
 </div>
 <Link className="persistent-podcast__track" href={podcastHref(p.track.id)} aria-label={fa?`جزئیات ${p.track.title}`:`Details of ${p.track.title}`}><span dir="auto">{p.track.title}</span>{/* eslint-disable-next-line @next/next/no-img-element */}
 <img src={`/api/v1/podcasts/${encodeURIComponent(p.track.id)}/cover`} alt="" /></Link>
 {neighborError&&<p role="alert" className="persistent-podcast__neighbor-error">{fa?'دریافت پادکست قبلی و بعدی ممکن نشد.':'Could not load neighboring podcasts.'} <button type="button" onClick={retryNeighbors}>{fa?'تلاش دوباره':'Retry'}</button></p>}
 {p.error&&<p role="alert" className="persistent-podcast__error">{fa?'پخش ممکن نشد؛ دوباره تلاش کن.':'Playback failed; try again.'}</p>}
 </aside>}
