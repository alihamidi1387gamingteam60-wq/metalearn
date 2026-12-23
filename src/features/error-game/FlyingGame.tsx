'use client';
import {useEffect,useRef,useState,type KeyboardEvent,type PointerEvent} from 'react';
import {useLocale} from '@/hooks/use-locale';
import {FLIER_HEIGHT,FLIER_WIDTH,FLIER_X,GAP_HEIGHT,flapFlier,newFlier,stepFlier} from './flier';
import type {FlierState} from './flier';
import './flying-game.css';

type Mode='potato'|'zebra';
const BEST_KEY='metalearn-error-flier-best';
function readBest(){try{const value=Number(localStorage.getItem(BEST_KEY));return Number.isSafeInteger(value)&&value>=0&&value<=1_000_000?value:0}catch{return 0}}
function draw(canvas:HTMLCanvasElement,game:FlierState,mode:Mode){
 const c=canvas.getContext('2d');if(!c)return;
 c.fillStyle='#172125';c.fillRect(0,0,FLIER_WIDTH,FLIER_HEIGHT);
 c.fillStyle='#26383b';for(const [x,y] of [[35,80],[250,110],[180,430],[40,360]]){c.fillRect(x,y,34,4);c.fillRect(x+8,y-5,18,5)}
 for(const gate of game.gates){const x=Math.round(gate.x),top=Math.round(gate.gapY-GAP_HEIGHT/2),bottom=Math.round(gate.gapY+GAP_HEIGHT/2);c.fillStyle='#739775';c.fillRect(x,0,52,top);c.fillRect(x,bottom,52,FLIER_HEIGHT-bottom);c.fillStyle='#9abc98';c.fillRect(x-4,top-14,60,14);c.fillRect(x-4,bottom,60,14);c.fillStyle='#4e7159';c.fillRect(x+7,0,5,top-14);c.fillRect(x+7,bottom+14,5,FLIER_HEIGHT-bottom-14)}
 c.save();c.translate(FLIER_X,Math.round(game.y));
 if(mode==='potato'){
  // Original superhero potato: cape moves with the character, no external sprites.
  c.fillStyle='#d45b56';c.beginPath();c.moveTo(-7,-8);c.lineTo(-29,-3);c.lineTo(-26,15);c.lineTo(-6,9);c.closePath();c.fill();
  c.fillStyle='#d7aa64';c.beginPath();c.ellipse(0,0,16,20,-.12,0,Math.PI*2);c.fill();
  c.fillStyle='#f2d89b';c.fillRect(-7,-10,6,4);c.fillStyle='#503d35';c.fillRect(3,-5,3,4);c.fillRect(10,-4,3,4);c.fillRect(6,5,6,2);
  c.fillStyle='#e8bc4c';c.fillRect(-8,-17,15,4);
 }else{
  // Flying zebra, drawn in the same collision footprint as the potato.
  c.fillStyle='#d4e6e7';c.beginPath();c.ellipse(-9,-8,12,7,-.5,0,Math.PI*2);c.fill();
  c.fillStyle='#f3f0e8';c.beginPath();c.ellipse(-2,2,17,12,0,0,Math.PI*2);c.fill();c.fillRect(8,-14,12,17);c.fillRect(15,-9,10,9);
  c.fillStyle='#343a3d';c.fillRect(-10,-9,3,20);c.fillRect(-3,-10,3,23);c.fillRect(4,-8,3,19);c.fillRect(8,-15,4,5);c.fillRect(16,-15,3,6);c.fillRect(19,-7,2,3);c.fillRect(-14,11,4,5);c.fillRect(5,11,4,5);
  c.fillStyle='#b9d0d1';c.fillRect(-22,-5,12,4);c.fillRect(-20,-9,9,4);
 }
 c.restore();
}
export default function FlyingGame(){
 const {language}=useLocale(),fa=language==='fa';
 const [status,setStatus]=useState<FlierState['status']>('ready'),[score,setScore]=useState(0),[best,setBest]=useState(readBest),[mode,setMode]=useState<Mode>('potato');
 const modeRef=useRef<Mode>('potato'),game=useRef(newFlier()),canvas=useRef<HTMLCanvasElement>(null),board=useRef<HTMLDivElement>(null),statusRef=useRef(status);
 useEffect(()=>{statusRef.current=status},[status]);
 useEffect(()=>{if(canvas.current)draw(canvas.current,game.current,modeRef.current);board.current?.focus()},[]);
 useEffect(()=>{const hide=()=>{if(document.hidden&&statusRef.current==='playing'){game.current={...game.current,status:'paused'};setStatus('paused')}};document.addEventListener('visibilitychange',hide);return()=>document.removeEventListener('visibilitychange',hide)},[]);
 useEffect(()=>{
  if(status!=='playing')return;let frame=0,last:number|undefined;
  const loop=(time:number)=>{if(last===undefined)last=time;const previous=game.current,next=stepFlier(previous,(time-last)/1000);last=time;game.current=next;if(canvas.current)draw(canvas.current,next,modeRef.current);
   if(next.score!==previous.score){setScore(next.score);if(next.score>best){try{localStorage.setItem(BEST_KEY,String(next.score))}catch{}}}
   if(next.status==='over'){setBest(Math.max(best,next.score));setStatus('over');return}frame=requestAnimationFrame(loop)};
  frame=requestAnimationFrame(loop);return()=>cancelAnimationFrame(frame);
 },[status,best]);
 function start(){game.current=flapFlier({...newFlier(),status:'playing'});setScore(0);setStatus('playing');board.current?.focus({preventScroll:true})}
 function pause(){game.current={...game.current,status:'paused'};setStatus('paused')}
 function resume(){game.current={...game.current,status:'playing'};setStatus('playing');board.current?.focus({preventScroll:true})}
 function flap(){game.current=flapFlier(game.current)}
 function toggle(){const next=modeRef.current==='potato'?'zebra':'potato';modeRef.current=next;setMode(next);if(canvas.current)draw(canvas.current,game.current,next)}
 function key(event:KeyboardEvent<HTMLDivElement>){if(event.target!==board.current)return;if(event.key===' '||event.key==='ArrowUp'||event.key.toLowerCase()==='w'){event.preventDefault();if(event.repeat)return;if(status==='playing')flap();else if(status==='paused')resume();else start()}else if((event.key==='Escape'||event.key.toLowerCase()==='p')&&status==='playing'){event.preventDefault();pause()}}
 function pointer(event:PointerEvent<HTMLDivElement>){if(status!=='playing'||event.button!==0||(event.target as Element).closest('button,a'))return;event.preventDefault();board.current?.focus({preventScroll:true});flap()}
 return <section className="flying-game" aria-labelledby="flying-title">
  <div className="flying-game__board" ref={board} tabIndex={0} onKeyDown={key} onPointerDown={pointer} aria-label={fa?'بازی پرواز؛ لمس یا کلید فاصله برای بالا رفتن':'Flying game; tap or press space to flap'}>
   <canvas ref={canvas} width={FLIER_WIDTH} height={FLIER_HEIGHT} aria-hidden="true" />
   {status!=='playing'&&<div className="flying-game__overlay"><strong>{status==='over'?(fa?'بازی تمام شد':'Game over'):status==='paused'?(fa?'مکث':'Paused'):(fa?'آمادهٔ پروازی؟':'Ready to fly?')}</strong><button type="button" onClick={status==='paused'?resume:start}>{status==='paused'?(fa?'ادامه':'Resume'):status==='over'?(fa?'بازی دوباره':'Play again'):(fa?'شروع بازی':'Start game')}</button></div>}
  </div>
  <div className="flying-game__info"><h2 id="flying-title">{fa?'پرواز یک قهرمان':'A hero’s flight'}</h2><p className="flying-game__challenge">{fa?'رسیدن به مرحله ۱۹۸ غیر ممکنه!':'Reaching stage 198 is impossible!'}</p><div><span>{fa?'امتیاز':'Score'}: {score}</span><span>{fa?'رکورد':'Best'}: {Math.max(best,score)}</span></div></div>
  <div className="flying-game__mode"><button type="button" aria-pressed={mode==='zebra'} aria-label={fa?(mode==='zebra'?'تعویض حالت؛ گورخر پرنده':'تعویض حالت؛ سیب‌زمینی شنل‌پوش'):(mode==='zebra'?'Switch mode; flying zebra':'Switch mode; caped potato')} onClick={event=>{toggle();if(event.detail>0)board.current?.focus({preventScroll:true})}}>{fa?'تعویض حالت':'Switch mode'}</button></div>
  <p className="flying-game__hint">{fa?'لمس صفحه یا فاصله برای پرواز':'Tap or press space to fly'}</p>
  {status==='playing'&&<div className="flying-game__actions"><button type="button" onClick={pause}>{fa?'مکث':'Pause'}</button><button type="button" onClick={()=>{flap();board.current?.focus({preventScroll:true})}}>{fa?'پرواز':'Flap'}</button></div>}
  <p className="flying-game__sr" role="status">{status==='over'?`${fa?'بازی تمام شد، امتیاز':'Game over, score'} ${score}`:''}</p>
 </section>;
}
