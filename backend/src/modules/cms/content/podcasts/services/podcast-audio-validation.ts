import {constants} from 'node:fs';
import {open} from 'node:fs/promises';
import {parseFile} from 'music-metadata';
import {MAX_PODCAST_AUDIO_BYTES} from './podcast-media-storage.js';

export class InvalidPodcastAudio extends Error {}
/**
 * Inspect an already-completed file in a server-owned private staging directory. The client
 * filename and MIME type are deliberately ignored. Metadata parsing is not a full decode or
 * a malware scan; serving requires its own strict authorization and content-type controls.
 */
export async function inspectPodcastAudioMetadata(path:string):Promise<{format:'mp3'|'m4a';durationMs:number}> {
  let source;
  try {
    source=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW);
    const info=await source.stat();
    if(!info.isFile()||info.size<1||info.size>MAX_PODCAST_AUDIO_BYTES)throw new InvalidPodcastAudio();
  } catch(error) {if(error instanceof InvalidPodcastAudio)throw error;throw new InvalidPodcastAudio();}
  finally {if(source)await source.close();}
  try {
    const {format}=await parseFile(path,{skipCovers:true,duration:true,maxMemoryAllocation:2*1024*1024,maxMetadataEntries:256,maxWarnings:50,signal:AbortSignal.timeout(15000)});
    if(!format.hasAudio||format.hasVideo||!format.duration||!Number.isFinite(format.duration)||format.duration<=0||!format.numberOfChannels||!format.sampleRate)throw new InvalidPodcastAudio();
    const durationMs=Math.round(format.duration*1000);
    if(!Number.isSafeInteger(durationMs)||durationMs<1||durationMs>4294967295)throw new InvalidPodcastAudio();
    if(format.container==='MPEG'&&/^MPEG (?:1|2|2\.5) Layer 3$/.test(format.codec??''))return {format:'mp3',durationMs};
    const brands=(format.container??'').split('/');
    if(brands.some(brand=>['M4A','isom','mp42','iso2'].includes(brand)) && format.trackInfo.length>0 && format.trackInfo.every(track=>track.type===2) && /^(?:MPEG-4\/AAC|ALAC)$/.test(format.codec??''))return {format:'m4a',durationMs};
    throw new InvalidPodcastAudio();
  } catch(error) {if(error instanceof InvalidPodcastAudio)throw error;throw new InvalidPodcastAudio();}
}

export async function validatePodcastAudio(path:string):Promise<'mp3'|'m4a'> {return (await inspectPodcastAudioMetadata(path)).format}
