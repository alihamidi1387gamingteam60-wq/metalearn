'use client';
import {useRef,useState,useSyncExternalStore,type CSSProperties} from 'react';
import {useLocale} from '@/hooks/use-locale';
import './audio-player.css';

const subscribe=()=>()=>{};
const clock=(value:number)=>{const s=Number.isFinite(value)&&value>0?Math.floor(value):0;const h=Math.floor(s/3600),m=Math.floor(s%3600/60),sec=String(s%60).padStart(2,'0');return h?`${h}:${String(m).padStart(2,'0')}:${sec}`:`${m}:${sec}`};
type Props={src:string;label:string;className?:string;preload?:'none'|'metadata'|'auto';variant?:'compact'|'wide'};
const bars=[12,20,16,25,17,29,20,34,24,38,28,32,22,36,25,30,18,26,16,23,13];
const speeds=[0.25,0.5,0.75,1,1.25,1.5,2];
/** Shared native-media-backed player; state and seeking always come from the real media element. */
export function AudioPlayer({src,label,className='',preload='metadata',variant='compact'}:Props) {
  const {language}=useLocale(),fa=language==='fa',ready=useSyncExternalStore(subscribe,()=>true,()=>false);
  const audio=useRef<HTMLAudioElement>(null),scrubbing=useRef(false);
  const [playing,setPlaying]=useState(false),[current,setCurrent]=useState(0),[duration,setDuration]=useState(0),[volume,setVolume]=useState(1),[muted,setMuted]=useState(false),[rate,setRate]=useState(1),[speedOpen,setSpeedOpen]=useState(false),[error,setError]=useState(false);
  function syncDuration(){const d=audio.current?.duration;setDuration(d&&Number.isFinite(d)?d:0)}
  function seek(value:number){const el=audio.current;if(!el||!Number.isFinite(el.duration)||el.duration<=0)return;const next=Math.max(0,Math.min(el.duration,value));el.currentTime=next;setCurrent(next)}
  async function toggle(){const el=audio.current;if(!el)return;if(el.paused){try{if(el.error)el.load();setError(false);await el.play()}catch{setError(true)}}else el.pause()}
  const percent=duration>0?Math.min(100,current/duration*100):0;
  return <div className={`audio-player audio-player--${variant}${playing?' is-playing':''} ${className}`} role="group" aria-label={label}>
    <audio ref={audio} src={src} preload={preload} controls={!ready} data-audio-player="" onLoadedMetadata={syncDuration} onDurationChange={syncDuration} onTimeUpdate={e=>{if(!scrubbing.current)setCurrent(e.currentTarget.currentTime)}} onSeeked={e=>setCurrent(e.currentTarget.currentTime)} onPlay={e=>{document.querySelectorAll<HTMLAudioElement>('audio[data-audio-player]').forEach(player=>{if(player!==e.currentTarget&&!player.paused)player.pause()});setPlaying(true);setError(false)}} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)} onError={()=>setError(true)} onVolumeChange={e=>{setVolume(e.currentTarget.volume);setMuted(e.currentTarget.muted)}} onRateChange={e=>setRate(e.currentTarget.playbackRate)} />
    {ready&&<>
      {variant==='wide'&&<div className="audio-player__wave" aria-hidden="true">{bars.map((height,index)=><span key={index} style={{'--wave-height':`${height}px`,'--wave-delay':`${(index%7)*-0.11}s`} as CSSProperties} />)}</div>}
      <div className="audio-player__controls" dir="ltr">
      <div className="audio-player__transport" dir="ltr">
        <button type="button" className="audio-player__skip" aria-label={fa?'۱۵ ثانیه عقب':'Back 15 seconds'} title={fa?'۱۵ ثانیه عقب':'Back 15 seconds'} disabled={!duration} onClick={()=>seek((audio.current?.currentTime??0)-15)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8V4L2 7l3 3V8a8 8 0 1 1-1 8"/><text x="8" y="16">15</text></svg></button>
        <button type="button" className="audio-player__play" onClick={()=>void toggle()} aria-label={playing?(fa?'مکث':'Pause'):(fa?'پخش':'Play')}><svg viewBox="0 0 24 24" aria-hidden="true">{playing?<path d="M8 5h3v14H8zm5 0h3v14h-3z"/>:<path d="M8 4v16l12-8z"/>}</svg></button>
        <button type="button" className="audio-player__skip" aria-label={fa?'۱۵ ثانیه جلو':'Forward 15 seconds'} title={fa?'۱۵ ثانیه جلو':'Forward 15 seconds'} disabled={!duration} onClick={()=>seek((audio.current?.currentTime??0)+15)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 8V4l3 3-3 3V8a8 8 0 1 0 1 8"/><text x="8" y="16">15</text></svg></button>
      </div>
      <div className="audio-player__timeline" dir="ltr"><span aria-hidden="true">{clock(current)}</span><input type="range" min="0" max={duration||0} step="0.1" value={Math.min(current,duration||0)} disabled={!duration} aria-label={fa?'موقعیت پخش':'Playback position'} aria-valuetext={fa?`${clock(current)} از ${clock(duration)}`:`${clock(current)} of ${clock(duration)}`} style={{'--audio-progress':`${percent}%`} as CSSProperties} onPointerDown={()=>{scrubbing.current=true}} onPointerUp={()=>{scrubbing.current=false}} onPointerCancel={()=>{scrubbing.current=false}} onChange={e=>seek(Number(e.currentTarget.value))} /><span aria-hidden="true">{duration?(variant==='wide'?`−${clock(Math.max(0,duration-current))}`:clock(duration)):'--:--'}</span></div>
      {variant==='wide'&&<div className="audio-player__speed-wrap" onMouseEnter={()=>setSpeedOpen(true)} onMouseLeave={()=>setSpeedOpen(false)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setSpeedOpen(false)}} onKeyDown={e=>{if(e.key==='Escape'){setSpeedOpen(false);e.currentTarget.querySelector<HTMLButtonElement>('.audio-player__speed')?.focus()}}}>
        <button type="button" className="audio-player__speed" onClick={()=>setSpeedOpen(open=>!open)} aria-expanded={speedOpen} aria-haspopup="true" aria-label={fa?`سرعت پخش ${rate} برابر؛ تغییر سرعت`:`Playback speed ${rate} times; change speed`}>{rate}×</button>
        {speedOpen&&<div className="audio-player__speed-menu" role="group" aria-label={fa?'گزینه‌های سرعت پخش':'Playback speed options'}>{speeds.map(speed=><button type="button" key={speed} className={rate===speed?'is-selected':''} aria-pressed={rate===speed} onClick={()=>{if(audio.current)audio.current.playbackRate=speed;setSpeedOpen(false)}}>{speed}×</button>)}</div>}
      </div>}
      <div className="audio-player__volume" dir="ltr"><button type="button" onClick={()=>{if(audio.current)audio.current.muted=!audio.current.muted}} aria-label={muted?(fa?'وصل صدا':'Unmute'):(fa?'قطع صدا':'Mute')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h4l5 4V6L8 10z"/>{muted?<path d="m17 10 4 4m0-4-4 4"/>:<path d="M16 9a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10"/>}</svg></button><input type="range" min="0" max="1" step="0.05" value={muted?0:volume} aria-label={fa?'بلندی صدا':'Volume'} aria-valuetext={`${Math.round((muted?0:volume)*100)}%`} onChange={e=>{const el=audio.current;if(el){el.volume=Number(e.currentTarget.value);el.muted=false}}} /></div>
      </div>
      {error&&<p role="alert" className="audio-player__error">{fa?'پخش صوت ممکن نشد. دوباره تلاش کن.':'Audio playback failed. Please try again.'}</p>}
    </>}
  </div>;
}
