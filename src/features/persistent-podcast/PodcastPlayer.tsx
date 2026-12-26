'use client';
import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import Link from 'next/link';
import {podcastHref} from '@/features/home-podcasts/podcast-display';
import {useLocale} from '@/hooks/use-locale';
import {SkipButton} from './SkipButton';
import './podcast-player.css';

type Track={id:string;title:string};
type Player={track:Track|null;playing:boolean;current:number;duration:number;volume:number;muted:boolean;rate:number;error:boolean;toggle:(track:Track)=>void;seek:(seconds:number)=>void;setVolume:(value:number)=>void;toggleMute:()=>void;setRate:(value:number)=>void;close:()=>void};
const Context=createContext<Player|null>(null);
export function usePodcastPlayer(){const value=useContext(Context);if(!value)throw Error('PodcastPlayerProvider missing');return value}
export const audioClock=(value:number)=>{const seconds=Number.isFinite(value)&&value>0?Math.floor(value):0;const h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=String(seconds%60).padStart(2,'0');return h?`${h}:${String(m).padStart(2,'0')}:${s}`:`${m}:${s}`};

export function PodcastPlayerProvider({children}:{children:ReactNode}){
 const audio=useRef<HTMLAudioElement>(null),selected=useRef<string|null>(null);
 const [track,setTrack]=useState<Track|null>(null),[playing,setPlaying]=useState(false),[current,setCurrent]=useState(0),[duration,setDuration]=useState(0),[volume,setVolumeState]=useState(1),[muted,setMuted]=useState(false),[rate,setRateState]=useState(1),[error,setError]=useState(false);
 const toggle=useCallback((next:Track)=>{const el=audio.current;if(!el)return;if(selected.current!==next.id){selected.current=next.id;setTrack(next);setCurrent(0);setDuration(0);setError(false);el.src=`/api/v1/podcasts/${encodeURIComponent(next.id)}/audio`;void el.play().catch(()=>{if(selected.current===next.id)setError(true)});return}if(el.paused){setError(false);void el.play().catch(()=>{if(selected.current===next.id)setError(true)})}else el.pause()},[]);
 const seek=useCallback((n:number)=>{const el=audio.current;if(el&&Number.isFinite(el.duration)&&el.duration>0&&Number.isFinite(n))el.currentTime=Math.max(0,Math.min(el.duration,n))},[]);
 const setVolume=useCallback((n:number)=>{const el=audio.current;if(el){el.volume=Math.max(0,Math.min(1,n));el.muted=false}},[]);
 const toggleMute=useCallback(()=>{if(audio.current)audio.current.muted=!audio.current.muted},[]);
 const setRate=useCallback((n:number)=>{if(audio.current)audio.current.playbackRate=n},[]);
 const close=useCallback(()=>{const el=audio.current;selected.current=null;if(el){el.pause();el.removeAttribute('src');el.load()}setTrack(null);setPlaying(false);setCurrent(0);setDuration(0);setError(false)},[]);
 useEffect(()=>{document.body.classList.toggle('has-persistent-podcast',!!track);return()=>document.body.classList.remove('has-persistent-podcast')},[track]);
 const value=useMemo(()=>({track,playing,current,duration,volume,muted,rate,error,toggle,seek,setVolume,toggleMute,setRate,close}),[track,playing,current,duration,volume,muted,rate,error,toggle,seek,setVolume,toggleMute,setRate,close]);
 return <Context.Provider value={value}>{children}<audio ref={audio} preload="metadata" data-audio-player="" className="persistent-podcast__audio" onPlay={e=>{document.querySelectorAll<HTMLAudioElement>('audio[data-audio-player]').forEach(other=>{if(other!==e.currentTarget&&!other.paused)other.pause()});setPlaying(true);setError(false)}} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)} onTimeUpdate={e=>setCurrent(e.currentTarget.currentTime)} onDurationChange={e=>setDuration(Number.isFinite(e.currentTarget.duration)?e.currentTarget.duration:0)} onError={()=>{if(selected.current)setError(true)}} onVolumeChange={e=>{setVolumeState(e.currentTarget.volume);setMuted(e.currentTarget.muted)}} onRateChange={e=>setRateState(e.currentTarget.playbackRate)} />{track&&<PersistentBar player={value} />}</Context.Provider>
}
function PersistentBar({player:p}:{player:Player}){const {language}=useLocale(),fa=language==='fa';if(!p.track)return null;return <aside className="persistent-podcast" aria-label={fa?'پخش‌کننده پادکست':'Podcast player'}>
 <button className="persistent-podcast__close" type="button" aria-label={fa?'بستن پخش‌کننده':'Close player'} onClick={p.close}>×</button>
 <div className="persistent-podcast__controls" dir="ltr"><button type="button" className="persistent-podcast__play" onClick={()=>p.toggle(p.track!)} aria-label={p.playing?(fa?'مکث':'Pause'):(fa?'پخش':'Play')}>{p.playing?'❚❚':'▶'}</button><SkipButton direction="back" disabled={!p.duration} onSkip={()=>p.seek(p.current-15)} /><SkipButton direction="forward" disabled={!p.duration} onSkip={()=>p.seek(p.current+15)} /><span>{audioClock(p.current)}</span><input type="range" min="0" max={p.duration||0} step="0.1" value={Math.min(p.current,p.duration||0)} disabled={!p.duration} aria-label={fa?'موقعیت پخش':'Playback position'} onChange={e=>p.seek(Number(e.target.value))} /><span>{audioClock(p.duration)}</span><button type="button" className="persistent-podcast__mute" onClick={p.toggleMute} aria-label={p.muted?(fa?'وصل صدا':'Unmute'):(fa?'قطع صدا':'Mute')}>{p.muted?'🔇':'🔊'}</button><input className="persistent-podcast__volume" type="range" min="0" max="1" step="0.05" value={p.muted?0:p.volume} aria-label={fa?'بلندی صدا':'Volume'} onChange={e=>p.setVolume(Number(e.target.value))} /></div>
 <Link className="persistent-podcast__track" href={podcastHref(p.track.id)} aria-label={fa?`جزئیات ${p.track.title}`:`Details of ${p.track.title}`}><span dir="auto">{p.track.title}</span>{/* eslint-disable-next-line @next/next/no-img-element */}
 <img src={`/api/v1/podcasts/${encodeURIComponent(p.track.id)}/cover`} alt="" /></Link>
 {p.error&&<p role="alert" className="persistent-podcast__error">{fa?'پخش ممکن نشد؛ دوباره تلاش کن.':'Playback failed; try again.'}</p>}
 </aside>}
