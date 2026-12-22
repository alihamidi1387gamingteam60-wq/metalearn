'use client';

import { useEffect, type ReactNode } from 'react';
import { ErrorGame } from './ErrorGame';
import './full-screen-error.css';

/** Shared shell for status-specific error pages; actions remain available if the game fails. */
export function FullScreenError({ code, title, description, action }: {
  code: string; title: string; description: string; action: ReactNode;
}) {
  useEffect(() => {
    document.dispatchEvent(new CustomEvent('error-screen-change', { detail: true }));
    return () => { document.dispatchEvent(new CustomEvent('error-screen-change', { detail: false })); };
  }, []);
  return <main className="full-screen-error">
    <div className="full-screen-error__message">
      <div className="full-screen-error__heading">
        <span className="full-screen-error__code">{code}</span>
        <div><h1>{title}</h1><p>{description}</p></div>
      </div>
      {action}
    </div>
    <ErrorGame fullScreen />
  </main>;
}
