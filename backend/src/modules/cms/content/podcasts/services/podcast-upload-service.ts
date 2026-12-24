import {readFile} from 'node:fs/promises';
import {createTemporaryAudioStore} from './podcast-temporary-audio.js';
import type {Pool,RowDataPacket} from 'mysql2/promise';
import {consumeRateLimit} from '../../../../security/mysql-rate-limit.js';
import {validatePodcastAudio} from './podcast-audio-validation.js';
import {createPodcastWriter,PodcastCreateError} from './podcast-create-service.js';
import {createPodcastMediaStorage,DEFAULT_PODCAST_MEDIA_DIR} from './podcast-media-storage.js';
import {createPodcastSchema} from '../validators/podcast-create-validators.js';

type Actor={userId:string;sessionId:string};
export function createPodcastUploadService(pool:Pool,rateKey:Buffer,directory=DEFAULT_PODCAST_MEDIA_DIR) {
  const writer=createPodcastWriter(pool),storage=createPodcastMediaStorage(directory),temporary=createTemporaryAudioStore(directory);
  const cleanup=setInterval(()=>void temporary.clean().catch(()=>{}),60*60*1000);cleanup.unref();void temporary.clean().catch(()=>{});
  return {
    temporary,mediaDirectory:directory,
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
    async authorized(actor:Actor) {
      const [rows]=await pool.execute<RowDataPacket[]>(`SELECT u.id FROM users u JOIN auth_sessions s ON s.user_id=u.id
        WHERE u.id=? AND s.id=? AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3)
        AND (EXISTS(SELECT 1 FROM platform_owner p WHERE p.singleton=1 AND p.user_id=u.id)
          OR (EXISTS(SELECT 1 FROM user_role_assignments r WHERE r.user_id=u.id AND r.role_id='admin')
          AND EXISTS(SELECT 1 FROM admin_permission_grants g WHERE g.user_id=u.id AND g.permission='podcasts:update')))`,[actor.userId,actor.sessionId]);
      return rows.length===1;
    },
    async allow(actor:Actor) {
      if(!await this.authorized(actor))return 'forbidden' as const;
      return await consumeRateLimit({pool,key:rateKey,scope:'podcast-upload-user',identifier:actor.userId,max:12,windowMs:3600000,now:new Date()})?'ok' as const:'limited' as const;
    },
    async submit(actor:Actor,rawInput:unknown,audioPath:string,coverPath:string) {
      const input=createPodcastSchema.validate(rawInput);
      if(input.error)throw new PodcastCreateError('INVALID');
      const format=await validatePodcastAudio(audioPath);
      const cover=await readFile(coverPath);
      const media=await storage.stageValidatedMedia(audioPath,format,cover);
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
