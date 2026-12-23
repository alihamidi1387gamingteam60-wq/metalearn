'use client';

import dynamic from 'next/dynamic';
import { Component, type ReactNode } from 'react';

const FlyingGame = dynamic(() => import('./FlyingGame'), { ssr: false });
const ShooterGame = dynamic(() => import('./ShooterGame'), { ssr: false });
const HippoRunner = dynamic(() => import('./HippoRunner'), { ssr: false });
const SnakeGame = dynamic(() => import('./SnakeGame'), { ssr: false });

/** A broken or blocked game must never hide the error message or navigation. */
class GameBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? null : this.props.children; }
}

export function ErrorGame({ fullScreen = false, autoStart = false, game = 'snake' }: { fullScreen?: boolean; autoStart?: boolean; game?: 'snake' | 'shooter' | 'hippo' | 'flying' }) {
  return <GameBoundary key={game}>{game === 'flying' ? <FlyingGame /> : game === 'shooter' ? <ShooterGame /> : game === 'hippo' ? <HippoRunner /> : <SnakeGame fullScreen={fullScreen} autoStart={autoStart} />}</GameBoundary>;
}
