import {readFile} from 'node:fs/promises';
import {createTemporaryAudioStore} from './podcast-temporary-audio.js';
import type {Pool,RowDataPacket} from 'mysql2/promise';
import {consumeRateLimit,consumeRateLimitDetailed} from '../../../../security/mysql-rate-limit.js';
import {inspectPodcastAudioMetadata} from './podcast-audio-validation.js';
import {createPodcastEditor,PodcastEditError} from './podcast-edit-service.js';
import {createPodcastWriter,PodcastCreateError} from './podcast-create-service.js';
import {createPodcastMediaStorage,DEFAULT_PODCAST_MEDIA_DIR} from './podcast-media-storage.js';
import {createPodcastSchema} from '../validators/podcast-create-validators.js';

type Actor={userId:string;sessionId:string};
export function createPodcastUploadService(pool:Pool,rateKey:Buffer,directory=DEFAULT_PODCAST_MEDIA_DIR) {
  const writer=createPodcastWriter(pool),editor=createPodcastEditor(pool,directory),storage=createPodcastMediaStorage(directory),temporary=createTemporaryAudioStore(directory);
  const cleanup=setInterval(()=>void temporary.clean().catch(()=>{}),60*60*1000);cleanup.unref();void temporary.clean().catch(()=>{});
  return {
    temporary,mediaDirectory:directory,
    editDetail:(actor:Actor,id:string)=>editor.detail(actor,id),
    async reviewAudio(actor:Actor,id:string) {
      const [rows]=await pool.execute<RowDataPacket[]>(`SELECT r.audio_key AS audioKey,r.audio_format AS audioFormat,NULL AS coverKey
        FROM podcasts p JOIN podcast_working_copies w ON w.podcast_id=p.id AND w.status='pending'
        JOIN podcast_revisions r ON r.id=w.revision_id AND r.podcast_id=p.id
        JOIN users u ON u.id=? AND u.account_status='active'
        JOIN auth_sessions s ON s.user_id=u.id AND s.id=? AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3)
        WHERE p.id=? AND p.author_id<>u.id AND (w.submitted_by IS NULL OR w.submitted_by<>u.id) AND (EXISTS(SELECT 1 FROM platform_owner o WHERE o.singleton=1 AND o.user_id=u.id)
          OR (EXISTS(SELECT 1 FROM user_role_assignments a WHERE a.user_id=u.id AND a.role_id='admin')
          AND EXISTS(SELECT 1 FROM admin_permission_grants g WHERE g.user_id=u.id AND g.permission='podcasts:approve')))`,[actor.userId,actor.sessionId,id]);
      return rows[0]??null;
    },
    async canDiscardTemporary(actor:Actor) {
      const [rows]=await pool.execute<RowDataPacket[]>(`SELECT u.id FROM users u JOIN auth_sessions s ON s.user_id=u.id WHERE u.id=? AND s.id=? AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3)`,[actor.userId,actor.sessionId]);
      return rows.length===1;
    },
    async authorized(actor:Actor) {
      const [rows]=await pool.execute<RowDataPacket[]>(`SELECT u.id FROM users u JOIN auth_sessions s ON s.user_id=u.id
        WHERE u.id=? AND s.id=? AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3)
        AND (EXISTS(SELECT 1 FROM platform_owner p WHERE p.singleton=1 AND p.user_id=u.id)
          OR (EXISTS(SELECT 1 FROM user_role_assignments r WHERE r.user_id=u.id AND r.role_id='admin')
          AND (EXISTS(SELECT 1 FROM admin_permission_grants g WHERE g.user_id=u.id AND g.permission IN ('podcasts:update','podcasts:edit-others','podcasts:approve')) OR EXISTS(SELECT 1 FROM podcasts p JOIN podcast_publications pub ON pub.podcast_id=p.id WHERE p.author_id=u.id))))`,[actor.userId,actor.sessionId]);
      return rows.length===1;
    },
    async allowEdit(actor:Actor,id:string,review=false) {
      const detail=await editor.preflight(actor,id,review);
      if(detail.hasPending)throw new PodcastEditError('CONFLICT');
      // Separate edit attempts from the much more expensive audio staging budget.
      const limit=await consumeRateLimitDetailed({pool,key:rateKey,scope:'podcast-edit-user',identifier:actor.userId,max:30,windowMs:10*60*1000,now:new Date()});
      return limit.allowed?{status:'ok' as const}:{status:'limited' as const,retryAfterSeconds:limit.retryAfterSeconds};
    },
    async allow(actor:Actor,operation:'stage'|'create') {
      if(!await this.authorized(actor))return 'forbidden' as const;
      // Keep the existing staging bucket, but do not charge creation against it as well.
      const scope=operation==='stage'?'podcast-upload-user':'podcast-create-user';
      return await consumeRateLimit({pool,key:rateKey,scope,identifier:actor.userId,max:12,windowMs:3600000,now:new Date()})?'ok' as const:'limited' as const;
    },
    /** Internal entry point: paths must come from private, server-owned upload intake. */
    async submitEdit(actor:Actor,id:string,expectedRevision:string,rawInput:unknown,audioPath:string|null,coverPath:string|null,review=false) {
      const input=createPodcastSchema.validate(rawInput);if(input.error)throw new PodcastEditError('INVALID');
      let audio:(Awaited<ReturnType<typeof storage.stageAudio>>&{audioDurationMs:number})|undefined,coverKey:string|undefined;
      try {
        if(audioPath){const metadata=await inspectPodcastAudioMetadata(audioPath);audio={...await storage.stageAudio(audioPath,metadata.format),audioDurationMs:metadata.durationMs}}
        if(coverPath)coverKey=await storage.stageCover(await readFile(coverPath));
      } catch(error) {
        if(audio)await storage.discardAudio(audio).catch(()=>{});
        if(coverKey)await storage.discardCover(coverKey).catch(()=>{});
        throw error;
      }
      try{return await editor.submit(actor,id,expectedRevision,input.value,{audio,coverKey},review)}
      catch(error) {
        // Only documented domain errors guarantee rollback. An uncertain or unknown
        // commit must keep the newly staged files for manual reconciliation.
        if(error instanceof PodcastEditError) {
          if(audio)await storage.discardAudio(audio).catch(()=>{});
          if(coverKey)await storage.discardCover(coverKey).catch(()=>{});
        }
        throw error;
      }
    },
    async submit(actor:Actor,rawInput:unknown,audioPath:string,coverPath:string) {
      const input=createPodcastSchema.validate(rawInput);
      if(input.error)throw new PodcastCreateError('INVALID');
      const metadata=await inspectPodcastAudioMetadata(audioPath);
      const cover=await readFile(coverPath);
      const media={...await storage.stageValidatedMedia(audioPath,metadata.format,cover),audioDurationMs:metadata.durationMs};
      try {return await writer.create(actor,input.value,media)}
      catch(error) {
        // The writer reports domain errors only after a successful rollback. Unknown errors
        // and uncertain commits retain files to avoid deleting data that may be published.
        if(error instanceof PodcastCreateError)await storage.discard(media);
        throw error;
      }
    }
  };
}
export type PodcastUploadService=ReturnType<typeof createPodcastUploadService>;
