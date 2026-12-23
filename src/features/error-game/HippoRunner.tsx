'use client';
import {useEffect,useRef,useState,type KeyboardEvent,type PointerEvent} from 'react';
import {useLocale} from '@/hooks/use-locale';
import {GROUND,PLAYER_X,RUNNER_HEIGHT,RUNNER_WIDTH,jumpRunner,newRunner,stepRunner} from './runner';
import type {RunnerState} from './runner';
import './hippo-runner.css';

const BEST_KEY='metalearn-error-hippo-best';
function readBest(){try{const value=Number(localStorage.getItem(BEST_KEY));return Number.isSafeInteger(value)&&value>=0&&value<=1_000_000?value:0}catch{return 0}}
type CharacterMode='rider'|'carried';
function draw(canvas:HTMLCanvasElement,game:RunnerState,mode:CharacterMode){
 const c=canvas.getContext('2d');if(!c)return;
 c.fillStyle='#161b19';c.fillRect(0,0,RUNNER_WIDTH,RUNNER_HEIGHT);
 c.fillStyle='#849a82';c.fillRect(0,GROUND,RUNNER_WIDTH,3);
 c.fillStyle='#455449';for(let i=0;i<14;i++){const x=((i*91-game.distance*.35)%RUNNER_WIDTH+RUNNER_WIDTH)%RUNNER_WIDTH;c.fillRect(x,GROUND+18+(i%3)*6,16,2)}
 for(const item of game.obstacles){const x=Math.round(item.x),y=GROUND-item.height;c.fillStyle='#82a56f';c.fillRect(x+6,y,item.width-12,item.height);c.fillRect(x,y+14,7,7);c.fillRect(x+item.width-7,y+8,7,8);c.fillStyle='#b0c997';c.fillRect(x+10,y+5,3,7)}
 // Original pixel drawing: hippo and its rider share the same jumping transform.
 const x=PLAYER_X,y=GROUND-Math.round(game.height);c.save();c.translate(x,y);c.imageSmoothingEnabled=false;
 const stride=game.height===0&&game.status==='playing'&&Math.floor(game.distance/35)%2===0;
 if(mode==='rider'){
 c.fillStyle='#6b7284';c.fillRect(3,-50,47,36);c.fillRect(12,-57,31,12);c.fillRect(36,-46,29,29);c.fillRect(45,-39,26,20);
 c.fillStyle='#858c9c';c.fillRect(8,-46,41,23);c.fillRect(42,-43,20,16);c.fillRect(50,-36,20,14);
 c.fillStyle='#555c6c';
 c.fillRect(8,stride?-14:-18,12,stride?14:18);c.fillRect(37,stride?-18:-14,12,stride?18:14);
 c.fillRect(40,-54,8,9);c.fillRect(64,-31,4,4);
 c.fillStyle='#e8dfca';c.fillRect(52,-40,4,4);c.fillStyle='#1b1e22';c.fillRect(54,-40,2,3);c.fillRect(58,-27,3,2);c.fillRect(66,-27,3,2);
 // Rider, deliberately distinct from the hippo silhouette.
 c.fillStyle='#e4bc91';c.fillRect(17,-85,12,12);c.fillStyle='#282b31';c.fillRect(16,-88,14,5);c.fillRect(15,-85,4,6);
 c.fillStyle='#e6bc50';c.fillRect(15,-73,17,15);c.fillRect(30,-70,11,4);c.fillStyle='#303846';c.fillRect(17,-58,7,7);c.fillRect(27,-58,10,5);
 }else{
  // The same hippo sits across the runner's shoulders; proportions stay inside the same hitbox.
  c.fillStyle='#555c6c';c.fillRect(9,-85,42,8);c.fillRect(8,-62,9,10);c.fillRect(35,-62,9,10);c.fillRect(40,-88,8,8);
  c.fillStyle='#6b7284';c.fillRect(5,-80,48,22);c.fillRect(36,-78,27,20);c.fillRect(47,-72,23,15);
  c.fillStyle='#858c9c';c.fillRect(10,-77,36,15);c.fillRect(43,-75,19,12);c.fillRect(51,-69,19,10);
  c.fillStyle='#e8dfca';c.fillRect(51,-74,4,4);c.fillStyle='#1b1e22';c.fillRect(53,-74,2,3);c.fillRect(59,-64,3,2);c.fillRect(66,-64,3,2);
  // Head, raised arms, torso and animated feet make the carrier legible in motion.
  c.fillStyle='#e4bc91';c.fillRect(23,-55,12,11);c.fillRect(12,-59,5,13);c.fillRect(42,-59,5,13);
  c.fillStyle='#282b31';c.fillRect(22,-58,14,5);c.fillStyle='#e6bc50';c.fillRect(19,-44,21,23);c.fillRect(14,-46,7,12);c.fillRect(39,-46,7,12);
  c.fillStyle='#303846';c.fillRect(20,stride?-21:-17,8,stride?21:17);c.fillRect(32,stride?-17:-21,8,stride?17:21);
 }
 c.restore();
}
export default function HippoRunner(){
 const {language}=useLocale(),fa=language==='fa';
 const [status,setStatus]=useState<RunnerState['status']>('ready'),[score,setScore]=useState(0),[best,setBest]=useState(readBest);
 const [mode,setMode]=useState<CharacterMode>('rider');
 const modeRef=useRef<CharacterMode>('rider');
 const game=useRef(newRunner()),canvas=useRef<HTMLCanvasElement>(null),board=useRef<HTMLDivElement>(null),statusRef=useRef(status);
 useEffect(()=>{statusRef.current=status},[status]);
 useEffect(()=>{if(canvas.current)draw(canvas.current,game.current,modeRef.current);board.current?.focus()},[]);
 useEffect(()=>{const hide=()=>{if(document.hidden&&statusRef.current==='playing'){game.current={...game.current,status:'paused'};setStatus('paused')}};document.addEventListener('visibilitychange',hide);return()=>document.removeEventListener('visibilitychange',hide)},[]);
 useEffect(()=>{
  if(status!=='playing')return;let frame=0,last:number|undefined;
  const loop=(time:number)=>{if(last===undefined)last=time;const previous=game.current,next=stepRunner(previous,(time-last)/1000);last=time;game.current=next;if(canvas.current)draw(canvas.current,next,modeRef.current);
   if(next.score!==previous.score){setScore(next.score);if(next.score>best){try{localStorage.setItem(BEST_KEY,String(next.score))}catch{}}}
   if(next.status==='over'){setBest(Math.max(best,next.score));setStatus('over');return}frame=requestAnimationFrame(loop)};
  frame=requestAnimationFrame(loop);return()=>cancelAnimationFrame(frame);
 },[status,best]);
 function start(){game.current={...newRunner(),status:'playing'};setScore(0);setStatus('playing');board.current?.focus({preventScroll:true})}
 function pause(){game.current={...game.current,status:'paused'};setStatus('paused')}
 function resume(){game.current={...game.current,status:'playing'};setStatus('playing');board.current?.focus({preventScroll:true})}
 function jump(){game.current=jumpRunner(game.current)}
 function toggleMode(){const next=modeRef.current==='rider'?'carried':'rider';modeRef.current=next;setMode(next);if(canvas.current)draw(canvas.current,game.current,next)}
 function onKey(event:KeyboardEvent<HTMLDivElement>){if(event.target!==board.current)return;if(event.key===' '||event.key==='ArrowUp'||event.key.toLowerCase()==='w'){event.preventDefault();if(event.repeat)return;if(status==='playing')jump();else if(status==='paused')resume();else start()}else if((event.key==='Escape'||event.key.toLowerCase()==='p')&&status==='playing'){event.preventDefault();pause()}}
 function onPointer(event:PointerEvent<HTMLDivElement>){if(status!=='playing'||event.button!==0||(event.target as Element).closest('button,a'))return;event.preventDefault();board.current?.focus({preventScroll:true});jump()}
 return <section className="hippo-runner" aria-labelledby="hippo-title">
  <div className="hippo-runner__info"><h2 id="hippo-title">{fa?'اسب‌آبی سوارکار':'Hippo rider'}</h2><p className="hippo-runner__challenge">{fa?'رسیدن به امتیاز ۱۱۹ غیر ممکن است!':'Reaching a score of 119 is impossible!'}</p><div><span>{fa?'امتیاز':'Score'}: {score}</span><span>{fa?'رکورد':'Best'}: {Math.max(best,score)}</span></div></div>
  <div className="hippo-runner__board" ref={board} tabIndex={0} onKeyDown={onKey} onPointerDown={onPointer} aria-label={fa?'بازی اسب‌آبی؛ فاصله یا جهت بالا برای پرش':'Hippo runner; press space or up to jump'}>
   <canvas ref={canvas} width={RUNNER_WIDTH} height={RUNNER_HEIGHT} aria-hidden="true" />
   {status!=='playing'&&<div className="hippo-runner__overlay"><strong>{status==='over'?(fa?'بازی تمام شد':'Game over'):status==='paused'?(fa?'مکث':'Paused'):(fa?'آماده‌ای؟':'Ready?')}</strong><button type="button" onClick={status==='paused'?resume:start}>{status==='paused'?(fa?'ادامه':'Resume'):status==='over'?(fa?'بازی دوباره':'Play again'):(fa?'شروع بازی':'Start game')}</button></div>}
  </div>
  <div className="hippo-runner__mode"><button type="button" aria-pressed={mode==='carried'} aria-label={fa?(mode==='carried'?'تعویض حالت؛ اسب‌آبی روی دوش آدمک':'تعویض حالت؛ آدمک سوار اسب‌آبی'):(mode==='carried'?'Switch mode; person carrying hippo':'Switch mode; person riding hippo')} onClick={event=>{toggleMode();if(event.detail>0)board.current?.focus({preventScroll:true})}}>{fa?'تعویض حالت':'Switch mode'}</button></div>
  <p className="hippo-runner__hint">{fa?'لمس صفحه یا فاصله و جهت بالا برای پرش':'Tap, press space or up to jump'}</p>
  {status==='playing'&&<div className="hippo-runner__actions"><button type="button" onClick={pause}>{fa?'مکث':'Pause'}</button><button type="button" onClick={()=>{jump();board.current?.focus({preventScroll:true})}}>{fa?'پرش':'Jump'}</button></div>}
  <p className="hippo-runner__sr" role="status">{status==='over'?`${fa?'بازی تمام شد، امتیاز':'Game over, score'} ${score}`:''}</p>
 </section>;
}
