'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type TouchEvent } from 'react';
import { THEME_CHANGE_EVENT } from '@/lib/events';
import { useLocale } from '@/hooks/use-locale';
import { BOARD_SIZE, initialGame, tick, turn, type Direction, type SnakeState } from './snake';
import './snake-game.css';

type Difficulty = 'easy' | 'medium' | 'hard';
const speeds: Record<Difficulty, number> = { easy: 160, medium: 110, hard: 70 };
const storageKey = 'metalearn-error-snake-best';
const keys: Record<string, Direction> = { arrowup: 'up', w: 'up', arrowright: 'right', d: 'right', arrowdown: 'down', s: 'down', arrowleft: 'left', a: 'left' };

function draw(canvas: HTMLCanvasElement, game: SnakeState) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const cell = 30, width = canvas.width, height = canvas.height;
  ctx.fillStyle = '#11130f'; ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = 'rgba(255,255,255,.045)'; ctx.lineWidth = 1;
  for (let n = 1; n < game.columns; n++) { ctx.beginPath(); ctx.moveTo(n * cell, 0); ctx.lineTo(n * cell, height); ctx.stroke(); }
  for (let n = 1; n < game.rows; n++) { ctx.beginPath(); ctx.moveTo(0, n * cell); ctx.lineTo(width, n * cell); ctx.stroke(); }
  if (game.food) {
    ctx.fillStyle = '#ff7c6e'; ctx.beginPath(); ctx.arc((game.food.x + .5) * cell, (game.food.y + .5) * cell, cell * .27, 0, Math.PI * 2); ctx.fill();
  }
  const accent = getComputedStyle(canvas).getPropertyValue('--accent').trim() || '#f5df43';
  game.snake.forEach((point, index) => {
    ctx.globalAlpha = index === 0 ? 1 : .78; ctx.fillStyle = accent;
    ctx.beginPath(); ctx.roundRect(point.x * cell + 2, point.y * cell + 2, cell - 4, cell - 4, cell * .23); ctx.fill();
  });
  ctx.globalAlpha = 1;
  const head = game.snake[0], direction = game.direction;
  const dx = direction === 'left' ? -1 : direction === 'right' ? 1 : 0;
  const dy = direction === 'up' ? -1 : direction === 'down' ? 1 : 0;
  ctx.fillStyle = '#161810';
  for (const offset of [-1, 1]) {
    ctx.beginPath(); ctx.arc((head.x + .5 + dx * .18 - dy * .16 * offset) * cell, (head.y + .5 + dy * .18 + dx * .16 * offset) * cell, cell * .055, 0, Math.PI * 2); ctx.fill();
  }
}

function storedBest(): number {
  if (typeof window === 'undefined') return 0;
  try { const value = Number(localStorage.getItem(storageKey)); return Number.isSafeInteger(value) && value > 0 && value <= 1000000 ? value : 0; } catch { return 0; }
}

function dimensions(fullScreen: boolean) {
  if (!fullScreen || typeof window === 'undefined') return [BOARD_SIZE, BOARD_SIZE] as const;
  return [Math.max(8, Math.round(window.innerWidth / 30)), Math.max(8, Math.round(window.innerHeight / 30))] as const;
}

export default function SnakeGame({ fullScreen = false, autoStart = false }: { fullScreen?: boolean; autoStart?: boolean }) {
  const { language } = useLocale(), fa = language === 'fa';
  const [game, setGame] = useState<SnakeState>(() => ({ ...initialGame(...dimensions(fullScreen)), status: autoStart ? 'playing' as const : 'ready' as const })), [difficulty, setDifficulty] = useState<Difficulty>('medium'), [best, setBest] = useState(storedBest);
  const [visible, setVisible] = useState(true), [tabVisible, setTabVisible] = useState(true);
  const boardRef = useRef<HTMLDivElement>(null), canvasRef = useRef<HTMLCanvasElement>(null);
  const scoreRef = useRef(0);
  useEffect(() => { scoreRef.current = Math.max(best, game.score); }, [best, game.score]);
  const touchRef = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => { if (autoStart) boardRef.current?.focus(); }, [autoStart]);

  useEffect(() => {
    if (!fullScreen) return;
    let timer = 0;
    const resize = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const [columns, rows] = dimensions(true);
        setBest(scoreRef.current);
        setGame(current => current.columns === columns && current.rows === rows ? current : initialGame(columns, rows));
      }, 200);
    };
    window.addEventListener('resize', resize);
    return () => { window.removeEventListener('resize', resize); window.clearTimeout(timer); };
  }, [fullScreen]);
  useEffect(() => {
    if (game.score <= best) return;
    try { localStorage.setItem(storageKey, String(game.score)); } catch { /* The game still works without storage. */ }
  }, [game.score, best]);
  useEffect(() => {
    const redraw = () => { if (canvasRef.current) draw(canvasRef.current, game); };
    redraw(); document.addEventListener(THEME_CHANGE_EVENT, redraw);
    return () => document.removeEventListener(THEME_CHANGE_EVENT, redraw);
  }, [game]);
  useEffect(() => {
    const update = () => setTabVisible(document.visibilityState !== 'hidden');
    update(); document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  useEffect(() => {
    const board = boardRef.current;
    if (!board || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(board); return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (game.status !== 'playing' || !visible || !tabVisible) return;
    const timer = window.setInterval(() => setGame(current => tick(current)), speeds[difficulty]);
    return () => window.clearInterval(timer);
  }, [game.status, difficulty, visible, tabVisible]);

  function start() { setBest(Math.max(best, game.score)); setGame({ ...initialGame(game.columns, game.rows), status: 'playing' }); boardRef.current?.focus(); }
  function direct(direction: Direction) { setGame(current => turn(current, direction)); }
  function keyDown(event: KeyboardEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).tagName === 'BUTTON' || (event.target as HTMLElement).tagName === 'SELECT') return;
    const key = event.key.toLowerCase(), direction = keys[key];
    if (direction) {
      event.preventDefault();
      if (game.status === 'over' || game.status === 'won') { setBest(Math.max(best, game.score)); setGame(turn({ ...initialGame(game.columns, game.rows), status: 'playing' }, direction)); }
      else setGame(current => current.status === 'ready' ? turn({ ...current, status: 'playing' }, direction) : turn(current, direction));
    } else if (key === ' ' && game.status !== 'playing') { event.preventDefault(); if (game.status === 'paused') setGame(current => ({ ...current, status: 'playing' })); else start(); }
  }
  function touchStart(event: TouchEvent<HTMLDivElement>) { const touch = event.changedTouches[0]; touchRef.current = { x: touch.clientX, y: touch.clientY }; }
  function touchEnd(event: TouchEvent<HTMLDivElement>) {
    const startPoint = touchRef.current, touch = event.changedTouches[0]; touchRef.current = null;
    if (!startPoint || !touch) return;
    const dx = touch.clientX - startPoint.x, dy = touch.clientY - startPoint.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
    direct(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  }
  const status = game.status === 'ready' ? (fa ? 'آماده‌ای؟' : 'Ready?') : game.status === 'over' ? (fa ? 'بازی تمام شد' : 'Game over') : game.status === 'won' ? (fa ? 'برنده شدی!' : 'You won!') : (fa ? 'مکث' : 'Paused');
  return <section className={`error-snake${fullScreen ? ' error-snake--fullscreen' : ''}`} aria-labelledby="error-snake-title">
    <header className="error-snake__header"><div><div className="error-snake__title-line"><h2 id="error-snake-title">{fa ? 'مار بازی' : 'Snake'}</h2>{fullScreen && <span className="error-snake__challenge">{fa ? 'کسب امتیاز بیشتر از ۷۳ غیر ممکنه!' : 'Scoring more than 73 is impossible!'}</span>}</div><p>{fa ? 'بخور، بزرگ شو، برخورد نکن!' : 'Eat, grow, don’t crash!'}</p></div><span className="error-snake__badge">{fa ? 'یک بازی کوچک' : 'MINI GAME'}</span></header>
    <div className="error-snake__scores"><span>{fa ? 'امتیاز' : 'Score'} <strong>{game.score}</strong></span><span>{fa ? 'رکورد' : 'Best'} <strong>{Math.max(best, game.score)}</strong></span></div>
    <div ref={boardRef} className="error-snake__board" tabIndex={0} onKeyDown={keyDown} onTouchStart={touchStart} onTouchEnd={touchEnd} aria-label={fa ? 'صفحه بازی؛ برای حرکت از کلیدهای جهت یا دکمه‌ها استفاده کن' : 'Game board; use arrow keys or direction buttons to move'} aria-describedby="error-snake-hint">
      <canvas ref={canvasRef} width={game.columns * 30} height={game.rows * 30} aria-hidden="true" />
      {game.status !== 'playing' && <div className="error-snake__overlay"><strong>{status}</strong><span>{fa ? 'با دکمه یا کلیدهای جهت شروع کن' : 'Start with the button or arrow keys'}</span><button type="button" onClick={game.status === 'paused' ? () => { setGame(current => ({ ...current, status: 'playing' })); boardRef.current?.focus(); } : start}>{game.status === 'paused' ? (fa ? 'ادامه' : 'Resume') : game.status === 'ready' ? (fa ? 'شروع بازی' : 'Start game') : (fa ? 'بازی دوباره' : 'Play again')}</button></div>}
    </div>
    <p id="error-snake-hint" className="error-snake__hint">{fa ? 'با کلیدهای جهت، WASD یا لمس حرکت کن.' : 'Move with arrow keys, WASD, or swipe.'}</p>
    <p className="error-snake__sr" role="status" aria-live="polite">{game.status === 'over' || game.status === 'won' ? `${status} — ${fa ? 'امتیاز' : 'Score'} ${game.score}` : ''}</p>
    <div className="error-snake__footer"><label>{fa ? 'سرعت' : 'Speed'} <select value={difficulty} onChange={event => setDifficulty(event.target.value as Difficulty)} aria-label={fa ? 'سرعت بازی' : 'Game speed'}><option value="easy">{fa ? 'آسان' : 'Easy'}</option><option value="medium">{fa ? 'متوسط' : 'Medium'}</option><option value="hard">{fa ? 'سریع' : 'Hard'}</option></select></label>{game.status === 'playing' && <button type="button" className="error-snake__pause" onClick={() => setGame(current => ({ ...current, status: 'paused' }))}>{fa ? 'مکث' : 'Pause'}</button>}</div>
    <div className="error-snake__controls" aria-label={fa ? 'دکمه‌های حرکت' : 'Direction controls'}><button type="button" aria-label={fa ? 'بالا' : 'Up'} onClick={() => direct('up')}>↑</button><div><button type="button" aria-label={fa ? 'چپ' : 'Left'} onClick={() => direct('left')}>←</button><button type="button" aria-label={fa ? 'پایین' : 'Down'} onClick={() => direct('down')}>↓</button><button type="button" aria-label={fa ? 'راست' : 'Right'} onClick={() => direct('right')}>→</button></div></div>
  </section>;
}
