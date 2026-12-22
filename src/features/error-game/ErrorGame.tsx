'use client';

import dynamic from 'next/dynamic';
import { Component, type ReactNode } from 'react';

const SnakeGame = dynamic(() => import('./SnakeGame'), { ssr: false });

/** A broken or blocked game must never hide the error message or navigation. */
class GameBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? null : this.props.children; }
}

export function ErrorGame({ fullScreen = false, autoStart = false }: { fullScreen?: boolean; autoStart?: boolean }) {
  return <GameBoundary><SnakeGame fullScreen={fullScreen} autoStart={autoStart} /></GameBoundary>;
}
