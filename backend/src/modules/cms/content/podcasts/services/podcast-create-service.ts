import type {Pool,RowDataPacket} from 'mysql2/promise';
import {createPodcastSchema,storedPodcastMediaSchema} from '../validators/podcast-create-validators.js';
import {insertPodcast,RelatedPodcastUnavailable} from '../repositories/podcast-create-repository.js';

export type PodcastCreateInput={title:string;description:string;tags:string[];related:string[];confirmation:string};
/** Only trusted server-generated and validated files may be passed, never raw request values. */
export type StoredPodcastMedia={audioKey:string;audioFormat:'mp3'|'m4a';audioBytes:number;audioDurationMs?:number|null;coverKey:string};
type Actor={userId:string;sessionId:string};
export class PodcastCommitUncertain extends Error {}
export class PodcastCreateError extends Error {constructor(public readonly code:'INVALID'|'FORBIDDEN'|'CONFIRMATION'|'RELATED_UNAVAILABLE'){super(code)}}

/** Revalidates permissions, workflow and related publications inside the write transaction. */
export function createPodcastWriter(pool:Pool) {
  return {
    async create(actor:Actor,rawInput:unknown,rawMedia:unknown) {
      const input=createPodcastSchema.validate(rawInput),media=storedPodcastMediaSchema.validate(rawMedia,{convert:false});
      if(input.error||media.error)throw new PodcastCreateError('INVALID');
      const conn=await pool.getConnection();
      try {
        await conn.beginTransaction();
        let committing=false;
        try {
          const [owners]=await conn.execute<RowDataPacket[]>('SELECT user_id AS id FROM platform_owner WHERE singleton=1 FOR UPDATE');
          if(owners.length!==1)throw new PodcastCreateError('FORBIDDEN');
          const [ownerRows]=await conn.execute<RowDataPacket[]>(`SELECT p.user_id FROM platform_owner p JOIN users u ON u.id=p.user_id
            JOIN auth_sessions s ON s.user_id=u.id WHERE p.singleton=1 AND u.id=? AND s.id=?
            AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3) FOR UPDATE`,[actor.userId,actor.sessionId]);
          const owner=ownerRows.length===1;
          if(!owner) {
            const [admin]=await conn.execute<RowDataPacket[]>(`SELECT u.id FROM users u JOIN auth_sessions s ON s.user_id=u.id
              JOIN user_role_assignments r ON r.user_id=u.id AND r.role_id='admin'
              JOIN admin_permission_grants g ON g.user_id=u.id AND g.permission='podcasts:update'
              WHERE u.id=? AND s.id=? AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3) FOR UPDATE`,[actor.userId,actor.sessionId]);
            if(admin.length!==1)throw new PodcastCreateError('FORBIDDEN');
          }
          const typed=input.value as PodcastCreateInput;
          if(typed.confirmation!==(owner?'تایید نهایی':'ارسال برای بررسی'))throw new PodcastCreateError('CONFIRMATION');
          const result=await insertPodcast(conn,actor.userId,owner,typed,media.value as StoredPodcastMedia);
          committing=true;await conn.commit();return result;
        } catch(error) {
          if(committing)throw new PodcastCommitUncertain('Commit uncertain',{cause:error});
          try {await conn.rollback()}catch(rollbackError){throw new PodcastCommitUncertain('Rollback uncertain',{cause:rollbackError})}
          if(error instanceof RelatedPodcastUnavailable)throw new PodcastCreateError('RELATED_UNAVAILABLE');
          throw error;
        }
      } finally {conn.release();}
    }
  };
}
