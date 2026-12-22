'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ErrorGame } from './ErrorGame';
import { useLocale } from '@/hooks/use-locale';
import './full-screen-error.css';

/** Shared shell for status-specific error pages; actions remain available if the game fails. */
export function FullScreenError({ code, title, description, action, intro }: {
  code: string; title: string; description: string; action: ReactNode;
  intro?: { playLabel: string; chooseDirect?: boolean };
}) {
  const { language } = useLocale();
  const [game, setGame] = useState<'snake' | 'shooter'>('snake');
  const [dialogStep, setDialogStep] = useState<'intro' | 'choose' | 'closed'>(intro?.chooseDirect ? 'choose' : intro ? 'intro' : 'closed');
  const introOpen = dialogStep !== 'closed';
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (dialogStep !== 'closed') dialogRef.current?.focus(); }, [dialogStep]);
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
        {code && <span className="full-screen-error__code">{code}</span>}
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
        {dialogStep === 'intro' ? <>
          <span className="full-screen-error__dialog-code">{code}</span>
          <h2 id="error-intro-title">{title}</h2>
          <div className="full-screen-error__dialog-actions">
            {action}
            <button type="button" className="full-screen-error__play" onClick={() => setDialogStep('choose')}>{intro.playLabel}</button>
          </div>
        </> : <>
          <h2 id="error-intro-title">{intro.chooseDirect ? title : (language === 'fa' ? 'کدوم بازی رو انتخاب می‌کنی؟' : 'Choose a game')}</h2>
          {intro.chooseDirect && <p className="full-screen-error__offline-note">{description}</p>}
          <div className="full-screen-error__choices">
            <button type="button" className="full-screen-error__choice" onClick={() => { setGame('snake'); setDialogStep('closed'); }}>
              <svg className="full-screen-error__thumbnail" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
                <rect width="100" height="100" rx="12" fill="#12160f" />
                <path d="M0 25H100M0 50H100M0 75H100M25 0V100M50 0V100M75 0V100" stroke="#ffffff" strokeOpacity=".06" strokeWidth="1" />
                <path d="M25 68H50V45H70" fill="none" stroke="var(--accent,#f7df1e)" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="75" cy="27" r="6" fill="#ff7c6e" />
              </svg>
              <span>{language === 'fa' ? 'مار بازی' : 'Snake'}</span>
            </button>
            <button type="button" className="full-screen-error__choice" onClick={() => { setGame('shooter'); setDialogStep('closed'); }}>
              <svg className="full-screen-error__thumbnail" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
                <rect width="100" height="100" rx="12" fill="#100e1c" />
                <g fill="#777891"><rect x="18" y="19" width="2" height="2" /><rect x="80" y="42" width="2" height="2" /><rect x="31" y="55" width="2" height="2" /></g>
                <path d="M29 20H45V27H49V30H25V27H29ZM61 32H77V39H81V42H57V39H61Z" fill="#fa7167" />
                <path d="M48 68H52V80H62V87H38V80H48Z" fill="#e3f5ff" /><path d="M48 52H52V60H48Z" fill="#ffe163" />
              </svg>
              <span>{language === 'fa' ? 'نبرد فضایی' : 'Space battle'}</span>
            </button>
          </div>
          {!intro.chooseDirect && <button type="button" className="full-screen-error__back" onClick={() => setDialogStep('intro')}>{language === 'fa' ? 'بازگشت' : 'Back'}</button>}
        </>}
      </div>
    </div>}
  </main>;
}
