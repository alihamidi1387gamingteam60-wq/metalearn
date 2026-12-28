import {randomUUID} from 'node:crypto';
import {constants} from 'node:fs';
import {mkdir,open,stat,unlink} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {processImage} from '../../../../auth/services/avatar-photo.js';
import type {StoredPodcastMedia} from './podcast-create-service.js';

const backendRoot=resolve(dirname(fileURLToPath(import.meta.url)),'../../../../../..');
export const DEFAULT_PODCAST_MEDIA_DIR=join(backendRoot,'uploads','podcasts');
export const MAX_PODCAST_AUDIO_BYTES=100*1024*1024;
export const MAX_PODCAST_COVER_BYTES=10*1024*1024;
export class InvalidPodcastMedia extends Error {}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
type Audio=Pick<StoredPodcastMedia,'audioKey'|'audioFormat'|'audioBytes'>;

/** Server-only primitives: audio content is validated before calling stageAudio. */
export function createPodcastMediaStorage(directory=DEFAULT_PODCAST_MEDIA_DIR) {
  const audioDir=join(directory,'audio'),coverDir=join(directory,'covers');
  async function discardAudio(media:Pick<Audio,'audioKey'|'audioFormat'>) {
    if(!uuid.test(media.audioKey)||!['mp3','m4a'].includes(media.audioFormat))throw new InvalidPodcastMedia('Invalid audio key');
    try{await unlink(join(audioDir,`${media.audioKey}.${media.audioFormat}`))}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error}
  }
  async function discardCover(key:string) {
    if(!uuid.test(key))throw new InvalidPodcastMedia('Invalid cover key');
    try{await unlink(join(coverDir,`${key}.webp`))}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error}
  }
  async function saveCover(cover:Buffer):Promise<string> {
    const key=randomUUID(),path=join(coverDir,`${key}.webp`);let created=false;
    try {
      await mkdir(coverDir,{recursive:true,mode:0o700});
      const output=await open(path,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);created=true;
      try{await output.writeFile(cover);await output.sync()}finally{await output.close()}
      return key;
    }catch(error){if(created)await unlink(path).catch(()=>{});throw error}
  }
  async function stageCover(bytes:Buffer):Promise<string> {return saveCover(await processImage(bytes,MAX_PODCAST_COVER_BYTES,'inside'))}
  async function stageAudio(sourcePath:string,format:'mp3'|'m4a'):Promise<Audio> {
    if(format!=='mp3'&&format!=='m4a')throw new InvalidPodcastMedia('Invalid audio format');
    const source=await open(sourcePath,constants.O_RDONLY|constants.O_NOFOLLOW);
    const audioKey=randomUUID(),audioPath=join(audioDir,`${audioKey}.${format}`);let created=false;
    try {
      const info=await source.stat();if(!info.isFile()||info.size<1||info.size>MAX_PODCAST_AUDIO_BYTES)throw new InvalidPodcastMedia('Invalid audio size');
      await mkdir(audioDir,{recursive:true,mode:0o700});
      const audio=await open(audioPath,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);created=true;
      let bytes=0;
      try {
        const buffer=Buffer.allocUnsafe(64*1024);
        for(;;){const {bytesRead}=await source.read(buffer,0,buffer.length,null);if(!bytesRead)break;bytes+=bytesRead;if(bytes>MAX_PODCAST_AUDIO_BYTES)throw new InvalidPodcastMedia('Audio too large');let offset=0;while(offset<bytesRead){const result=await audio.write(buffer,offset,bytesRead-offset,null);if(!result.bytesWritten)throw new Error('Audio write failed');offset+=result.bytesWritten}}
        await audio.sync();
      } finally {await audio.close()}
      if(bytes!==info.size||bytes<1||(await stat(audioPath)).size!==bytes)throw new InvalidPodcastMedia('Audio changed during copy');
      return {audioKey,audioFormat:format,audioBytes:bytes};
    }catch(error){if(created)await unlink(audioPath).catch(()=>{});throw error}finally{await source.close()}
  }
  return {
    stageAudio,stageCover,discardAudio,discardCover,
    async discard(media:StoredPodcastMedia) {
      if(!uuid.test(media.audioKey)||!uuid.test(media.coverKey)||!['mp3','m4a'].includes(media.audioFormat))throw new InvalidPodcastMedia('Invalid media keys');
      await discardAudio(media);await discardCover(media.coverKey);
    },
    async stageValidatedMedia(sourcePath:string,format:'mp3'|'m4a',coverBytes:Buffer):Promise<StoredPodcastMedia> {
      // Decode before copying to preserve all-or-nothing intake on invalid covers.
      const cover=await processImage(coverBytes,MAX_PODCAST_COVER_BYTES,'inside');
      const audio=await stageAudio(sourcePath,format);
      try{return {...audio,coverKey:await saveCover(cover)}}catch(error){await discardAudio(audio).catch(()=>{});throw error}
    }
  };
}
