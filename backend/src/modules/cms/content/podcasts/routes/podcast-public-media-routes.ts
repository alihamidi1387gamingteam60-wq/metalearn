import {reportHandledException} from '../../../../../observability/error-logger.js';
import {constants} from 'node:fs';
import {open,type FileHandle} from 'node:fs/promises';
import {join} from 'node:path';
import {pipeline} from 'node:stream/promises';
import {Router,type Request,type Response,type NextFunction} from 'express';
import sharp from 'sharp';
import type {Pool,RowDataPacket} from 'mysql2/promise';
import type {AvatarPhotos} from '../../../../auth/services/avatar-photo.js';
import {DEFAULT_PODCAST_MEDIA_DIR} from '../services/podcast-media-storage.js';

let activeSocialCovers=0;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export interface PublishedMedia extends RowDataPacket {audioKey:string|null;audioFormat:'mp3'|'m4a'|null;coverKey:string|null}
/** Public media resolves exclusively through the current published revision, never a working copy. */
export function createPodcastPublicMediaRoutes(pool:Pool,directory=DEFAULT_PODCAST_MEDIA_DIR,photos?:Pick<AvatarPhotos,'read'>) {
  const router=Router();
  // Only the recorder of an existing public podcast is accessible here, never a user-supplied photo key.
  router.get('/:id/author-photo',async(req,res)=>{
    res.set('Cache-Control','no-store');const id=String(req.params.id);
    if(!photos||!/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return res.sendStatus(404);
    const [rows]=await pool.execute<RowDataPacket[]>(`SELECT u.avatar_photo_key AS photoKey FROM podcast_publications pub
      JOIN podcasts p ON p.id=pub.podcast_id JOIN users u ON u.id=p.author_id WHERE pub.podcast_id=?`,[id]);
    const key=rows[0]?.photoKey;if(typeof key!=='string')return res.sendStatus(404);
    const image=await photos.read(key);if(!image)return res.sendStatus(404);
    res.set({'Content-Type':'image/webp','X-Content-Type-Options':'nosniff'});return res.send(image);
  });
  // JPEG supports social crawlers which do not accept the stored WebP cover.
  // Limit concurrent transforms per process; never expose an arbitrary file key.
  router.get('/:id/social-cover',async(req,res,next)=>{
    res.set('Cache-Control','no-store');const id=String(req.params.id);
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return res.sendStatus(404);
    if(activeSocialCovers>=2)return res.status(503).json({error:{code:'BUSY',message:'Please try again later.'}});
    activeSocialCovers++;let file:FileHandle|undefined;
    try{
      const [rows]=await pool.execute<PublishedMedia[]>(`SELECT r.cover_key AS coverKey FROM podcast_publications p
        JOIN podcast_revisions r ON r.id=p.revision_id AND r.podcast_id=p.podcast_id WHERE p.podcast_id=?`,[id]);
      const key=rows[0]?.coverKey;if(!key||!uuid.test(key))return res.sendStatus(404);
      try{file=await open(join(directory,'covers',`${key}.webp`),constants.O_RDONLY|constants.O_NOFOLLOW)}catch(error){if(['ENOENT','ELOOP'].includes((error as NodeJS.ErrnoException).code??''))return res.sendStatus(404);throw error}
      const info=await file.stat();if(!info.isFile()||info.size<1||info.size>10*1024*1024)return res.sendStatus(404);
      const bytes=await file.readFile();if(res.destroyed)return;if(bytes.length!==info.size)return res.sendStatus(404);
      const image=await sharp(bytes,{limitInputPixels:20_000_000,animated:false,failOn:'warning'}).resize(1200,630,{fit:'cover'}).jpeg({quality:82}).toBuffer();
      if(res.destroyed)return;res.set({'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff'});return res.send(image);
    }catch(error){if(res.destroyed)return;return next(error)}finally{if(file)await file.close().catch(()=>{});activeSocialCovers--}
  });
  router.get('/:id/:kind',async(req,res,next)=>{
    res.set('Cache-Control','no-store');
    const {id,kind}=req.params;
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)||(kind!=='audio'&&kind!=='cover'&&kind!=='download'))return res.sendStatus(404);
    const [rows]=await pool.execute<PublishedMedia[]>(`SELECT r.audio_key AS audioKey,r.audio_format AS audioFormat,r.cover_key AS coverKey
      FROM podcast_publications p JOIN podcast_revisions r ON r.id=p.revision_id AND r.podcast_id=p.podcast_id WHERE p.podcast_id=?`,[id]);
    const media=rows[0];if(!media)return res.sendStatus(404);
    return sendPodcastMedia(req,res,next,media,kind==='download'?'audio':kind,directory,open,kind==='download');
  });
  return router;
}

/** Stream a server-selected media record without exposing its storage key. */
export async function sendPodcastMedia(req:Request,res:Response,next:NextFunction,media:PublishedMedia,kind:string,directory=DEFAULT_PODCAST_MEDIA_DIR,openFile:(path:string,flags:number)=>Promise<FileHandle>=open,download=false) {
    const key=kind==='audio'?media.audioKey:media.coverKey;
    if(!key||!uuid.test(key)||(kind==='audio'&&!['mp3','m4a'].includes(media.audioFormat??'')))return res.sendStatus(404);
    const suffix=kind==='audio'?media.audioFormat:'webp';
    const path=join(directory,kind==='audio'?'audio':'covers',`${key}.${suffix}`);
    if(res.destroyed)return;
    let file;
    try{file=await openFile(path,constants.O_RDONLY|constants.O_NOFOLLOW)}catch(error){if(res.destroyed)return;if(['ENOENT','ELOOP'].includes((error as NodeJS.ErrnoException).code??''))return res.sendStatus(404);return next(error)}
    try {
     try {
      if(res.destroyed)return;
      const info=await file.stat();if(res.destroyed)return;if(!info.isFile()||info.size<1)return res.sendStatus(404);
      let start=0,end=info.size-1;
      const range=req.get('Range');
      if(range&&kind==='audio') {
        const match=/^bytes=(\d*)-(\d*)$/.exec(range);
        if(!match||(!match[1]&&!match[2])){return res.status(416).set('Content-Range',`bytes */${info.size}`).end()}
        if(match[1]) {start=Number(match[1]);if(match[2])end=Number(match[2]);}
        else {const count=Number(match[2]);if(!Number.isSafeInteger(count)||count<1){return res.status(416).set('Content-Range',`bytes */${info.size}`).end()}start=Math.max(0,info.size-count)}
        if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=info.size||end<start){return res.status(416).set('Content-Range',`bytes */${info.size}`).end()}
        end=Math.min(end,info.size-1);res.status(206).set('Content-Range',`bytes ${start}-${end}/${info.size}`);
      }
      res.set({'Content-Type':kind==='cover'?'image/webp':media.audioFormat==='mp3'?'audio/mpeg':'audio/mp4','Content-Length':String(end-start+1),'X-Content-Type-Options':'nosniff','Cache-Control':'no-store',...(kind==='audio'?{'Accept-Ranges':'bytes'}:{}),...(download&&kind==='audio'?{'Content-Disposition':`attachment; filename="podcast.${media.audioFormat}"`}:{})});
      // Keep the FileHandle alive until the pipeline finishes or the client disconnects.
      // The response may already have closed while open/stat was in flight, so a late
      // 'close' listener alone cannot reliably clean up the descriptor.
      const stream=file.createReadStream({start,end,autoClose:true});
      await pipeline(stream,res);
     } finally {await file.close()}
    } catch(error) {
      if(res.destroyed)return;
      if(res.headersSent){reportHandledException(req,res,error,'public_media_stream');res.destroy();return}
      return next(error);
    }
}
