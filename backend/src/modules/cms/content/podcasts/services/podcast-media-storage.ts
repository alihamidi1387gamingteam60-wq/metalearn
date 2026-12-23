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

/**
 * Internal storage primitive, not an HTTP endpoint. sourcePath and format must be provided by
 * a trusted server-side intake/format validator, never by client input. It does not validate
 * audio contents or authorize access. Upload routes and media serving must implement those.
 */
export function createPodcastMediaStorage(directory=DEFAULT_PODCAST_MEDIA_DIR) {
  const audioDir=join(directory,'audio'),coverDir=join(directory,'covers');
  return {
    async discard(media:StoredPodcastMedia) {
      const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
      if(!uuid.test(media.audioKey)||!uuid.test(media.coverKey)||!['mp3','m4a'].includes(media.audioFormat))throw new InvalidPodcastMedia('Invalid media keys');
      for(const path of [join(audioDir,`${media.audioKey}.${media.audioFormat}`),join(coverDir,`${media.coverKey}.webp`)]) {
        try {await unlink(path)}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error}
      }
    },
    async stageValidatedMedia(sourcePath:string,format:'mp3'|'m4a',coverBytes:Buffer):Promise<StoredPodcastMedia> {
      if(format!=='mp3'&&format!=='m4a')throw new InvalidPodcastMedia('Invalid audio format');
      // Decode and re-encode with the same pixel bounds and supported formats as profile photos, with a separate size limit.
      const cover=await processImage(coverBytes,MAX_PODCAST_COVER_BYTES);
      const source=await open(sourcePath,constants.O_RDONLY|constants.O_NOFOLLOW);
      const audioKey=randomUUID(),coverKey=randomUUID();
      const audioPath=join(audioDir,`${audioKey}.${format}`),coverPath=join(coverDir,`${coverKey}.webp`);
      let audioCreated=false,coverCreated=false;
      try {
        const sourceInfo=await source.stat();
        if(!sourceInfo.isFile()||sourceInfo.size<1||sourceInfo.size>MAX_PODCAST_AUDIO_BYTES)throw new InvalidPodcastMedia('Invalid audio size');
        await mkdir(audioDir,{recursive:true,mode:0o700});await mkdir(coverDir,{recursive:true,mode:0o700});
        const audio=await open(audioPath,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);audioCreated=true;
        let bytes=0;
        try {
          const buffer=Buffer.allocUnsafe(64*1024);
          for(;;) {
            const {bytesRead}=await source.read(buffer,0,buffer.length,null);
            if(!bytesRead)break;
            bytes+=bytesRead;
            if(bytes>MAX_PODCAST_AUDIO_BYTES)throw new InvalidPodcastMedia('Audio too large');
            let offset=0;
            while(offset<bytesRead) {
              const result=await audio.write(buffer,offset,bytesRead-offset,null);
              if(!result.bytesWritten)throw new Error('Audio write failed');
              offset+=result.bytesWritten;
            }
          }
          await audio.sync();
        } finally {await audio.close()}

        if(bytes!==sourceInfo.size||bytes<1)throw new InvalidPodcastMedia('Audio changed during copy');
        const output=await open(coverPath,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);coverCreated=true;
        try {await output.writeFile(cover);await output.sync()} finally {await output.close()}
        const saved=await stat(audioPath);
        if(saved.size!==bytes)throw new InvalidPodcastMedia('Audio write incomplete');
        return {audioKey,audioFormat:format,audioBytes:bytes,coverKey};
      } catch(error) {
        if(audioCreated)await unlink(audioPath).catch(()=>{});
        if(coverCreated)await unlink(coverPath).catch(()=>{});
        throw error;
      } finally {await source.close()}
    }
  };
}
