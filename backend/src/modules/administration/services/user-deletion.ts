import {randomUUID} from 'node:crypto';
import {deleteAuthorCommentTrees} from '../../comments/repositories/comment-deletion.js';
import {mkdir,open,unlink} from 'node:fs/promises';
import {join} from 'node:path';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import {deletePodcastRows,deleteWorkingPodcastRevision,type MediaRow} from '../../cms/content/podcasts/repositories/podcast-owner-repository.js';
import {cleanupPodcastMedia} from '../../cms/content/podcasts/services/podcast-owner-service.js';
import {DEFAULT_PODCAST_MEDIA_DIR} from '../../cms/content/podcasts/services/podcast-media-storage.js';
import type { AvatarPhotos } from '../../auth/services/avatar-photo.js';
import { lockStaffAction } from './staff-authorization.js';

type Actor = { userId:string; sessionId:string };
interface Target extends RowDataPacket { display_name:string; avatar_photo_key:string|null }

/** Delete only explicitly-owned, currently implemented records. Unknown foreign keys fail closed. */
export function createUserDeletion(pool:Pool, photos?:Pick<AvatarPhotos, 'remove'>, mediaDirectory=DEFAULT_PODCAST_MEDIA_DIR) {
  return async (actor:Actor, id:string, confirmedName:string, staff=false) => {
    const conn=await pool.getConnection();let journal:string|undefined,committing=false;const media:MediaRow[]=[];
    try {
      await conn.beginTransaction();
      try {
        if (staff) {
          const allowed=await lockStaffAction(conn,actor,id,'users:delete');
          if (allowed!=='ok') { await conn.rollback(); return allowed; }
        } else {
          const [owner]=await conn.execute<RowDataPacket[]>("SELECT p.user_id FROM platform_owner p JOIN users u ON u.id=p.user_id JOIN auth_sessions s ON s.user_id=u.id WHERE p.singleton=1 AND p.user_id=? AND u.account_status='active' AND s.id=? AND s.status='active' AND s.expires_at>CURRENT_TIMESTAMP(3) FOR UPDATE",[actor.userId,actor.sessionId]);
          if(owner.length!==1) { await conn.rollback(); return 'unauthorized' as const; }
        }
        if(actor.userId===id) { await conn.rollback(); return 'conflict' as const; }
        const [users]=await conn.execute<Target[]>('SELECT display_name, avatar_photo_key FROM users WHERE id=? FOR UPDATE',[id]);
        if(!users.length) { await conn.rollback(); return 'not_found' as const; }
        if(users[0].display_name!==confirmedName) { await conn.rollback(); return 'conflict' as const; }
        if(users[0].avatar_photo_key && !photos) throw new Error('Photo storage unavailable');

        // Lock the account before inspecting content: creators revalidate the same account
        // inside their transaction. Remove only this author's content, never another's.
        const [podcasts]=await conn.execute<RowDataPacket[]>('SELECT id FROM podcasts WHERE author_id=? ORDER BY id FOR UPDATE',[id]);
        for(const podcast of podcasts)media.push(...await deletePodcastRows(conn,podcast.id));
        await deleteAuthorCommentTrees(conn,id);
        // Remove this user's pending edits of other authors' published podcasts, without
        // deleting those podcasts or their public revisions. Media is journaled below.
        const [submitted]=await conn.execute<RowDataPacket[]>(`SELECT w.podcast_id AS podcastId,w.revision_id AS revisionId
          FROM podcast_working_copies w JOIN podcasts p ON p.id=w.podcast_id
          WHERE w.submitted_by=? AND p.author_id<>? ORDER BY w.podcast_id FOR UPDATE`,[id,id]);
        for(const row of submitted)media.push(...await deleteWorkingPodcastRevision(conn,row.podcastId,row.revisionId));
        await conn.execute('UPDATE podcast_working_copies SET reviewer_id=NULL WHERE reviewer_id=?',[id]);
        await conn.execute('UPDATE podcast_publications SET published_by=NULL WHERE published_by=?',[id]);
        // Delete messages sent by the user and targeted messages whose only recipient is
        // the user. Cascading recipients preserve messages targeted at other recipients.
        await conn.execute('DELETE FROM notifications WHERE sender_id=?',[id]);
        await conn.execute(`DELETE n FROM notifications n JOIN notification_recipients r ON r.notification_id=n.id
          WHERE r.user_id=? AND n.audience='targeted' AND NOT EXISTS
          (SELECT 1 FROM notification_recipients other WHERE other.notification_id=n.id AND other.user_id<>?)`,[id,id]);
        await conn.execute('DELETE FROM notification_recipients WHERE user_id=?',[id]);
        if(media.length){
          const dir=join(mediaDirectory,'deletion-journal');await mkdir(dir,{recursive:true,mode:0o700});journal=join(dir,`${randomUUID()}.json`);
          const file=await open(journal,'wx',0o600);try{await file.writeFile(JSON.stringify({media}));await file.sync()}finally{await file.close()}
        }

        // Delete dependants before parents. Data for other users is not removed unless an
        // audit row names this user as actor or target, per the requested erasure policy.
        const statements:[string,string[]][] = [
          ["DELETE g FROM google_pending_registrations g JOIN external_identities e ON e.provider_subject=g.subject AND e.provider='google' WHERE e.user_id=?",[id]],
          ['DELETE FROM registration_flows WHERE user_id=?',[id]],
          ['DELETE FROM recovery_flows WHERE user_id=?',[id]],
          ['DELETE FROM password_reset_grants WHERE user_id=?',[id]],
          ['DELETE FROM auth_challenges WHERE user_id=?',[id]],
          ['DELETE FROM pending_contacts WHERE user_id=?',[id]],
          ['DELETE FROM security_notifications WHERE user_id=?',[id]],
          ['DELETE r FROM refresh_tokens r JOIN auth_sessions s ON s.id=r.session_id WHERE s.user_id=?',[id]],
          ['DELETE FROM auth_sessions WHERE user_id=?',[id]],
          ['DELETE FROM admin_permission_grants WHERE user_id=?',[id]],
          ['DELETE FROM admin_access WHERE user_id=?',[id]],
          ['DELETE FROM access_audit WHERE actor_id=? OR target_id=?',[id,id]],
          ['DELETE FROM demo_wallet_entries WHERE user_id=?',[id]],
          ['DELETE FROM user_role_assignments WHERE user_id=?',[id]],
          ['DELETE FROM password_credentials WHERE user_id=?',[id]],
          ['DELETE FROM external_identities WHERE user_id=?',[id]],
          ['DELETE FROM user_contacts WHERE user_id=?',[id]],
          ['DELETE FROM users WHERE id=?',[id]]
        ];
        for(const [sql,args] of statements) await conn.execute(sql,args);
        // DB and filesystem have no shared transaction: remove only after SQL succeeds,
        // before commit. A later commit failure may leave the account without its photo;
        // remove is idempotent so the operator can retry. Never claim success on an error.
        if(users[0].avatar_photo_key) await photos!.remove(users[0].avatar_photo_key);
        committing=true;await conn.commit();
      } catch(error) {
        if(!committing){try {await conn.rollback()}catch{throw error}if(journal)await unlink(journal).catch(()=>{})}
        // On uncertain commit leave the journal and never remove podcast media.
        throw error;
      }
    } finally { conn.release(); }
    if(media.length){const result=await cleanupPodcastMedia(pool,mediaDirectory,media,journal);if(!result.cleanupComplete)return 'cleanup_incomplete' as const}
    return 'ok' as const;
  };
}
