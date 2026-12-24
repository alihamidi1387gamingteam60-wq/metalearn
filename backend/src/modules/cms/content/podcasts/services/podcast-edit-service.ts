import {randomUUID} from 'node:crypto';
import {mkdir,open,unlink} from 'node:fs/promises';
import {join} from 'node:path';
import type {Pool,RowDataPacket} from 'mysql2/promise';
import {createPodcastSchema,storedPodcastMediaSchema} from '../validators/podcast-create-validators.js';
import {insertPodcastRevision,RelatedPodcastUnavailable} from '../repositories/podcast-create-repository.js';
import {cleanupPodcastMedia} from './podcast-owner-service.js';
import {DEFAULT_PODCAST_MEDIA_DIR} from './podcast-media-storage.js';
import {PodcastCommitUncertain,type PodcastCreateInput,type StoredPodcastMedia} from './podcast-create-service.js';

type Actor={userId:string;sessionId:string};
type Replacement={audio?:Pick<StoredPodcastMedia,'audioKey'|'audioFormat'|'audioBytes'>;coverKey?:string};
export class PodcastEditError extends Error {
  constructor(public readonly code:'INVALID'|'FORBIDDEN'|'NOT_FOUND'|'CONFLICT'|'CONFIRMATION'|'RELATED_UNAVAILABLE'){super(code)}
}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Internal writer only. Replacement media must be generated and owned by server-side intake;
 * HTTP clients must never be allowed to supply storage keys. */
export function createPodcastEditor(pool:Pool,directory=DEFAULT_PODCAST_MEDIA_DIR) {
  return {async submit(actor:Actor,podcastId:string,expectedRevision:string,rawInput:unknown,replacement:Replacement={}) {
    const validated=createPodcastSchema.validate(rawInput);
    if(validated.error||!uuid.test(podcastId)||!uuid.test(expectedRevision))throw new PodcastEditError('INVALID');
    const input=validated.value as PodcastCreateInput;
    const conn=await pool.getConnection();let committing=false,journal:string|undefined;
    let oldMedia:{audioKey:string|null;audioFormat:'mp3'|'m4a'|null;coverKey:string|null}[]=[];
    let status:'published'|'pending'='pending';
    try {
      await conn.beginTransaction();
      try {
        const [owners]=await conn.execute<RowDataPacket[]>('SELECT user_id AS id FROM platform_owner WHERE singleton=1 FOR UPDATE');
        if(owners.length!==1)throw new PodcastEditError('FORBIDDEN');
        const [accounts]=await conn.execute<RowDataPacket[]>(`SELECT u.id,
          EXISTS(SELECT 1 FROM platform_owner o WHERE o.singleton=1 AND o.user_id=u.id) AS isOwner,
          EXISTS(SELECT 1 FROM user_role_assignments r WHERE r.user_id=u.id AND r.role_id='admin') AS isAdmin,
          EXISTS(SELECT 1 FROM admin_permission_grants g WHERE g.user_id=u.id AND g.permission='podcasts:edit-others') AS canEditOthers
          FROM users u JOIN auth_sessions s ON s.user_id=u.id WHERE u.id=? AND s.id=?
          AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3) FOR UPDATE`,[actor.userId,actor.sessionId]);
        if(accounts.length!==1)throw new PodcastEditError('FORBIDDEN');
        const [rows]=await conn.execute<RowDataPacket[]>(`SELECT p.author_id AS authorId,pub.revision_id AS revisionId,
          r.audio_key AS audioKey,r.audio_format AS audioFormat,r.audio_bytes AS audioBytes,r.cover_key AS coverKey
          FROM podcasts p JOIN podcast_publications pub ON pub.podcast_id=p.id
          JOIN podcast_revisions r ON r.id=pub.revision_id AND r.podcast_id=p.id WHERE p.id=? FOR UPDATE`,[podcastId]);
        if(rows.length!==1)throw new PodcastEditError('NOT_FOUND');
        const account=accounts[0],previous=rows[0],owner=Number(account.isOwner)===1;
        if(!owner&&!(Number(account.isAdmin)===1&&(previous.authorId===actor.userId||Number(account.canEditOthers)===1)))throw new PodcastEditError('FORBIDDEN');
        if(input.confirmation!==(owner?'تایید نهایی':'ارسال برای بررسی'))throw new PodcastEditError('CONFIRMATION');
        const [working]=await conn.execute<RowDataPacket[]>('SELECT revision_id AS revisionId FROM podcast_working_copies WHERE podcast_id=? FOR UPDATE',[podcastId]);
        if(working.length||String(previous.revisionId).toLowerCase()!==expectedRevision.toLowerCase())throw new PodcastEditError('CONFLICT');
        const media={audioKey:replacement.audio?.audioKey??previous.audioKey,audioFormat:replacement.audio?.audioFormat??previous.audioFormat,audioBytes:replacement.audio?.audioBytes??previous.audioBytes,coverKey:replacement.coverKey??previous.coverKey};
        const checked=storedPodcastMediaSchema.validate(media,{convert:false});if(checked.error)throw new PodcastEditError('INVALID');
        const revisionId=await insertPodcastRevision(conn,podcastId,input,checked.value as StoredPodcastMedia);
        if(owner) {
          await conn.execute('UPDATE podcast_publications SET revision_id=?,published_by=?,published_at=UTC_TIMESTAMP(3) WHERE podcast_id=?',[revisionId,actor.userId,podcastId]);
          const [tags]=await conn.execute<RowDataPacket[]>('SELECT tag_id AS id FROM podcast_revision_tags WHERE revision_id=?',[previous.revisionId]);
          await conn.execute('DELETE FROM podcast_related WHERE revision_id=?',[previous.revisionId]);
          await conn.execute('DELETE FROM podcast_revision_tags WHERE revision_id=?',[previous.revisionId]);
          await conn.execute('DELETE FROM podcast_revisions WHERE id=? AND podcast_id=?',[previous.revisionId,podcastId]);
          for(const tag of tags)await conn.execute('DELETE FROM podcast_tags WHERE id=? AND NOT EXISTS (SELECT 1 FROM podcast_revision_tags WHERE tag_id=?)',[tag.id,tag.id]);
          oldMedia=[{audioKey:previous.audioKey,audioFormat:previous.audioFormat,coverKey:previous.coverKey}];
          const folder=join(directory,'deletion-journal');await mkdir(folder,{recursive:true,mode:0o700});journal=join(folder,`${randomUUID()}.json`);
          const file=await open(journal,'wx',0o600);try{await file.writeFile(JSON.stringify({podcastId,media:oldMedia}));await file.sync()}finally{await file.close()}
          status='published';
        } else {
          await conn.execute("INSERT INTO podcast_working_copies (podcast_id,revision_id,status,submitted_at,submitted_by) VALUES (?,?,'pending',UTC_TIMESTAMP(3),?)",[podcastId,revisionId,actor.userId]);
        }
        await conn.execute('UPDATE podcasts SET updated_at=UTC_TIMESTAMP(3) WHERE id=?',[podcastId]);
        committing=true;await conn.commit();
      } catch(error) {
        if(committing)throw new PodcastCommitUncertain();
        try{await conn.rollback()}catch{throw new PodcastCommitUncertain()}
        if(journal)await unlink(journal).catch(()=>{});
        if(error instanceof RelatedPodcastUnavailable)throw new PodcastEditError('RELATED_UNAVAILABLE');
        throw error;
      }
    } finally {conn.release()}
    const cleanup=status==='published'?await cleanupPodcastMedia(pool,directory,oldMedia as Parameters<typeof cleanupPodcastMedia>[2],journal):{cleanupComplete:true};
    return {status,cleanupComplete:cleanup.cleanupComplete};
  }};
}
