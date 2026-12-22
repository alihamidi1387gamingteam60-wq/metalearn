'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ErrorGame } from './ErrorGame';
import { useLocale } from '@/hooks/use-locale';
import './full-screen-error.css';

/** Shared shell for status-specific error pages; actions remain available if the game fails. */
export function FullScreenError({ code, title, description, action, intro }: {
  code: string; title: string; description: string; action: ReactNode;
  intro?: { playLabel: string };
}) {
  const { language } = useLocale();
  const [game, setGame] = useState<'snake' | 'shooter'>('snake');
  const [introOpen, setIntroOpen] = useState(Boolean(intro));
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (introOpen) dialogRef.current?.focus(); }, [introOpen]);
  function trapFocus(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Tab') return;
    const controls = dialogRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
    if (!controls?.length) return;
    const first = controls[0], last = controls[controls.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); first.focus();
    }
  }
  useEffect(() => {
    document.dispatchEvent(new CustomEvent('error-screen-change', { detail: true }));
    return () => { document.dispatchEvent(new CustomEvent('error-screen-change', { detail: false })); };
  }, []);
  return <main className="full-screen-error">
    <div className="full-screen-error__message" inert={introOpen}>
      <div className="full-screen-error__heading">
        <span className="full-screen-error__code">{code}</span>
        <div><h1>{title}</h1><p>{description}</p></div>
      </div>
      {action}
    </div>
    {!introOpen && <>
      <ErrorGame fullScreen autoStart={Boolean(intro)} game={game} />
      <label className="full-screen-error__switch">{language === 'fa' ? 'انتخاب بازی' : 'Choose game'}
        <select value={game} onChange={event => setGame(event.target.value as 'snake' | 'shooter')} aria-label={language === 'fa' ? 'انتخاب بازی' : 'Choose game'}>
          <option value="snake">{language === 'fa' ? 'مار بازی' : 'Snake'}</option>
          <option value="shooter">{language === 'fa' ? 'نبرد فضایی' : 'Space battle'}</option>
        </select>
      </label>
    </>}
    {introOpen && intro && <div className="full-screen-error__backdrop">
      <div ref={dialogRef} className="full-screen-error__dialog" role="dialog" aria-modal="true" aria-labelledby="error-intro-title" tabIndex={-1} onKeyDown={trapFocus}>
        <span className="full-screen-error__dialog-code">{code}</span>
        <h2 id="error-intro-title">{title}</h2>
        <div className="full-screen-error__dialog-actions">
          {action}
          <button type="button" className="full-screen-error__play" onClick={() => setIntroOpen(false)}>{intro.playLabel}</button>
        </div>
      </div>
    </div>}
  </main>;
}
