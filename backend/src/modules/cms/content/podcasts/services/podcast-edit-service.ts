import {randomUUID} from 'node:crypto';
import {mkdir,open,unlink} from 'node:fs/promises';
import {join} from 'node:path';
import type {Pool,RowDataPacket} from 'mysql2/promise';
import {createPodcastSchema,storedPodcastMediaSchema} from '../validators/podcast-create-validators.js';
import {insertPodcastRevision,RelatedPodcastUnavailable} from '../repositories/podcast-create-repository.js';
import {deleteWorkingPodcastRevision} from '../repositories/podcast-owner-repository.js';
import {inspectPodcastAudio,inspectPodcastCover} from './podcast-media-audit.js';
import {cleanupPodcastMedia} from './podcast-owner-service.js';
import {DEFAULT_PODCAST_MEDIA_DIR} from './podcast-media-storage.js';
import {PodcastCommitUncertain,type PodcastCreateInput,type StoredPodcastMedia} from './podcast-create-service.js';

type Actor={userId:string;sessionId:string};
type Replacement={audio?:Pick<StoredPodcastMedia,'audioKey'|'audioFormat'|'audioBytes'|'audioDurationMs'>;coverKey?:string};
export class PodcastEditError extends Error {
  constructor(public readonly code:'INVALID'|'FORBIDDEN'|'NOT_FOUND'|'CONFLICT'|'CONFIRMATION'|'RELATED_UNAVAILABLE'|'MEDIA_UNAVAILABLE'){super(code)}
}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;


/** Lock all permission and target rows for a fresh decision. */
async function lockEditTarget(conn:import('mysql2/promise').PoolConnection,actor:Actor,podcastId:string) {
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
          r.title,r.description,r.audio_key AS audioKey,r.audio_format AS audioFormat,r.audio_bytes AS audioBytes,r.audio_duration_ms AS audioDurationMs,r.cover_key AS coverKey
          FROM podcasts p JOIN podcast_publications pub ON pub.podcast_id=p.id
          JOIN podcast_revisions r ON r.id=pub.revision_id AND r.podcast_id=p.id WHERE p.id=? FOR UPDATE`,[podcastId]);
        if(rows.length!==1)throw new PodcastEditError('NOT_FOUND');
        const account=accounts[0],previous=rows[0],owner=Number(account.isOwner)===1;
        if(!owner&&!(Number(account.isAdmin)===1&&(previous.authorId===actor.userId||Number(account.canEditOthers)===1)))throw new PodcastEditError('FORBIDDEN');
        const [working]=await conn.execute<RowDataPacket[]>('SELECT revision_id AS revisionId FROM podcast_working_copies WHERE podcast_id=? FOR UPDATE',[podcastId]);
        return {previous,owner,hasPending:working.length>0};
}
/** The reviewer may only modify the exact pending revision submitted by another person. */
async function lockReviewTarget(conn:import('mysql2/promise').PoolConnection,actor:Actor,podcastId:string) {
  const [owners]=await conn.execute<RowDataPacket[]>('SELECT user_id AS id FROM platform_owner WHERE singleton=1 FOR UPDATE');
  if(owners.length!==1)throw new PodcastEditError('FORBIDDEN');
  const [accounts]=await conn.execute<RowDataPacket[]>(`SELECT u.id FROM users u JOIN auth_sessions s ON s.user_id=u.id
    WHERE u.id=? AND s.id=? AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3)
    AND (EXISTS(SELECT 1 FROM platform_owner o WHERE o.singleton=1 AND o.user_id=u.id) OR
    (EXISTS(SELECT 1 FROM user_role_assignments a WHERE a.user_id=u.id AND a.role_id='admin') AND EXISTS(SELECT 1 FROM admin_permission_grants g WHERE g.user_id=u.id AND g.permission='podcasts:approve'))) FOR UPDATE`,[actor.userId,actor.sessionId]);
  if(accounts.length!==1)throw new PodcastEditError('FORBIDDEN');
  const [rows]=await conn.execute<RowDataPacket[]>(`SELECT p.author_id AS authorId,w.submitted_by AS submitterId,w.status,w.revision_id AS revisionId,
    r.title,r.description,r.audio_key AS audioKey,r.audio_format AS audioFormat,r.audio_bytes AS audioBytes,r.audio_duration_ms AS audioDurationMs,r.cover_key AS coverKey
    FROM podcasts p JOIN podcast_working_copies w ON w.podcast_id=p.id JOIN podcast_revisions r ON r.id=w.revision_id AND r.podcast_id=p.id WHERE p.id=? FOR UPDATE`,[podcastId]);
  const previous=rows[0];if(!previous)throw new PodcastEditError('NOT_FOUND');
  if(String(previous.authorId).toLowerCase()===actor.userId.toLowerCase()||String(previous.submitterId??'').toLowerCase()===actor.userId.toLowerCase())throw new PodcastEditError('FORBIDDEN');
  if(previous.status!=='pending')throw new PodcastEditError('CONFLICT');
  return {previous,owner:true,hasPending:false};
}
/** Internal writer only. Replacement media must be generated and owned by server-side intake;
 * HTTP clients must never be allowed to supply storage keys. */
export function createPodcastEditor(pool:Pool,directory=DEFAULT_PODCAST_MEDIA_DIR,inspectMedia: (directory:string,media:StoredPodcastMedia)=>Promise<boolean> = async (dir,media)=>
  (await inspectPodcastAudio(join(dir,'audio'),media))==='ok' && await inspectPodcastCover(join(dir,'covers'),media.coverKey)) {
  return {
  /** Cheap preflight before multipart intake; submit rechecks all permissions and revision under lock. */
  async preflight(actor:Actor,podcastId:string,review=false) {
    if(!uuid.test(podcastId))throw new PodcastEditError('INVALID');
    const conn=await pool.getConnection();try{await conn.beginTransaction();try{
      const {hasPending}=await (review?lockReviewTarget(conn,actor,podcastId):lockEditTarget(conn,actor,podcastId));
      await conn.commit();return {hasPending};
    }catch(error){await conn.rollback();throw error}}finally{conn.release()}
  },
  async detail(actor:Actor,podcastId:string) {
    if(!uuid.test(podcastId))throw new PodcastEditError('INVALID');
    const conn=await pool.getConnection();try{await conn.beginTransaction();try{
      const {previous,owner,hasPending}=await lockEditTarget(conn,actor,podcastId);
      const [tags]=await conn.execute<RowDataPacket[]>('SELECT t.name FROM podcast_revision_tags rt JOIN podcast_tags t ON t.id=rt.tag_id WHERE rt.revision_id=? ORDER BY t.name',[previous.revisionId]);
      const [related]=await conn.execute<RowDataPacket[]>(`SELECT p.id,r.title,u.display_name AS authorName FROM podcast_related rel JOIN podcast_publications pub ON pub.podcast_id=rel.related_podcast_id JOIN podcasts p ON p.id=pub.podcast_id JOIN users u ON u.id=p.author_id JOIN podcast_revisions r ON r.id=pub.revision_id AND r.podcast_id=p.id WHERE rel.revision_id=? ORDER BY rel.position`,[previous.revisionId]);
      await conn.commit();return {revisionId:previous.revisionId,title:previous.title,description:previous.description,tags:tags.map(t=>t.name),related:related.map(({id,title,authorName})=>({id,title,authorName})),hasPending,owner};
    }catch(error){await conn.rollback();throw error}}finally{conn.release()}
  },
  async submit(actor:Actor,podcastId:string,expectedRevision:string,rawInput:unknown,replacement:Replacement={},review=false) {
    const validated=createPodcastSchema.validate(rawInput);
    if(validated.error||!uuid.test(podcastId)||!uuid.test(expectedRevision))throw new PodcastEditError('INVALID');
    const input=validated.value as PodcastCreateInput;
    const conn=await pool.getConnection();let committing=false,journal:string|undefined;
    let oldMedia:{audioKey:string|null;audioFormat:'mp3'|'m4a'|null;coverKey:string|null}[]=[];
    let status:'published'|'pending'='pending';
    try {
      await conn.beginTransaction();
      try {
        const {previous,owner,hasPending}=await (review?lockReviewTarget(conn,actor,podcastId):lockEditTarget(conn,actor,podcastId));
        if(input.confirmation!==(owner?'تایید نهایی':'ارسال برای بررسی'))throw new PodcastEditError('CONFIRMATION');
        if(hasPending||String(previous.revisionId).toLowerCase()!==expectedRevision.toLowerCase())throw new PodcastEditError('CONFLICT');
        const media={audioKey:replacement.audio?.audioKey??previous.audioKey,audioFormat:replacement.audio?.audioFormat??previous.audioFormat,audioBytes:replacement.audio?.audioBytes??previous.audioBytes,audioDurationMs:replacement.audio?replacement.audio.audioDurationMs??null:previous.audioDurationMs??null,coverKey:replacement.coverKey??previous.coverKey};
        const checked=storedPodcastMediaSchema.validate(media,{convert:false});if(checked.error)throw new PodcastEditError('INVALID');
        if(!await inspectMedia(directory,checked.value as StoredPodcastMedia))throw new PodcastEditError('MEDIA_UNAVAILABLE');
        const revisionId=await insertPodcastRevision(conn,podcastId,input,checked.value as StoredPodcastMedia);
        if(review) {
          const [priorPublication]=await conn.execute<RowDataPacket[]>('SELECT revision_id AS revisionId FROM podcast_publications WHERE podcast_id=? FOR UPDATE',[podcastId]);
          await conn.execute(`INSERT INTO podcast_publications (podcast_id,revision_id,published_by,published_at) VALUES (?,?,?,UTC_TIMESTAMP(3)) ON DUPLICATE KEY UPDATE revision_id=VALUES(revision_id),published_by=VALUES(published_by),published_at=VALUES(published_at)`,[podcastId,revisionId,actor.userId]);
          await conn.execute("DELETE FROM podcast_working_copies WHERE podcast_id=? AND revision_id=? AND status='pending'",[podcastId,expectedRevision]);
          for(const oldId of new Set([expectedRevision,...priorPublication.map(row=>String(row.revisionId))])) {
            if(oldId.toLowerCase()===revisionId.toLowerCase())throw new PodcastEditError('CONFLICT');
            oldMedia.push(...await deleteWorkingPodcastRevision(conn,podcastId,oldId));
          }
          const folder=join(directory,'deletion-journal');await mkdir(folder,{recursive:true,mode:0o700});journal=join(folder,`${randomUUID()}.json`);
          const file=await open(journal,'wx',0o600);try{await file.writeFile(JSON.stringify({podcastId,media:oldMedia}));await file.sync()}finally{await file.close()}
          status='published';
        } else if(owner) {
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
          await conn.execute("INSERT INTO podcast_working_copies (podcast_id,revision_id,status,submitted_at,submitted_by) VALUES (?,?,'pending',CURRENT_TIMESTAMP(3),?)",[podcastId,revisionId,actor.userId]);
        }
        await conn.execute('UPDATE podcasts SET updated_at=UTC_TIMESTAMP(3) WHERE id=?',[podcastId]);
        committing=true;await conn.commit();
      } catch(error) {
        if(committing)throw new PodcastCommitUncertain('Commit uncertain',{cause:error});
        try{await conn.rollback()}catch(rollbackError){throw new PodcastCommitUncertain('Rollback uncertain',{cause:rollbackError})}
        if(journal)await unlink(journal).catch(()=>{});
        if(error instanceof RelatedPodcastUnavailable)throw new PodcastEditError('RELATED_UNAVAILABLE');
        throw error;
      }
    } finally {conn.release()}
    const cleanup=status==='published'?await cleanupPodcastMedia(pool,directory,oldMedia as Parameters<typeof cleanupPodcastMedia>[2],journal):{cleanupComplete:true};
    return {status,cleanupComplete:cleanup.cleanupComplete};
  }};
}
