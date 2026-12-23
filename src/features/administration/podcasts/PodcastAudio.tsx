'use client';
import type {ComponentProps} from 'react';

/** Browsers do not pause other native players automatically. Keep one podcast playing per page. */
export function PodcastAudio(props:ComponentProps<'audio'>) {
  return <audio {...props} data-podcast-player="" onPlay={event=>{
    document.querySelectorAll<HTMLAudioElement>('audio[data-podcast-player]').forEach(player=>{if(player!==event.currentTarget&&!player.paused)player.pause()});
    props.onPlay?.(event);
  }} />;
}
