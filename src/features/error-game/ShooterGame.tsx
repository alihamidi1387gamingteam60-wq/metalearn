'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useLocale } from '@/hooks/use-locale';
import { HEIGHT, WIDTH, newShooter, stepShooter, type ShooterInput, type ShooterState } from './shooter';
import './shooter.css';

const storageKey = 'metalearn-error-shooter-best';
const blankInput = (): ShooterInput => ({ left: false, right: false, fire: false });
function storedBest() {
  try { const value = Number(localStorage.getItem(storageKey)); return Number.isSafeInteger(value) && value >= 0 && value <= 1_000_000 ? value : 0; } catch { return 0; }
}
function draw(canvas: HTMLCanvasElement, game: ShooterState) {
  const ctx = canvas.getContext('2d'); if (!ctx) return;
  ctx.fillStyle = '#100e1c'; ctx.fillRect(0, 0, WIDTH, HEIGHT);
  // Fixed decorative stars: no background animation or external images.
  ctx.fillStyle = '#777891';
  for (let i = 0; i < 28; i++) ctx.fillRect((i * 173 + 37) % WIDTH, (i * 197 + 29) % HEIGHT, 2, 2);
  ctx.fillStyle = '#fa7167';
  for (const enemy of game.enemies) {
    ctx.fillRect(enemy.x - 14, enemy.y - 8, 28, 14); ctx.fillRect(enemy.x - 18, enemy.y - 3, 36, 5);
    ctx.fillStyle = '#100e1c'; ctx.fillRect(enemy.x - 8, enemy.y - 5, 4, 4); ctx.fillRect(enemy.x + 4, enemy.y - 5, 4, 4); ctx.fillStyle = '#fa7167';
  }
  ctx.fillStyle = '#ffe163'; for (const shot of game.shots) ctx.fillRect(shot.x - 2, shot.y - 8, 4, 12);
  ctx.fillStyle = '#e3f5ff'; ctx.fillRect(game.x - 5, HEIGHT - 64, 10, 25); ctx.fillRect(game.x - 17, HEIGHT - 51, 34, 10);
  ctx.fillStyle = '#7ba8ff'; ctx.fillRect(game.x - 4, HEIGHT - 57, 8, 8);
}

export default function ShooterGame() {
  const { language } = useLocale(), fa = language === 'fa';
  const [status, setStatus] = useState<'ready' | 'playing' | 'paused' | 'over'>('ready');
  const [score, setScore] = useState(0), [lives, setLives] = useState(3), [wave, setWave] = useState(1), [best, setBest] = useState(storedBest);
  const game = useRef<ShooterState>(newShooter()), input = useRef<ShooterInput>(blankInput());
  const canvas = useRef<HTMLCanvasElement>(null), board = useRef<HTMLDivElement>(null);
  const activePointer = useRef<number | null>(null);
  const statusRef = useRef(status);
  useEffect(() => { statusRef.current = status; }, [status]);
  useEffect(() => { if (canvas.current) draw(canvas.current, game.current); board.current?.focus(); }, []);
  useEffect(() => {
    const pauseOnHidden = () => {
      if (document.hidden && statusRef.current === 'playing') { input.current = blankInput(); activePointer.current = null; setStatus('paused'); }
    };
    document.addEventListener('visibilitychange', pauseOnHidden);
    return () => document.removeEventListener('visibilitychange', pauseOnHidden);
  }, []);
  useEffect(() => {
    if (status !== 'playing') return;
    game.current.status = 'playing';
    let frame = 0, last = 0;
    const loop = (time: number) => {
      if (!last) last = time;
      const previous = game.current;
      const next = stepShooter(previous, input.current, (time - last) / 1000); last = time; game.current = next;
      if (canvas.current) draw(canvas.current, next);
      if (next.score !== previous.score) { setScore(next.score); if (next.score > best) { try { localStorage.setItem(storageKey, String(next.score)); } catch { /* Optional storage. */ } } }
      if (next.lives !== previous.lives) setLives(next.lives);
      if (next.wave !== previous.wave) setWave(next.wave);
      if (next.status === 'over') { setBest(Math.max(best, next.score)); input.current = blankInput(); setStatus('over'); return; }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [status, best]);
  function start() { game.current = newShooter(); activePointer.current = null; input.current = blankInput(); setScore(0); setLives(3); setWave(1); setStatus('playing'); board.current?.focus(); }
  function pause() { input.current = blankInput(); activePointer.current = null; setStatus('paused'); }
  function resume() { setStatus('playing'); board.current?.focus(); }
  function key(event: KeyboardEvent<HTMLDivElement>, pressed: boolean) {
    if (event.target !== board.current) return;
    const key = event.key.toLowerCase();
    if (key === 'arrowleft' || key === 'a') { delete input.current.targetX; input.current.left = pressed; }
    else if (key === 'arrowright' || key === 'd') { delete input.current.targetX; input.current.right = pressed; }
    else if (key === ' ') { input.current.fire = pressed; }
    else if (pressed && (key === 'p' || key === 'escape') && status === 'playing') { event.preventDefault(); pause(); return; }
    else return;
    event.preventDefault();
  }
  function press(event: PointerEvent<HTMLButtonElement>, key: 'left' | 'right' | 'fire', value: boolean) {
    event.preventDefault(); if (key !== 'fire') delete input.current.targetX; input.current[key] = value;
    if (value) event.currentTarget.setPointerCapture(event.pointerId);
  }
  function updatePointer(event: PointerEvent<HTMLElement>) {
    const rect = board.current?.getBoundingClientRect();
    if (rect && rect.width > 0) input.current.targetX = (event.clientX - rect.left) / rect.width * WIDTH;
  }
  function pointerDown(event: PointerEvent<HTMLElement>) {
    if (status !== 'playing' || !['touch', 'mouse', 'pen'].includes(event.pointerType) || event.button !== 0 || activePointer.current !== null || (event.target as Element).closest('button, select, a')) return;
    event.preventDefault();
    board.current?.focus({ preventScroll: true });
    activePointer.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    updatePointer(event);
    input.current.fire = true;
  }
  function pointerMove(event: PointerEvent<HTMLElement>) {
    if (status !== 'playing') return;
    if (event.pointerId === activePointer.current) { event.preventDefault(); updatePointer(event); return; }
    if (event.pointerType === 'mouse' && activePointer.current === null && !(event.target as Element).closest('button, select, a')) updatePointer(event);
  }
  function pointerEnd(event: PointerEvent<HTMLElement>) {
    if (event.pointerId !== activePointer.current) return;
    activePointer.current = null;
    input.current.fire = false;
    delete input.current.targetX;
  }
  return <section className="shooter" aria-labelledby="shooter-title" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerEnd} onPointerCancel={pointerEnd} onLostPointerCapture={pointerEnd} onPointerLeave={event => { if (event.pointerType === 'mouse' && activePointer.current === null) delete input.current.targetX; }}>
    <div className="shooter__board" ref={board} tabIndex={0} onKeyDown={event => key(event, true)} onKeyUp={event => key(event, false)} onBlur={() => { input.current = blankInput(); }} aria-label={fa ? 'صفحه بازی سفینه؛ جهت چپ و راست برای حرکت و فاصله برای شلیک' : 'Space game: left and right arrows to move, space to shoot'}>
      <canvas ref={canvas} width={WIDTH} height={HEIGHT} aria-hidden="true" />
      {status !== 'playing' && <div className="shooter__overlay"><strong>{status === 'over' ? (fa ? 'بازی تمام شد' : 'Game over') : status === 'paused' ? (fa ? 'مکث' : 'Paused') : (fa ? 'آماده‌ای؟' : 'Ready?')}</strong><button type="button" onClick={status === 'paused' ? resume : start}>{status === 'paused' ? (fa ? 'ادامه' : 'Resume') : status === 'over' ? (fa ? 'بازی دوباره' : 'Play again') : (fa ? 'شروع بازی' : 'Start game')}</button></div>}
    </div>
    <div className="shooter__info"><h2 id="shooter-title">{fa ? 'نبرد فضایی' : 'Space battle'}</h2><p className="shooter__challenge">{fa ? 'رسیدن به مرحله ۴۶ غیر ممکن است!' : 'Reaching wave 46 is impossible!'}</p><div className="shooter__stats"><span>{fa ? 'امتیاز' : 'Score'}: {score}</span><span>{fa ? 'رکورد' : 'Best'}: {Math.max(best, score)}</span><span>{fa ? 'جان' : 'Lives'}: {lives}</span><span>{fa ? 'مرحله' : 'Wave'}: {wave}</span></div></div>
    <p className="shooter__hint">{fa ? 'حرکت ماوس، کلیک برای شلیک؛ یا لمس و کشیدن' : 'Move mouse, hold click to fire; or touch and drag'}</p>
    <p className="shooter__sr" role="status">{status === 'over' ? `${fa ? 'بازی تمام شد، امتیاز' : 'Game over, score'} ${score}` : ''}</p>
    {status === 'playing' && <div className="shooter__pause"><button type="button" onClick={pause}>{fa ? 'مکث' : 'Pause'}</button></div>}
    <div className="shooter__controls" dir="ltr">
      {(['left', 'right', 'fire'] as const).map(keyName => <button key={keyName} type="button" aria-label={keyName === 'left' ? (fa ? 'حرکت به چپ' : 'Move left') : keyName === 'right' ? (fa ? 'حرکت به راست' : 'Move right') : (fa ? 'شلیک' : 'Fire')} onKeyDown={event => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); input.current[keyName] = true; } }} onKeyUp={event => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); input.current[keyName] = false; } }} onBlur={() => { input.current[keyName] = false; }} onPointerDown={event => press(event, keyName, true)} onPointerUp={event => press(event, keyName, false)} onPointerCancel={event => press(event, keyName, false)} onLostPointerCapture={() => { input.current[keyName] = false; }}>{keyName === 'left' ? '←' : keyName === 'right' ? '→' : (fa ? 'شلیک' : 'Fire')}</button>)}
    </div>
  </section>;
}
