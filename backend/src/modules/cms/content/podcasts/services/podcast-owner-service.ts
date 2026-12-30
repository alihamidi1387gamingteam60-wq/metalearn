import {mkdir,open,unlink} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import type {Pool,PoolConnection,RowDataPacket} from 'mysql2/promise';
import {deletePodcastRows,deleteWorkingPodcastRevision,ownerPodcast,ownerPodcastDetail} from '../repositories/podcast-owner-repository.js';
import {DEFAULT_PODCAST_MEDIA_DIR} from './podcast-media-storage.js';
import {inspectPodcastAudio,inspectPodcastCover} from './podcast-media-audit.js';
import {createTargetedNotification} from '../../../../notifications/services/targeted-notification.js';

type Actor={userId:string;sessionId:string};
export class OwnerPodcastError extends Error {constructor(public readonly code:'FORBIDDEN'|'NOT_FOUND'|'CONFIRMATION'|'CONFLICT'|'UNCERTAIN'|'MEDIA_UNAVAILABLE',options?:ErrorOptions){super(code,options)}}
async function requireDetailAccess(conn:PoolConnection,actor:Actor,working:boolean) {
  const [owners]=await conn.execute<RowDataPacket[]>('SELECT user_id AS id FROM platform_owner WHERE singleton=1 FOR UPDATE');
  if(owners.length!==1)throw new OwnerPodcastError('FORBIDDEN');
  const [owner]=await conn.execute<RowDataPacket[]>(`SELECT p.user_id FROM platform_owner p JOIN users u ON u.id=p.user_id JOIN auth_sessions s ON s.user_id=u.id WHERE p.singleton=1 AND p.user_id=? AND s.id=? AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3) FOR UPDATE`,[actor.userId,actor.sessionId]);
  if(owner.length===1)return true;
  const [admins]=await conn.execute<RowDataPacket[]>(`SELECT u.id FROM users u JOIN auth_sessions s ON s.user_id=u.id JOIN user_role_assignments r ON r.user_id=u.id AND r.role_id='admin' JOIN admin_permission_grants g ON g.user_id=u.id AND g.permission=? WHERE u.id=? AND s.id=? AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3) FOR UPDATE`,[working?'podcasts:approve':'podcasts:update',actor.userId,actor.sessionId]);
  if(admins.length!==1)throw new OwnerPodcastError('FORBIDDEN');
  return false;
}
/** Own working submissions remain visible to active admins even if upload access was revoked. */
async function requireActiveAdmin(conn:PoolConnection,actor:Actor) {
  const [rows]=await conn.execute<RowDataPacket[]>(`SELECT u.id FROM users u JOIN auth_sessions s ON s.user_id=u.id JOIN user_role_assignments r ON r.user_id=u.id AND r.role_id='admin' WHERE u.id=? AND s.id=? AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3) FOR UPDATE`,[actor.userId,actor.sessionId]);
  if(rows.length!==1)throw new OwnerPodcastError('FORBIDDEN');
}
async function detailTarget(conn:PoolConnection,actor:Actor,id:string,working:boolean) {
  let owner:boolean,canReview=working,canSeeOthers=true;
  try {owner=await requireDetailAccess(conn,actor,working)}
  catch(error) {
    if(!(error instanceof OwnerPodcastError)||error.code!=='FORBIDDEN')throw error;
    await requireActiveAdmin(conn,actor);owner=false;canReview=false;canSeeOthers=false;
    if(!working) {
      const [grants]=await conn.execute<RowDataPacket[]>(`SELECT permission FROM admin_permission_grants WHERE user_id=? AND permission IN ('podcasts:edit-others','podcasts:delete') FOR UPDATE`,[actor.userId]);
      canSeeOthers=grants.length>0;
    }
  }
  const item=await ownerPodcast(conn,id,true,working);
  if(!item)return null;
  if(!owner) {
    if(!working&&(item.status!=='published'||(!canSeeOthers&&item.authorId!==actor.userId)))return null;
    if(working) {
      if(item.status!=='pending')return null;
      if(item.authorId!==actor.userId&&item.submitterId!==actor.userId&&!canReview)return null;
      if((item.authorId===actor.userId||item.submitterId===actor.userId)&&canReview) {
        try {await requireActiveAdmin(conn,actor)}catch(error){if(error instanceof OwnerPodcastError&&error.code==='FORBIDDEN')return null;throw error}
      }
    }
  }
  return {item,owner};
}
async function requireDeleteAccess(conn:PoolConnection,actor:Actor) {
  const [owners]=await conn.execute<RowDataPacket[]>('SELECT user_id AS id FROM platform_owner WHERE singleton=1 FOR UPDATE');
  if(owners.length!==1)throw new OwnerPodcastError('FORBIDDEN');
  const [accounts]=await conn.execute<RowDataPacket[]>(`SELECT u.id,
    EXISTS(SELECT 1 FROM platform_owner o WHERE o.singleton=1 AND o.user_id=u.id) AS isOwner,
    EXISTS(SELECT 1 FROM user_role_assignments r WHERE r.user_id=u.id AND r.role_id='admin') AS isAdmin,
    EXISTS(SELECT 1 FROM admin_permission_grants g WHERE g.user_id=u.id AND g.permission='podcasts:delete') AS canDeleteOthers
    FROM users u JOIN auth_sessions s ON s.user_id=u.id WHERE u.id=? AND s.id=? AND u.account_status='active' AND s.status='active' AND s.expires_at>UTC_TIMESTAMP(3) FOR UPDATE`,[actor.userId,actor.sessionId]);
  const account=accounts[0];
  if(!account||(!Number(account.isOwner)&&!Number(account.isAdmin)))throw new OwnerPodcastError('FORBIDDEN');
  return {owner:Number(account.isOwner)===1,canDeleteOthers:Number(account.canDeleteOthers)===1};
}

export async function cleanupPodcastMedia(pool:Pool,directory:string,media:Awaited<ReturnType<typeof deletePodcastRows>>,journal:string|undefined) {
      let cleanupComplete=true;
      const keyPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
      const files=new Map<string,{key:string;kind:'audio'|'cover';format?:'mp3'|'m4a'}>();
      for(const m of media){if(m.audioKey&&m.audioFormat)files.set(`audio:${m.audioKey}:${m.audioFormat}`,{key:m.audioKey,kind:'audio',format:m.audioFormat});if(m.coverKey)files.set(`cover:${m.coverKey}`,{key:m.coverKey,kind:'cover'})}
      for(const file of files.values())try {
        if(!keyPattern.test(file.key)||(file.kind==='audio'&&!['mp3','m4a'].includes(file.format??''))){cleanupComplete=false;continue}
        const [refs]=await pool.execute<RowDataPacket[]>(`SELECT id FROM podcast_revisions WHERE ${file.kind==='audio'?'audio_key':'cover_key'}=? LIMIT 1`,[file.key]);
        if(refs.length)continue;
        await unlink(join(directory,file.kind==='audio'?'audio':'covers',`${file.key}.${file.kind==='audio'?file.format:'webp'}`)).catch(error=>{if(error.code!=='ENOENT')throw error});
      } catch {cleanupComplete=false}
      if(cleanupComplete&&journal)try{await unlink(journal)}catch{cleanupComplete=false}
      return {cleanupComplete};
}
export function createPodcastOwnerService(pool:Pool,directory=DEFAULT_PODCAST_MEDIA_DIR) {
  return {
    mediaDirectory:directory,
    async detail(actor:Actor,id:string,working=false) {
      const conn=await pool.getConnection();try{await conn.beginTransaction();try{const target=await detailTarget(conn,actor,id,working);const item=target?await ownerPodcastDetail(conn,id,working):null;await conn.commit();if(!item||!target)return item;return {...item,feedback:!target.owner&&!working?null:item.feedback,comparisonRevisionId:working&&target.item.status==='pending'?target.item.revisionId:null,reviewRevisionId:working&&target.item.status==='pending'&&target.item.authorId!==actor.userId&&target.item.submitterId!==actor.userId?target.item.revisionId:null}}catch(e){await conn.rollback();throw e}}finally{conn.release()}
    },
    // Compare only a still-pending revision with its current publication under the same access lock.
    async comparison(actor:Actor,id:string,expected:string) {
      const conn=await pool.getConnection();try{await conn.beginTransaction();try{
        const target=await detailTarget(conn,actor,id,true);
        if(!target||target.item.status!=='pending'||target.item.revisionId!==expected)throw new OwnerPodcastError('CONFLICT');
        const [rows]=await conn.execute<RowDataPacket[]>(`SELECT pub.revision_id AS publishedRevision, prior.audio_key = proposed.audio_key AND prior.audio_format = proposed.audio_format AS sameAudio, prior.cover_key = proposed.cover_key AS sameCover FROM podcast_publications pub JOIN podcast_revisions prior ON prior.id=pub.revision_id AND prior.podcast_id=pub.podcast_id JOIN podcast_revisions proposed ON proposed.id=? AND proposed.podcast_id=pub.podcast_id WHERE pub.podcast_id=?`,[expected,id]);
        if(!rows.length){await conn.commit();return null}
        const before=await ownerPodcastDetail(conn,id,false);const after=await ownerPodcastDetail(conn,id,true);
        if(!before||!after)throw new OwnerPodcastError('CONFLICT');
        await conn.commit();return {before,after,mediaChanged:{audio:!rows[0].sameAudio,cover:!rows[0].sameCover}};
      }catch(error){await conn.rollback();throw error}}finally{conn.release()}
    },
    async comparisonMedia(actor:Actor,id:string,expected:string,side:'before'|'after') {
      const conn=await pool.getConnection();try{await conn.beginTransaction();try{
        const target=await detailTarget(conn,actor,id,true);
        if(!target||target.item.status!=='pending'||target.item.revisionId!==expected)throw new OwnerPodcastError('CONFLICT');
        const [rows]=await conn.execute<RowDataPacket[]>(`SELECT r.audio_key AS audioKey,r.audio_format AS audioFormat,r.cover_key AS coverKey FROM podcast_publications pub JOIN podcast_revisions r ON r.id=${side==='before'?'pub.revision_id':'?'} AND r.podcast_id=pub.podcast_id WHERE pub.podcast_id=?`,side==='before'?[id]:[expected,id]);
        await conn.commit();return rows[0]??null;
      }catch(error){await conn.rollback();throw error}}finally{conn.release()}
    },
    async media(actor:Actor,id:string,working=false) {
      const conn=await pool.getConnection();try{await conn.beginTransaction();try{const target=await detailTarget(conn,actor,id,working);if(!target){await conn.commit();return null}const [rows]=await conn.execute<RowDataPacket[]>(`SELECT r.audio_key AS audioKey,r.audio_format AS audioFormat,r.cover_key AS coverKey FROM podcasts p LEFT JOIN podcast_publications pub ON pub.podcast_id=p.id LEFT JOIN podcast_working_copies w ON w.podcast_id=p.id JOIN podcast_revisions r ON r.id=${working?'COALESCE(w.revision_id,pub.revision_id)':'COALESCE(pub.revision_id,w.revision_id)'} AND r.podcast_id=p.id WHERE p.id=?`,[id]);await conn.commit();return rows[0]??null}catch(e){await conn.rollback();throw e}}finally{conn.release()}
    },
    async approve(actor:Actor,id:string,revisionId:string) {
      const conn=await pool.getConnection();let committing=false,journal:string|undefined;
      let media:Awaited<ReturnType<typeof deletePodcastRows>>=[];
      try {await conn.beginTransaction();try {
        await requireDetailAccess(conn,actor,true);
        const item=await ownerPodcast(conn,id,true,true);
        if(!item)throw new OwnerPodcastError('NOT_FOUND');
        if(item.authorId===actor.userId||item.submitterId===actor.userId)throw new OwnerPodcastError('FORBIDDEN');
        if(item.status!=='pending'||item.revisionId!==revisionId)throw new OwnerPodcastError('CONFLICT');
        const [audio]=await conn.execute<RowDataPacket[]>('SELECT audio_key AS audioKey,audio_format AS audioFormat,audio_bytes AS audioBytes,cover_key AS coverKey FROM podcast_revisions WHERE id=? AND podcast_id=? FOR UPDATE',[revisionId,id]);
        if(audio.length!==1||await inspectPodcastAudio(join(directory,'audio'),audio[0] as {audioKey:string|null;audioFormat:string|null;audioBytes:number|null})!=='ok'||!await inspectPodcastCover(join(directory,'covers'),audio[0].coverKey))throw new OwnerPodcastError('MEDIA_UNAVAILABLE');
        const [old]=await conn.execute<RowDataPacket[]>('SELECT revision_id AS revisionId FROM podcast_publications WHERE podcast_id=? FOR UPDATE',[id]);
        if(old.length && old[0].revisionId===revisionId)throw new OwnerPodcastError('CONFLICT');
        await conn.execute(`INSERT INTO podcast_publications (podcast_id,revision_id,published_by,published_at) VALUES (?,?,?,UTC_TIMESTAMP(3)) ON DUPLICATE KEY UPDATE revision_id=VALUES(revision_id),published_by=VALUES(published_by),published_at=VALUES(published_at)`,[id,revisionId,actor.userId]);
        await conn.execute("DELETE FROM podcast_working_copies WHERE podcast_id=? AND revision_id=? AND status='pending'",[id,revisionId]);
        if(old.length) {
          media=await deleteWorkingPodcastRevision(conn,id,old[0].revisionId);
          const journalDir=join(directory,'deletion-journal');await mkdir(journalDir,{recursive:true,mode:0o700});journal=join(journalDir,`${randomUUID()}.json`);
          const handle=await open(journal,'wx',0o600);try{await handle.writeFile(JSON.stringify({podcastId:id,media}));await handle.sync()}finally{await handle.close()}
        }
        committing=true;await conn.commit();
      } catch(error){if(committing)throw new OwnerPodcastError('UNCERTAIN',{cause:error});try{await conn.rollback()}catch(rollbackError){throw new OwnerPodcastError('UNCERTAIN',{cause:rollbackError})}if(journal)await unlink(journal).catch(()=>{});throw error}}finally{conn.release()}
      const cleanup=journal?await cleanupPodcastMedia(pool,directory,media,journal):{cleanupComplete:true};
      return {status:'published' as const,cleanupComplete:cleanup.cleanupComplete};
    },
    async reject(actor:Actor,id:string,revisionId:string,reason:string) {
      const conn=await pool.getConnection();let committing=false,journal:string|undefined;
      let media:Awaited<ReturnType<typeof deletePodcastRows>>=[];
      try {await conn.beginTransaction();try {
        await requireDetailAccess(conn,actor,true);
        const item=await ownerPodcast(conn,id,true,true);
        if(!item)throw new OwnerPodcastError('NOT_FOUND');
        if(item.authorId===actor.userId||item.submitterId===actor.userId)throw new OwnerPodcastError('FORBIDDEN');
        if(item.status!=='pending'||item.revisionId!==revisionId)throw new OwnerPodcastError('CONFLICT');
        const [sender]=await conn.execute<RowDataPacket[]>('SELECT display_name AS name FROM users WHERE id=? FOR UPDATE',[actor.userId]);
        if(sender.length!==1)throw new OwnerPodcastError('FORBIDDEN');
        await createTargetedNotification(conn,actor.userId,String(sender[0].name),`پادکست «${item.title}» رد شد.\nدلیل رد: ${reason}`,[item.authorId,item.submitterId].filter((id):id is string=>Boolean(id)));
        const [published]=await conn.execute<RowDataPacket[]>('SELECT revision_id AS revisionId FROM podcast_publications WHERE podcast_id=? FOR UPDATE',[id]);
        if(!published.length) media=await deletePodcastRows(conn,id);
        else {
          if(published[0].revisionId===revisionId)throw new OwnerPodcastError('CONFLICT');
          media=await deleteWorkingPodcastRevision(conn,id,revisionId);
        }
        const journalDir=join(directory,'deletion-journal');await mkdir(journalDir,{recursive:true,mode:0o700});journal=join(journalDir,`${randomUUID()}.json`);
        const handle=await open(journal,'wx',0o600);try{await handle.writeFile(JSON.stringify({podcastId:id,media}));await handle.sync()}finally{await handle.close()}
        committing=true;await conn.commit();
      }catch(error){if(committing)throw new OwnerPodcastError('UNCERTAIN',{cause:error});try{await conn.rollback()}catch(rollbackError){throw new OwnerPodcastError('UNCERTAIN',{cause:rollbackError})}if(journal)await unlink(journal).catch(()=>{});throw error}}finally{conn.release()}
      return cleanupPodcastMedia(pool,directory,media,journal);
    },
    async remove(actor:Actor,id:string,confirmTitle:string) {
      const conn=await pool.getConnection();let committing=false;
      let media:Awaited<ReturnType<typeof deletePodcastRows>>;let journal:string|undefined;
      try {await conn.beginTransaction();try{const access=await requireDeleteAccess(conn,actor);const item=await ownerPodcast(conn,id,true);if(!item)throw new OwnerPodcastError('NOT_FOUND');if(!access.owner && (item.status!=='published' || (item.authorId!==actor.userId && !access.canDeleteOthers)))throw new OwnerPodcastError('FORBIDDEN');if(item.title!==confirmTitle){const working=await ownerPodcast(conn,id,true,true);if(!working||working.title!==confirmTitle)throw new OwnerPodcastError('CONFIRMATION')}media=await deletePodcastRows(conn,id);
        // Preserve keys before committing: a crash or uncertain commit must remain recoverable.
        const journalDir=join(directory,'deletion-journal');await mkdir(journalDir,{recursive:true,mode:0o700});journal=join(journalDir,`${randomUUID()}.json`);
        const handle=await open(journal,'wx',0o600);try{await handle.writeFile(JSON.stringify({podcastId:id,media}));await handle.sync()}finally{await handle.close()}
        committing=true;await conn.commit()}catch(error){if(committing)throw new OwnerPodcastError('UNCERTAIN',{cause:error});try{await conn.rollback()}catch(rollbackError){throw new OwnerPodcastError('UNCERTAIN',{cause:rollbackError})}if(journal)await unlink(journal).catch(()=>{});throw error}}finally{conn.release()}
      return cleanupPodcastMedia(pool,directory,media,journal);
    }
  };
}
export type PodcastOwnerService=ReturnType<typeof createPodcastOwnerService>;
