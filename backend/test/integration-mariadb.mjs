/**
 * Explicit opt-in only: applies draft migrations to an EMPTY, disposable test database.
 * Never point this at a real or shared database. This does not create or drop the database.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import {createArticleCreateService} from '../dist/modules/cms/content/articles/services/article-create-service.js';
import {createArticleMediaService} from '../dist/modules/cms/content/articles/services/article-media-service.js';
import {createArticleReviewService} from '../dist/modules/cms/content/articles/services/article-review-service.js';
import {createArticleLookupService} from '../dist/modules/cms/content/articles/services/article-lookup-service.js';
import { createUserDeletion } from '../dist/modules/administration/services/user-deletion.js';
import {deleteAuthorCommentTrees} from '../dist/modules/comments/repositories/comment-deletion.js';
import {createPodcastCommentWriter} from '../dist/modules/comments/services/podcast-comment-writer.js';
import {createPodcastCommentReader} from '../dist/modules/comments/services/podcast-comment-reader.js';
import {createPodcastCommentQueue} from '../dist/modules/comments/services/podcast-comment-queue.js';
import {createPodcastCommentModeration} from '../dist/modules/comments/services/podcast-comment-moderation.js';
import { createPodcastOwnerService } from '../dist/modules/cms/content/podcasts/services/podcast-owner-service.js';
import {createNotificationService} from '../dist/modules/notifications/services/notification-service.js';
import { createPodcastListService } from '../dist/modules/cms/content/podcasts/services/podcast-list-service.js';
import { listPodcastMetadata } from '../dist/modules/cms/content/podcasts/repositories/podcast-list-repository.js';
import { createPodcastEditor } from '../dist/modules/cms/content/podcasts/services/podcast-edit-service.js';
import { createPodcastWriter } from '../dist/modules/cms/content/podcasts/services/podcast-create-service.js';
import { createAdministrationUsers } from '../dist/modules/administration/services/users-service.js';
import { createDemoWallet } from '../dist/modules/wallet/services/demo-wallet.js';
import { createAvatarPhotos } from '../dist/modules/auth/services/avatar-photo.js';
import mysql from 'mysql2/promise';
import { drizzle } from 'drizzle-orm/mysql2';
import { migrate } from 'drizzle-orm/mysql2/migrator';
import { consumeRateLimit } from '../dist/modules/security/mysql-rate-limit.js';
import { createMysqlChallengeStore } from '../dist/modules/auth/repositories/mysql-challenge-store.js';
import { consumeChallenge } from '../dist/modules/auth/support/challenge-lifecycle.js';
import { digestChallengeCode } from '../dist/modules/auth/support/challenge-code.js';
import { processSecurityNotification } from '../dist/modules/notifications/security-worker.js';
import { createPrincipalResolver, createAdminPermissionCheck } from '../dist/modules/authorization/middleware/authorization.js';
import { createAccessManagement } from '../dist/modules/authorization/services/access-management.js';
import { hashPassword } from '../dist/modules/auth/support/password.js';
import { bootstrapOwner } from '../dist/modules/auth/services/owner-bootstrap.js';
import { createAccessTokens } from '../dist/modules/auth/support/access-token.js';
import { createProfileWriter } from '../dist/modules/auth/repositories/profile-writer.js';
import { createSessionManagement } from '../dist/modules/auth/services/session-management.js';
import { createPasswordChange } from '../dist/modules/auth/services/password-change.js';
import { createPendingContactService } from '../dist/modules/auth/services/pending-contact.js';
import { linkVerifiedGoogleAccount } from '../dist/modules/auth/services/google-account-link.js';
import { DEFAULT_TOKEN_LIFETIMES } from '../dist/config/token-lifetimes.js';
import { issueGoogleSession, issueSession, rotateSession } from '../dist/modules/auth/repositories/session-store.js';

const enabled = process.env.ALLOW_DISPOSABLE_DB_MIGRATION === 'yes';
test('MariaDB draft migration and transactional concurrency', { skip: !enabled && 'Set explicit disposable database options to run; no database was touched.' }, async t => {
  const { TEST_DB_HOST: host, TEST_DB_PORT: port, TEST_DB_NAME: database, TEST_DB_USER: user, TEST_DB_PASSWORD: password } = process.env;
  if (!host || !port || !database || !user || password === undefined || !/^metalearn_test_[a-z0-9_]{1,40}$/.test(database)) {
    throw new Error('Test database configuration is missing or unsafe. Use a disposable database named metalearn_test_<suffix>.');
  }
  if (user.toLowerCase() === 'root') throw new Error('Use a dedicated test-only database account, not root.');
  const pool = mysql.createPool({ host, port: Number(port), database, user, password, timezone: 'Z', connectionLimit: 12 });
  try {
    const [version] = await pool.query('SELECT VERSION() AS version');
    assert.match(version[0].version, /mariadb/i, 'Integration target must be MariaDB.');
    const [tables] = await pool.query('SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?', [database]);
    assert.equal(tables.length, 0, 'Refusing to migrate a database containing any tables.');
    // DDL may not roll back on failure. This must be a database dedicated to this test.
    await migrate(drizzle(pool), { migrationsFolder: './drizzle' });
    const [retired] = await pool.query("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'user_consents'", [database]);
    assert.equal(retired.length, 0, 'retired consent table must be absent after fresh migrations');
    const [pending] = await pool.query("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'pending_contacts'", [database]);
    assert.equal(pending.length, 1, 'pending contacts table must exist after migrations');
    await t.test('article schema isolates publication, draft, slug and media ownership', async () => {
      const author=randomUUID(), a=randomUUID(), b=randomUUID(), live=randomUUID(), draft=randomUUID(), foreign=randomUUID(), media=randomUUID();
      await pool.execute("INSERT INTO users (id,display_name,account_status) VALUES (?,'Article Author','active')",[author]);
      await pool.execute('INSERT INTO articles (id,author_id) VALUES (?,?),(?,?)',[a,author,b,author]);
      await pool.execute('INSERT INTO article_revisions (id,article_id,created_by) VALUES (?,?,?),(?,?,?),(?,?,?)',[live,a,author,draft,a,author,foreign,b,author]);
      await pool.execute("UPDATE article_revisions SET title=?,content_json=?,tags_json=? WHERE id=?",['Title',JSON.stringify({type:'doc',content:[{type:'paragraph'}]}),JSON.stringify(['برنامه نویسی']),live]);
      await assert.rejects(pool.execute("UPDATE article_revisions SET content_json='not json' WHERE id=?",[live]));
      await pool.execute('INSERT INTO article_media (id,article_id,uploaded_by,storage_key,mime_type,byte_size,width,height) VALUES (?,?,?,?,?,?,?,?)',[media,a,author,randomUUID(),'image/png',50,20,20]);
      await pool.execute('UPDATE article_revisions SET cover_media_id=? WHERE id=?',[media,live]);
      await pool.execute('INSERT INTO article_revision_media (revision_id,article_id,media_id) VALUES (?,?,?)',[draft,a,media]);
      await assert.rejects(pool.execute('INSERT INTO article_revision_media (revision_id,article_id,media_id) VALUES (?,?,?)',[foreign,b,media]));
      await assert.rejects(pool.execute('UPDATE article_revisions SET cover_media_id=? WHERE id=?',[media,foreign]));
      await pool.execute('UPDATE articles SET slug=?,slug_key=?,published_revision_id=?,published_at=CURRENT_TIMESTAMP(3),published_by=?,working_revision_id=?,working_status=? WHERE id=?',['test',Buffer.from('test'),live,author,draft,'draft',a]);
      await assert.rejects(pool.execute('UPDATE articles SET slug=?,slug_key=? WHERE id=?',['test',Buffer.from('test'),b]));
      await assert.rejects(pool.execute('UPDATE articles SET working_revision_id=? WHERE id=?',[foreign,a]));
      await assert.rejects(pool.execute('UPDATE articles SET working_revision_id=? WHERE id=?',[live,a]));
      const [[row]]=await pool.execute('SELECT published_revision_id,working_revision_id FROM articles WHERE id=?',[a]);
      assert.equal(row.published_revision_id,live); assert.equal(row.working_revision_id,draft);
      const session=randomUUID();
      await pool.execute("INSERT INTO auth_sessions (id,user_id,status,last_seen_at,expires_at) VALUES (?,?,'active',?,?)",[session,author,new Date(),new Date(Date.now()+3600000)]);
      await pool.execute('INSERT INTO platform_owner (singleton,user_id) VALUES (1,?)',[author]);
      const lookup=createArticleLookupService(pool),actor={userId:author,sessionId:session};
      assert.deepEqual(await lookup.slugAvailable(actor,'test'),{available:false});
      assert.deepEqual(await lookup.slugAvailable(actor,'new-slug'),{available:true});
      const results=await lookup.related(actor,'Title',null);
      assert.equal(results.items.length,1);assert.equal(results.items[0].id,a);assert.equal(results.items[0].title,'Title');
      assert.deepEqual((await lookup.related(actor,'%',null)).items,[]);
      const allArticles=await lookup.list(actor,'all','Title',null);assert.equal(allArticles.items.length,1);assert.equal(allArticles.items[0].id,a);assert.equal(allArticles.totalPublished,1);
      const myArticles=await lookup.list(actor,'mine','',null);assert.equal(myArticles.items.length,1);assert.equal(myArticles.items[0].isOwn,true);
      assert.deepEqual((await lookup.list(actor,'all','%',null)).items,[]);
      const staff=randomUUID(),staffSession=randomUUID(),staffActor={userId:staff,sessionId:staffSession};
      await pool.execute("INSERT INTO users (id,display_name,account_status) VALUES (?,'Article Staff','active')",[staff]);
      await pool.execute("INSERT INTO roles (id) VALUES ('admin')");
      await pool.execute("INSERT INTO user_role_assignments (user_id,role_id) VALUES (?,'admin')",[staff]);
      await pool.execute('INSERT INTO admin_access (user_id,version) VALUES (?,?)',[staff,randomUUID()]);
      await pool.execute("INSERT INTO auth_sessions (id,user_id,status,last_seen_at,expires_at) VALUES (?,?,'active',?,?)",[staffSession,staff,new Date(),new Date(Date.now()+3600000)]);
      assert.equal((await lookup.list(staffActor,'mine','',null)).items.length,0);
      await assert.rejects(lookup.list(staffActor,'all','',null));
      await pool.execute("INSERT INTO admin_permission_grants (user_id,permission) VALUES (?,'articles:edit-others')",[staff]);
      assert.equal((await lookup.list(staffActor,'all','',null)).items[0].id,a);
      await assert.rejects(lookup.slugAvailable(staffActor,'new-slug'));
      await pool.execute("UPDATE articles SET working_status='pending',submitted_by=?,submitted_at=CURRENT_TIMESTAMP(3) WHERE id=?",[author,a]);
      await assert.rejects(lookup.queue(staffActor,null));
      assert.equal((await lookup.ownQueue(actor,null)).items[0].id,a);
      assert.equal((await lookup.ownQueue(staffActor,null)).items.length,0);
      assert.equal((await lookup.queue(actor,null)).items.length,0);
      await pool.execute("INSERT INTO admin_permission_grants (user_id,permission) VALUES (?,'articles:approve')",[staff]);
      const reviewQueue=await lookup.queue(staffActor,null);assert.equal(reviewQueue.items.length,1);assert.equal(reviewQueue.items[0].id,a);assert.equal(reviewQueue.items[0].isEdit,true);
      await pool.execute("UPDATE articles SET submitted_by=? WHERE id=?",[staff,a]);
      assert.equal((await lookup.ownQueue(staffActor,null)).items[0].id,a);
      assert.equal((await lookup.queue(staffActor,null)).items.length,0);
      await pool.execute("UPDATE articles SET working_status='draft',submitted_by=NULL,submitted_at=NULL WHERE id=?",[a]);
      await t.test('article drafts, submission, review and publication work transactionally',async()=>{
        await pool.execute("INSERT INTO admin_permission_grants (user_id,permission) VALUES (?,'articles:update')",[staff]);
        const dir=await mkdtemp(join(tmpdir(),'article-mariadb-'));let articleId;
        try{
          const writer=createArticleCreateService(pool,Buffer.alloc(32,3),dir),reviewer=createArticleReviewService(pool,dir);
          const empty={title:'',description:'',slug:'',tags:[],related:[],confirmation:'draft',content:{type:'doc',content:[{type:'paragraph'}]}};
          const initial=await writer.submit(staffActor,empty,null,[],{draft:true});articleId=initial.id;
          assert.equal((await lookup.draft(staffActor,initial.id)).revisionId,initial.revisionId);
          assert.ok((await lookup.drafts(staffActor,null)).items.some(item=>item.id===initial.id));
          const png=await sharp({create:{width:5,height:5,channels:3,background:'#137'}}).png().toBuffer();
          const full={title:'Integration article',description:'Description',slug:`integration-${initial.id}`,tags:['test'],related:[],confirmation:'ارسال برای بررسی',content:{type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Body'}]}]}};
          const pending=await writer.submit(staffActor,full,png,[],{id:initial.id,revisionId:initial.revisionId});assert.equal(pending.status,'pending');
          const media=createArticleMediaService(pool,dir),detail=await reviewer.detail(actor,initial.id);assert.equal(detail.revisionId,pending.revisionId);
          assert.equal(await media.published(detail.coverId),null);const savedCover=await media.working(staffActor,detail.coverId);assert.ok(savedCover);assert.ok(await media.working(actor,detail.coverId));
          await assert.rejects(reviewer.detail(staffActor,initial.id));
          assert.equal((await reviewer.decide(actor,initial.id,pending.revisionId,'reject','Please improve')).status,'changes_requested');
          const returned=await lookup.draft(staffActor,initial.id);assert.equal(returned.feedback,'Please improve');
          const resubmitted=await writer.submit(staffActor,full,savedCover,[],{id:initial.id,revisionId:pending.revisionId});assert.equal(resubmitted.status,'pending');
          await assert.rejects(reviewer.decide(actor,initial.id,pending.revisionId,'approve',''));
          const fresh=await reviewer.detail(actor,initial.id);assert.equal((await reviewer.decide(actor,initial.id,resubmitted.revisionId,'approve','')).status,'published');
          assert.equal(fresh.coverId,detail.coverId);assert.ok(await media.published(fresh.coverId));
          assert.ok((await lookup.list(actor,'all','Integration article',null)).items.some(item=>item.id===initial.id));
        }finally{
          if(articleId){await pool.execute('UPDATE articles SET working_revision_id=NULL,working_status=NULL,feedback=NULL,reviewer_id=NULL,submitted_by=NULL,submitted_at=NULL,published_revision_id=NULL,published_by=NULL,published_at=NULL WHERE id=?',[articleId]);await pool.execute('DELETE FROM article_related WHERE article_id=?',[articleId]);await pool.execute('DELETE FROM article_revision_media WHERE article_id=?',[articleId]);await pool.execute('DELETE FROM article_revisions WHERE article_id=?',[articleId]);await pool.execute('DELETE FROM article_media WHERE article_id=?',[articleId]);await pool.execute('DELETE FROM articles WHERE id=?',[articleId]);}
          await rm(dir,{recursive:true,force:true});
        }
      });
      await pool.execute('DELETE FROM admin_permission_grants WHERE user_id=?',[staff]);
      await assert.rejects(lookup.list(staffActor,'all','',null));
      await pool.execute('DELETE FROM admin_access WHERE user_id=?',[staff]);
      await pool.execute('DELETE FROM user_role_assignments WHERE user_id=?',[staff]);
      await pool.execute('DELETE FROM auth_sessions WHERE id=?',[staffSession]);
      await pool.execute('DELETE FROM users WHERE id=?',[staff]);
      await pool.execute("DELETE FROM roles WHERE id='admin'");
      await pool.execute("UPDATE auth_sessions SET status='revoked' WHERE id=?",[session]);
      await assert.rejects(lookup.related(actor,'',null));
      await pool.execute('DELETE FROM platform_owner WHERE singleton=1');await pool.execute('DELETE FROM auth_sessions WHERE id=?',[session]);
      await assert.rejects(pool.execute('DELETE FROM article_media WHERE id=?',[media]));
      await pool.execute('INSERT INTO article_related (revision_id,article_id,position,related_article_id) VALUES (?,?,?,?)',[live,a,1,b]);
      await pool.execute('INSERT INTO article_related (revision_id,article_id,position,related_article_id) VALUES (?,?,?,?)',[draft,a,1,b]);
      await assert.rejects(pool.execute('INSERT INTO article_related (revision_id,article_id,position,related_article_id) VALUES (?,?,?,?)',[live,a,2,b]));
      await assert.rejects(pool.execute('INSERT INTO article_related (revision_id,article_id,position,related_article_id) VALUES (?,?,?,?)',[live,a,2,a]));
      const thirdArticle = randomUUID();
      await pool.execute('INSERT INTO articles (id,author_id) VALUES (?,?)', [thirdArticle,author]);
      await assert.rejects(pool.execute('INSERT INTO article_related (revision_id,article_id,position,related_article_id) VALUES (?,?,?,?)',[live,a,5,thirdArticle]));
      await assert.rejects(pool.execute('INSERT INTO article_related (revision_id,article_id,position,related_article_id) VALUES (?,?,?,?)',[foreign,a,2,b]));
      await assert.rejects(pool.execute('INSERT INTO article_related (revision_id,article_id,position,related_article_id) VALUES (?,?,?,?)',[live,a,2,randomUUID()]));
      // submitted_by is NO ACTION because MariaDB rejects SET NULL with the working-copy CHECK.
      const submitter=randomUUID();
      await pool.execute("INSERT INTO users (id,display_name,account_status) VALUES (?,'Submitter','active')",[submitter]);
      await pool.execute('UPDATE articles SET submitted_by=? WHERE id=?',[submitter,a]);
      await assert.rejects(pool.execute('DELETE FROM users WHERE id=?',[submitter]));
      await pool.execute('UPDATE articles SET submitted_by=NULL WHERE id=?',[a]);
      await pool.execute('DELETE FROM users WHERE id=?',[submitter]);
      const [[submitFk]]=await pool.execute("SELECT DELETE_RULE AS action FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=DATABASE() AND CONSTRAINT_NAME='articles_submitted_by_users_id_fk'");
      assert.equal(submitFk.action,'NO ACTION');

    });
    await t.test('podcast schema separates publication from drafts and constrains related items', async () => {
      const author=randomUUID(),ids=Array.from({length:6},()=>randomUUID()),published=randomUUID(),draft=randomUUID(),otherRevision=randomUUID();
      await pool.execute("INSERT INTO users (id,display_name,account_status) VALUES (?,'Podcast Author','active')",[author]);
      for(const id of ids)await pool.execute('INSERT INTO podcasts (id,author_id) VALUES (?,?)',[id,author]);
      await pool.execute('INSERT INTO podcast_revisions (id,podcast_id,title) VALUES (?,?,?)',[published,ids[0],'Public']);
      await pool.execute('INSERT INTO podcast_revisions (id,podcast_id,title) VALUES (?,?,?)',[draft,ids[0],'Draft']);
      await pool.execute('INSERT INTO podcast_revisions (id,podcast_id,title) VALUES (?,?,?)',[otherRevision,ids[1],'Other']);
      await pool.execute('INSERT INTO podcast_publications (podcast_id,revision_id,published_by) VALUES (?,?,?)',[ids[0],published,author]);
      await pool.execute("INSERT INTO podcast_working_copies (podcast_id,revision_id,status) VALUES (?,?,'pending')",[ids[0],draft]);
      await assert.rejects(pool.execute('UPDATE podcast_publications SET revision_id=? WHERE podcast_id=?',[otherRevision,ids[0]]));
      const [[live]]=await pool.execute('SELECT revision_id FROM podcast_publications WHERE podcast_id=?',[ids[0]]);assert.equal(live.revision_id,published);
      for(let n=1;n<=4;n++)await pool.execute('INSERT INTO podcast_related (revision_id,podcast_id,position,related_podcast_id) VALUES (?,?,?,?)',[draft,ids[0],n,ids[n]]);
      await assert.rejects(pool.execute('INSERT INTO podcast_related (revision_id,podcast_id,position,related_podcast_id) VALUES (?,?,?,?)',[draft,ids[0],5,ids[5]]));
      await assert.rejects(pool.execute('INSERT INTO podcast_related (revision_id,podcast_id,position,related_podcast_id) VALUES (?,?,?,?)',[published,ids[0],1,ids[0]]));
      await assert.rejects(pool.execute('INSERT INTO podcast_related (revision_id,podcast_id,position,related_podcast_id) VALUES (?,?,?,?)',[draft,ids[0],1,ids[2]]));
      await assert.rejects(pool.execute('INSERT INTO podcast_related (revision_id,podcast_id,position,related_podcast_id) VALUES (?,?,?,?)',[otherRevision,ids[0],1,ids[2]]));
      await assert.rejects(pool.execute('UPDATE podcast_revisions SET audio_key=? WHERE id=?',[randomUUID(),draft]));
      await assert.rejects(pool.execute("UPDATE podcast_revisions SET audio_key=?, audio_format='mp3', audio_bytes=104857601 WHERE id=?",[randomUUID(),draft]));
      await pool.execute("UPDATE podcast_revisions SET audio_key=?, audio_format='mp3', audio_bytes=100 WHERE id=?",[randomUUID(),draft]);
      await assert.rejects(pool.execute('DELETE FROM users WHERE id=?',[author]));
      // Schema-only deletion sequence simulation, NOT the future rejection service.
      await pool.execute("UPDATE podcast_working_copies SET status='changes_requested' WHERE podcast_id=?",[ids[0]]);
      const [[working]]=await pool.execute('SELECT revision_id,status FROM podcast_working_copies WHERE podcast_id=?',[ids[0]]);assert.equal(working.status,'changes_requested');assert.equal(working.revision_id,draft);
      const conn=await pool.getConnection();
      try {await conn.beginTransaction();await conn.execute('DELETE FROM podcast_related WHERE revision_id=?',[draft]);await conn.execute('DELETE FROM podcast_revision_tags WHERE revision_id=?',[draft]);await conn.execute('DELETE FROM podcast_working_copies WHERE podcast_id=?',[ids[0]]);await conn.execute('DELETE FROM podcast_revisions WHERE id=?',[draft]);await conn.commit();} catch(error){await conn.rollback();throw error} finally{conn.release()}
      const [[stillLive]]=await pool.execute('SELECT revision_id FROM podcast_publications WHERE podcast_id=?',[ids[0]]);assert.equal(stillLive.revision_id,published);
      const [removed]=await pool.execute('SELECT id FROM podcast_revisions WHERE id=?',[draft]);assert.equal(removed.length,0);
    });
    await t.test('comment schema constrains targets, reply ownership and deletion order', async () => {
      const author=randomUUID(),other=randomUUID(),podcast=randomUUID(),podcast2=randomUUID(),root=randomUUID(),reply=randomUUID();
      await pool.execute("INSERT INTO users (id,display_name,account_status) VALUES (?,'Comment author','active'),(?,'Reply author','active')",[author,other]);
      await pool.execute('INSERT INTO podcasts (id,author_id) VALUES (?,?),(?,?)',[podcast,author,podcast2,author]);
      await pool.execute('INSERT INTO comments (id,podcast_id,author_id,body) VALUES (?,?,?,?)',[root,podcast,author,'Root']);
      await pool.execute('INSERT INTO comments (id,podcast_id,parent_id,author_id,body) VALUES (?,?,?,?,?)',[reply,podcast,root,other,'Reply']);
      const [[row]]=await pool.execute('SELECT status FROM comments WHERE id=?',[root]);assert.equal(row.status,'pending');
      await assert.rejects(pool.execute('INSERT INTO comments (id,podcast_id,parent_id,author_id,body) VALUES (?,?,?,?,?)',[randomUUID(),podcast2,root,other,'Wrong target']));
      await assert.rejects(pool.execute('INSERT INTO comments (id,article_id,author_id,body) VALUES (?,?,?,?)',[randomUUID(),randomUUID(),author,'Not enabled']));
      await assert.rejects(pool.execute('INSERT INTO comments (id,podcast_id,author_id,body) VALUES (?,?,?,?)',[randomUUID(),podcast,author,'   ']));
      await assert.rejects(pool.execute('DELETE FROM comments WHERE id=?',[root]));
      await assert.rejects(pool.execute('DELETE FROM users WHERE id=?',[other]));
      await pool.execute('DELETE FROM comments WHERE id=?',[reply]);await pool.execute('DELETE FROM comments WHERE id=?',[root]);
      await pool.execute('DELETE FROM podcasts WHERE id IN (?,?)',[podcast,podcast2]);await pool.execute('DELETE FROM users WHERE id IN (?,?)',[author,other]);
    });
    await t.test('comment subtree cleanup respects real foreign keys in a transaction', async () => {
      const owner=randomUUID(),user=randomUUID(),other=randomUUID(),podcast=randomUUID(),root=randomUUID(),reply=randomUUID(),child=randomUUID(),sibling=randomUUID();
      await pool.execute("INSERT INTO users (id,display_name,account_status) VALUES (?,'Owner','active'),(?,'User','active'),(?,'Other','active')",[owner,user,other]);
      await pool.execute('INSERT INTO podcasts (id,author_id) VALUES (?,?)',[podcast,owner]);
      for(const [id,parent,author] of [[root,null,other],[reply,root,user],[child,reply,other],[sibling,root,other]])await pool.execute('INSERT INTO comments (id,podcast_id,parent_id,author_id,body) VALUES (?,?,?,?,?)',[id,podcast,parent,author,'Text']);
      const conn=await pool.getConnection();try{await conn.beginTransaction();await conn.execute('SELECT id FROM users WHERE id=? FOR UPDATE',[user]);await deleteAuthorCommentTrees(conn,user);await conn.commit()}catch(error){await conn.rollback();throw error}finally{conn.release()}
      const [remaining]=await pool.execute('SELECT id FROM comments WHERE podcast_id=?',[podcast]);assert.deepEqual(new Set(remaining.map(row=>row.id)),new Set([root,sibling]));
      await pool.execute('DELETE FROM comments WHERE id=?',[sibling]);await pool.execute('DELETE FROM comments WHERE id=?',[root]);await pool.execute('DELETE FROM podcasts WHERE id=?',[podcast]);await pool.execute('DELETE FROM users WHERE id IN (?,?,?)',[owner,user,other]);
    });
    await t.test('comment writer checks live sessions and published podcast author', async () => {
      const author=randomUUID(),listener=randomUUID(),reviewer=randomUUID(),authorSession=randomUUID(),listenerSession=randomUUID(),reviewSession=randomUUID(),podcast=randomUUID(),revision=randomUUID(),now=new Date(),expires=new Date(Date.now()+3600000);
      await pool.execute("INSERT INTO users (id,display_name,account_status) VALUES (?,'Recorder','active'),(?,'Listener','active'),(?,'Reviewer','active')",[author,listener,reviewer]);
      await pool.execute("INSERT INTO auth_sessions (id,user_id,status,last_seen_at,expires_at) VALUES (?,?,'active',?,?),(?,?,'active',?,?)",[authorSession,author,now,expires,listenerSession,listener,now,expires]);
      await pool.execute("INSERT INTO auth_sessions (id,user_id,status,last_seen_at,expires_at) VALUES (?,?,'active',?,?)",[reviewSession,reviewer,now,expires]);await pool.execute('INSERT INTO platform_owner (singleton,user_id) VALUES (1,?)',[reviewer]);
      await pool.execute('INSERT INTO podcasts (id,author_id) VALUES (?,?)',[podcast,author]);await pool.execute("INSERT INTO podcast_revisions (id,podcast_id,title) VALUES (?,?,'Episode')",[revision,podcast]);await pool.execute('INSERT INTO podcast_publications (podcast_id,revision_id,published_by) VALUES (?,?,?)',[podcast,revision,author]);
      const write=createPodcastCommentWriter(pool),live=await write({userId:author,sessionId:authorSession},podcast,{body:'Recorder'}),pending=await write({userId:listener,sessionId:listenerSession},podcast,{body:'Listener',parentId:live.id});assert.equal(live.status,'approved');assert.equal(pending.status,'pending');
      await assert.rejects(write({userId:listener,sessionId:listenerSession},podcast,{body:'No reply to pending',parentId:pending.id}),{code:'PARENT_UNAVAILABLE'});
      const read=createPodcastCommentReader(pool),queue=createPodcastCommentQueue(pool),moderate=createPodcastCommentModeration(pool),actor={userId:reviewer,sessionId:reviewSession};
      const before=await read(podcast,null,null);assert.equal(before.items[0].id,live.id);assert.equal(before.items[0].hasReplies,false);assert.equal((await read(podcast,live.id,null)).items.length,0);const queued=await queue(actor,null);assert.ok(queued.items.some(item=>item.id===pending.id));assert.equal(queued.totalPublished,1);
      await moderate(actor,podcast,pending.id,'approve');assert.equal((await queue(actor,null)).totalPublished,2);assert.equal((await read(podcast,null,null)).items[0].hasReplies,true);assert.equal((await read(podcast,live.id,null)).items[0].id,pending.id);
      await moderate(actor,podcast,live.id,'delete');assert.equal((await read(podcast,null,null)).items.length,0);
      await pool.execute("UPDATE auth_sessions SET status='revoked' WHERE id=?",[listenerSession]);await assert.rejects(write({userId:listener,sessionId:listenerSession},podcast,{body:'Revoked'}),{code:'UNAUTHORIZED'});
      await pool.execute('DELETE FROM comments WHERE id=?',[pending.id]);await pool.execute('DELETE FROM comments WHERE id=?',[live.id]);await pool.execute('DELETE FROM podcast_publications WHERE podcast_id=?',[podcast]);await pool.execute('DELETE FROM podcast_revisions WHERE id=?',[revision]);await pool.execute('DELETE FROM podcasts WHERE id=?',[podcast]);await pool.execute('DELETE FROM platform_owner WHERE singleton=1');await pool.execute('DELETE FROM auth_sessions WHERE id IN (?,?,?)',[authorSession,listenerSession,reviewSession]);await pool.execute('DELETE FROM users WHERE id IN (?,?,?)',[author,listener,reviewer]);
    });
    await t.test('Google verified contact links atomically under concurrent attempts', async () => {
      const userId = randomUUID(), email = `link${randomUUID().replaceAll('-', '')}@gmail.com`, subject = `google-${randomUUID()}`, now = new Date();
      await pool.execute("INSERT INTO users (id, display_name, account_status) VALUES (?, 'Google link', 'active')", [userId]);
      await pool.execute("INSERT INTO user_contacts (id, user_id, type, value, normalized_value, verified_at) VALUES (?, ?, 'email', ?, ?, ?)", [randomUUID(), userId, email, Buffer.from(email), now]);
      const run = async () => {
        const db = await pool.getConnection();
        try {
          await db.beginTransaction();
          try { const result = await linkVerifiedGoogleAccount(db, email, subject, now, DEFAULT_TOKEN_LIFETIMES); await db.commit(); return result; }
          catch (error) { await db.rollback(); throw error; }
        } finally { db.release(); }
      };
      const results = await Promise.all([run(), run()]);
      assert.equal(results.filter(result => result.kind === 'linked' && result.session.userId === userId).length, 2);
      const [[identities]] = await pool.execute("SELECT COUNT(*) AS n FROM external_identities WHERE user_id = ? AND provider = 'google'", [userId]);
      const [[sessions]] = await pool.execute('SELECT COUNT(*) AS n FROM auth_sessions WHERE user_id = ?', [userId]);
      assert.equal(Number(identities.n), 1); assert.equal(Number(sessions.n), 2);
    });
    await t.test('concurrent owner bootstraps can initialize only one owner', async () => {
      const userId = randomUUID(), now = new Date(), key = Buffer.alloc(32, 8), email = `test${randomUUID().replaceAll('-', '')}@gmail.com`, phone = '+989121234567';
      await pool.execute("INSERT INTO users (id, display_name, account_status) VALUES (?, 'Owner candidate', 'active')", [userId]);
      const phoneId = randomUUID();
      for (const [type, value, contactId] of [['email', email, randomUUID()], ['phone', phone, phoneId]]) await pool.execute('INSERT INTO user_contacts (id, user_id, type, value, normalized_value, verified_at) VALUES (?, ?, ?, ?, ?, ?)', [contactId, userId, type, value, Buffer.from(value), now]);
      const password = 'A strong test password 45', passwordHash = await hashPassword(password);
      await pool.execute('INSERT INTO password_credentials (id, user_id, password_hash, password_changed_at) VALUES (?, ?, ?, ?)', [randomUUID(), userId, passwordHash, now]);
      const oldSession = await issueSession(pool, userId, now, { contactId: phoneId, passwordHash });
      const accessTokens = createAccessTokens(Buffer.alloc(32, 11).toString('base64'));
      const oldAccess = await accessTokens.issue(oldSession);
      const realResolver = createPrincipalResolver(pool, accessTokens);
      const options = () => { let code; return { pool, key, rateKey: Buffer.alloc(32, 9), identifier: phone, email: {}, sms: { async sendVerificationCode(_to, value) { code = value; } }, askPassword: async () => password, confirm: async () => true, askCode: async () => code }; };
      const results = await Promise.allSettled([bootstrapOwner(options()), bootstrapOwner(options())]);
      assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
      assert.equal(await realResolver(oldAccess.token), null);
      assert.equal(await rotateSession(pool, oldSession.token, new Date()), null);
      const [oldTokens] = await pool.execute('SELECT revoked_at FROM refresh_tokens WHERE session_id = ?', [oldSession.sessionId]);
      assert.ok(oldTokens[0].revoked_at);
      const [owners] = await pool.execute('SELECT user_id FROM platform_owner');
      assert.equal(owners.length, 1); assert.equal(owners[0].user_id, userId);
      await assert.rejects(bootstrapOwner(options));
      await pool.execute("INSERT INTO roles (id) VALUES ('owner')");
      await assert.rejects(pool.execute("INSERT INTO user_role_assignments (user_id, role_id) VALUES (?, 'owner')", [userId]));
      await assert.rejects(pool.execute('INSERT INTO platform_owner (singleton, user_id) VALUES (2, ?)', [userId]));
      await pool.execute("INSERT INTO roles (id) VALUES ('user')");
      await pool.execute("INSERT INTO user_role_assignments (user_id, role_id) VALUES (?, 'user')", [userId]);
      const sessionId = randomUUID(), expiresAt = new Date(Date.now() + 3600000);
      await pool.execute("INSERT INTO auth_sessions (id, user_id, status, last_seen_at, expires_at) VALUES (?, ?, 'active', ?, ?)", [sessionId, userId, new Date(), expiresAt]);
      const resolver = createPrincipalResolver(pool, { async verify() { return { userId, sessionId, expiresAt }; } });
      const principal = await resolver('test');
      const [[created]] = await pool.execute("SELECT DATE_FORMAT(created_at, '%Y-%m-%dT%H:%i:%s.%f') AS createdAt FROM users WHERE id=?", [userId]);
      assert.equal(principal.user.createdAt, created.createdAt);
      assert.ok(principal.roles.includes('owner')); assert.ok(principal.roles.includes('user'));
    });
    await t.test('podcast writer publishes owner revision and rejects unavailable related targets atomically', async () => {
      const [[owner]]=await pool.query('SELECT user_id FROM platform_owner WHERE singleton=1');
      const [[session]]=await pool.execute("SELECT id FROM auth_sessions WHERE user_id=? AND status='active' LIMIT 1",[owner.user_id]);
      const [[related]]=await pool.query('SELECT podcast_id FROM podcast_publications LIMIT 1');
      const writer=createPodcastWriter(pool),actor={userId:owner.user_id,sessionId:session.id};
      const metadata={title:'Integration podcast',description:'Description',tags:['#integration'],related:[related.podcast_id],confirmation:'تایید نهایی'};
      const media={audioKey:randomUUID(),coverKey:randomUUID(),audioFormat:'mp3',audioBytes:100};
      const result=await writer.create(actor,metadata,media);assert.equal(result.status,'published');
      const [[row]]=await pool.execute('SELECT p.author_id, r.title, pub.revision_id FROM podcasts p JOIN podcast_publications pub ON pub.podcast_id=p.id JOIN podcast_revisions r ON r.id=pub.revision_id WHERE p.id=?',[result.id]);
      assert.equal(row.author_id,owner.user_id);assert.equal(row.title,metadata.title);assert.equal(row.revision_id,result.revisionId);
      const [[links]]=await pool.execute('SELECT COUNT(*) AS n FROM podcast_related WHERE revision_id=?',[result.revisionId]);assert.equal(Number(links.n),1);
      const [[before]]=await pool.execute('SELECT COUNT(*) AS n FROM podcasts WHERE author_id=?',[owner.user_id]);
      await assert.rejects(writer.create(actor,{...metadata,related:[randomUUID()]},media),{code:'RELATED_UNAVAILABLE'});
      const [[after]]=await pool.execute('SELECT COUNT(*) AS n FROM podcasts WHERE author_id=?',[owner.user_id]);assert.equal(Number(after.n),Number(before.n));
    });
    await t.test('owner podcast deletion removes inbound references and private media', async () => {
      const [[owner]]=await pool.query('SELECT user_id FROM platform_owner WHERE singleton=1');
      const [[session]]=await pool.execute("SELECT id FROM auth_sessions WHERE user_id=? AND status='active' LIMIT 1",[owner.user_id]);
      const actor={userId:owner.user_id,sessionId:session.id},writer=createPodcastWriter(pool),dir=await mkdtemp(join(tmpdir(),'podcast-delete-db-'));
      try {
        await mkdir(join(dir,'audio'));await mkdir(join(dir,'covers'));
        const media={audioKey:randomUUID(),coverKey:randomUUID(),audioFormat:'mp3',audioBytes:10},other={audioKey:randomUUID(),coverKey:randomUUID(),audioFormat:'mp3',audioBytes:10};
        await writeFile(join(dir,'audio',`${media.audioKey}.mp3`),'audio');await writeFile(join(dir,'covers',`${media.coverKey}.webp`),'cover');
        const input={title:'Delete target',description:'Description',tags:['#delete-target'],related:[],confirmation:'تایید نهایی'};
        const target=await writer.create(actor,input,media),source=await writer.create(actor,{...input,title:'Source',tags:['#source'],related:[target.id]},other);
        const service=createPodcastOwnerService(pool,dir);assert.equal((await service.detail(actor,target.id)).title,'Delete target');
        await assert.rejects(service.remove(actor,target.id,'wrong'),{code:'CONFIRMATION'});
        assert.deepEqual(await service.remove(actor,target.id,'Delete target'),{cleanupComplete:true});
        const [removed]=await pool.execute('SELECT id FROM podcasts WHERE id=?',[target.id]);assert.equal(removed.length,0);
        const [links]=await pool.execute('SELECT * FROM podcast_related WHERE related_podcast_id=?',[target.id]);assert.equal(links.length,0);
        const [surviving]=await pool.execute('SELECT id FROM podcasts WHERE id=?',[source.id]);assert.equal(surviving.length,1);
        await assert.rejects(readFile(join(dir,'audio',`${media.audioKey}.mp3`)),{code:'ENOENT'});await assert.rejects(readFile(join(dir,'covers',`${media.coverKey}.webp`)),{code:'ENOENT'});
      } finally {await rm(dir,{recursive:true,force:true})}
    });
    await t.test('admin access changes are atomic and reject stale versions and non-owners', async () => {
      await pool.execute("INSERT IGNORE INTO roles (id) VALUES ('admin'), ('teacher')");
      const [[owner]] = await pool.query('SELECT user_id FROM platform_owner WHERE singleton=1');
      const [[session]] = await pool.execute("SELECT id FROM auth_sessions WHERE user_id=? AND status='active' LIMIT 1", [owner.user_id]);
      const actor = { userId: owner.user_id, sessionId: session.id }, target = randomUUID();
      await pool.execute("INSERT INTO users (id, display_name, account_status) VALUES (?, 'Admin candidate', 'active')", [target]);
      await pool.execute("INSERT INTO user_role_assignments (user_id, role_id) VALUES (?, 'user'), (?, 'teacher')", [target, target]);
      const access = createAccessManagement(pool), check = createAdminPermissionCheck(pool);
      const assigned = await access.appoint(actor, target, null);
      const [[appointment]] = await pool.execute("SELECT DATE_FORMAT(created_at, '%Y-%m-%dT%H:%i:%s.%f') AS appointedAt FROM admin_access WHERE user_id=?", [target]);
      const listed = (await access.list(actor, 50, null)).items.find(x => x.userId === target);
      assert.equal(listed.permissionCount, assigned.permissions.length); assert.deepEqual(Object.keys(listed).sort(), ['displayName','permissionCount','userId']);
      assert.equal((await access.detail(actor,target)).appointedAt, appointment.appointedAt);
      assert.equal(await check(target, 'courses:read'), true);
      assert.equal(await check(target, 'courses:approve'), false);
      const attempts = await Promise.allSettled([
        access.update(actor, target, assigned.version, ['courses:read'], false, 'دلیل تغییر مجوز'),
        access.update(actor, target, assigned.version, ['articles:read'], false, 'دلیل تغییر مجوز')
      ]);
      assert.equal(attempts.filter(x => x.status === 'fulfilled').length, 1);
      assert.equal(attempts.filter(x => x.status === 'rejected' && x.reason.code === 'CONFLICT').length, 1);
      const [[changeAudit]] = await pool.execute("SELECT reason FROM access_audit WHERE target_id=? AND action='admin_permissions_changed'", [target]);
      assert.equal(changeAudit.reason, 'دلیل تغییر مجوز');
      let latest = await access.detail(actor, target);
      latest=await access.update(actor,target,latest.version,[...latest.permissions,'podcasts:approve'],false,null);
      const [permissionNotices]=await pool.execute("SELECT n.id,n.sender_id,n.sender_name,n.message,r.user_id AS recipient FROM notifications n JOIN notification_recipients r ON r.notification_id=n.id WHERE n.audience='targeted' AND r.user_id=? AND n.message LIKE 'metalearn-private-notification:v1:%'",[target]);
      assert.equal(permissionNotices.length,1);assert.equal(permissionNotices[0].sender_id,actor.userId);assert.equal(permissionNotices[0].recipient,target);assert.match(permissionNotices[0].message,/podcasts:approve/);
      const [recipients]=await pool.execute('SELECT user_id FROM notification_recipients WHERE notification_id=?',[permissionNotices[0].id]);assert.equal(recipients.length,1);
      await assert.rejects(access.update(actor, target, latest.version, [], false, null), { code: 'CONFIRM_REQUIRED' });
      assert.equal(await access.update(actor, target, latest.version, [], true, null), null);
      assert.equal(await check(target, 'courses:read'), false);
      const [roles] = await pool.execute('SELECT role_id FROM user_role_assignments WHERE user_id=?', [target]);
      assert.deepEqual(roles.map(r => r.role_id).sort(), ['teacher', 'user']);
      const [targetAudit] = await pool.execute('SELECT id FROM access_audit WHERE target_id=?', [target]);
      const auditItems = (await access.audit(actor, 50, null)).items;
      assert.equal(targetAudit.length, 3);assert.ok(targetAudit.every(row => auditItems.some(item => item.id === row.id)));
      assert.deepEqual(Object.keys(auditItems.find(item => item.id === targetAudit[0].id)).sort(), ['action','createdAt','id']);
      assert.equal((await access.auditDetail(actor,targetAudit[0].id)).targetId,target);
      const reassigned = await access.appoint(actor, target, null);
      await assert.rejects(access.update(actor, target, latest.version, [], true, null), { code: 'CONFLICT' });
      assert.notEqual(reassigned.version, assigned.version);
      await assert.rejects(access.list({ userId: target, sessionId: actor.sessionId }, 50, null), { code: 'UNAUTHORIZED' });
      await assert.rejects(access.detail({ userId: target, sessionId: actor.sessionId }, target), { code: 'UNAUTHORIZED' });
    });
    await t.test('podcast list uses current admin grants and session in MariaDB', async () => {
      const [[owner]]=await pool.query('SELECT user_id FROM platform_owner WHERE singleton=1');
      const [[ownerSession]]=await pool.execute("SELECT id FROM auth_sessions WHERE user_id=? AND status='active' LIMIT 1",[owner.user_id]);
      const staff=randomUUID(),session=randomUUID(),access=createAccessManagement(pool);
      await pool.execute("INSERT INTO users (id,display_name,account_status) VALUES (?,'Podcast Staff','active')",[staff]);
      const assigned=await access.appoint({userId:owner.user_id,sessionId:ownerSession.id},staff,null);
      const changed=await access.update({userId:owner.user_id,sessionId:ownerSession.id},staff,assigned.version,['podcasts:update'],false,null);
      await pool.execute("INSERT INTO auth_sessions (id,user_id,status,last_seen_at,expires_at) VALUES (?,?,'active',?,?)",[session,staff,new Date(),new Date(Date.now()+3600000)]);
      const list=createPodcastListService(pool),actor={userId:staff,sessionId:session};
      const ownerActor={userId:owner.user_id,sessionId:ownerSession.id},writer=createPodcastWriter(pool);
      const media={audioKey:randomUUID(),coverKey:randomUUID(),audioFormat:'mp3',audioBytes:10};
      const pending=await writer.create(actor,{title:'Pending approval integration',description:'Description',tags:['#pending_approval'],related:[],confirmation:'ارسال برای بررسی'},media);
      assert.equal(pending.status,'pending');assert.ok((await list.list(actor,'working',null)).items.some(item=>item.id===pending.id));
      const page=await list.list(actor,'all',null);assert.ok(page.totalPublished>=1);assert.ok(page.items.some(item=>item.title==='Integration podcast'));assert.ok(page.items.every(item=>item.authorId===undefined));
      await list.list(actor,'mine',null);await list.list(actor,'related',null);await list.list(actor,'working',null);await assert.rejects(list.list(actor,'queue',null));
      await assert.rejects(list.countQueue(actor));
      const reviewer=await access.update({userId:owner.user_id,sessionId:ownerSession.id},staff,changed.version,['podcasts:update','podcasts:approve'],false,null);
      assert.ok(Number.isSafeInteger(await list.countQueue(actor)));
      const reviewDir=await mkdtemp(join(tmpdir(),'podcast-approve-db-'));
      try {
        const review=createPodcastOwnerService(pool,reviewDir);await assert.rejects(review.approve(actor,pending.id,pending.revisionId),{code:'FORBIDDEN'});
        assert.equal((await review.detail(actor,pending.id,true)).reviewRevisionId,null);
        const ownerQueue=await list.list(ownerActor,'queue',null);assert.ok(ownerQueue.items.some(item=>item.id===pending.id));
        await assert.rejects(review.approve(ownerActor,pending.id,pending.revisionId),{code:'MEDIA_UNAVAILABLE'});
        await mkdir(join(reviewDir,'audio'));await mkdir(join(reviewDir,'covers'));await writeFile(join(reviewDir,'audio',`${media.audioKey}.mp3`),'0123456789');await writeFile(join(reviewDir,'covers',`${media.coverKey}.webp`),await sharp({create:{width:8,height:8,channels:3,background:'#0aa'}}).webp().toBuffer());
        await review.approve(ownerActor,pending.id,pending.revisionId);
        assert.ok(!(await list.list(actor,'working',null)).items.some(item=>item.id===pending.id));
        assert.ok((await list.list(actor,'mine',null)).items.some(item=>item.id===pending.id));
        assert.ok((await list.list(actor,'all',null,'Pending approval integration')).items.some(item=>item.id===pending.id));
        await assert.rejects(review.approve(ownerActor,pending.id,pending.revisionId),{code:'CONFLICT'});
        const editor=createPodcastEditor(pool,reviewDir),snapshot=await editor.detail(actor,pending.id);
        const editInput={title:'Edited once',description:'Updated',tags:['#edited'],related:[],confirmation:'ارسال برای بررسی'};
        const attempts=await Promise.allSettled([editor.submit(actor,pending.id,snapshot.revisionId,editInput),editor.submit(actor,pending.id,snapshot.revisionId,editInput)]);
        assert.equal(attempts.filter(x=>x.status==='fulfilled').length,1);assert.equal(attempts.filter(x=>x.status==='rejected').length,1);
        const [[workingEdit]]=await pool.execute('SELECT revision_id,submitted_by FROM podcast_working_copies WHERE podcast_id=?',[pending.id]);assert.equal(workingEdit.submitted_by,staff);
        // A disposable transaction recreates the historic mixed local/UTC submitted_at values.
        // Both views must sort the shared revision timestamps, across page boundaries.
        const ordering=await pool.getConnection();
        try {
          await ordering.beginTransaction();
          await ordering.execute("UPDATE podcast_revisions SET created_at='2099-01-02 00:00:00.000' WHERE id=?",[workingEdit.revision_id]);
          await ordering.execute("UPDATE podcast_working_copies SET submitted_at='2098-01-01 00:00:00.000' WHERE podcast_id=?",[pending.id]);
          const inserted=[];
          for(let i=0;i<9;i++){
            const podcast=randomUUID(),revision=randomUUID();inserted.push(podcast);
            await ordering.execute('INSERT INTO podcasts (id,author_id) VALUES (?,?)',[podcast,staff]);
            await ordering.execute('INSERT INTO podcast_revisions (id,podcast_id,title,created_at) VALUES (?,?,?,?)',[revision,podcast,`Ordering ${i}`,`2099-01-01 00:00:0${i}.000`]);
            await ordering.execute("INSERT INTO podcast_working_copies (podcast_id,revision_id,status,submitted_by,submitted_at) VALUES (?,?,'pending',?,?)",[podcast,revision,staff,`2099-12-01 00:00:0${8-i}.000`]);
          }
          const expected=[pending.id,...inserted.reverse()];
          for(const [view,user] of [['working',staff],['queue',owner.user_id]]){
            const first=await listPodcastMetadata(ordering,view,user,null);assert.equal(first.items.length,7);assert.ok(first.nextCursor);
            const second=await listPodcastMetadata(ordering,view,user,first.nextCursor);
            assert.deepEqual([...first.items,...second.items].slice(0,10).map(item=>item.id),expected);
          }
        } finally {await ordering.rollback();ordering.release()}
        const myPending=await list.list(actor,'working',null);assert.ok(myPending.items.some(item=>item.id===pending.id&&item.isEdit));const myDetail=await review.detail(actor,pending.id,true);assert.equal(myDetail.reviewRevisionId,null);assert.equal(myDetail.comparisonRevisionId,workingEdit.revision_id);assert.equal((await review.comparison(actor,pending.id,workingEdit.revision_id)).after.title,'Edited once');
        const [[oldPublic]]=await pool.execute('SELECT revision_id FROM podcast_publications WHERE podcast_id=?',[pending.id]);assert.equal(oldPublic.revision_id,snapshot.revisionId);
        const compare=await review.comparison(ownerActor,pending.id,workingEdit.revision_id);assert.equal(compare.before.title,'Pending approval integration');assert.equal(compare.after.title,'Edited once');assert.deepEqual(compare.mediaChanged,{audio:false,cover:false});assert.ok((await review.comparisonMedia(ownerActor,pending.id,workingEdit.revision_id,'before')).audioKey);await assert.rejects(review.comparison(ownerActor,pending.id,snapshot.revisionId),{code:'CONFLICT'});
        assert.ok((await list.list(ownerActor,'queue',null)).items.some(x=>x.id===pending.id&&x.isEdit));
        await assert.rejects(review.approve(actor,pending.id,workingEdit.revision_id),{code:'FORBIDDEN'});
        assert.deepEqual(await review.approve(ownerActor,pending.id,workingEdit.revision_id),{status:'published',cleanupComplete:true});
        const [[newPublic]]=await pool.execute('SELECT revision_id FROM podcast_publications WHERE podcast_id=?',[pending.id]);assert.equal(newPublic.revision_id,workingEdit.revision_id);
        const [oldRevision]=await pool.execute('SELECT id FROM podcast_revisions WHERE id=?',[snapshot.revisionId]);assert.equal(oldRevision.length,0);
        assert.equal((await readFile(join(reviewDir,'audio',`${media.audioKey}.mp3`))).toString(),'0123456789');

      } finally {await rm(reviewDir,{recursive:true,force:true})}

      const rejectDir=await mkdtemp(join(tmpdir(),'podcast-reject-db-'));
      try {
        const rejectedMedia={audioKey:randomUUID(),coverKey:randomUUID(),audioFormat:'mp3',audioBytes:10};
        const rejected=await writer.create(actor,{title:'Rejected sample',description:'Private',tags:['#reject'],related:[],confirmation:'ارسال برای بررسی'},rejectedMedia);
        await mkdir(join(rejectDir,'audio'));await mkdir(join(rejectDir,'covers'));
        await writeFile(join(rejectDir,'audio',`${rejectedMedia.audioKey}.mp3`),'audio');await writeFile(join(rejectDir,'covers',`${rejectedMedia.coverKey}.webp`),'cover');
        const rejection=createPodcastOwnerService(pool,rejectDir);await assert.rejects(rejection.reject(actor,rejected.id,rejected.revisionId,'reason'),{code:'FORBIDDEN'});
        assert.deepEqual(await rejection.reject(ownerActor,rejected.id,rejected.revisionId,'reason'),{cleanupComplete:true});
        const [gone]=await pool.execute('SELECT id FROM podcasts WHERE id=?',[rejected.id]);assert.equal(gone.length,0);
        await assert.rejects(readFile(join(rejectDir,'audio',`${rejectedMedia.audioKey}.mp3`)),{code:'ENOENT'});
        await assert.rejects(readFile(join(rejectDir,'covers',`${rejectedMedia.coverKey}.webp`)),{code:'ENOENT'});
        const notifications=createNotificationService(pool),notices=await notifications.list(actor,null);const rejectedNotice=(await Promise.all(notices.items.map(n=>notifications.detail(actor,n.id)))).find(n=>n.message.includes('Rejected sample')&&n.message.includes('reason'));assert.ok(rejectedNotice);
        assert.equal((await notifications.detail(ownerActor,rejectedNotice.id)).message,rejectedNotice.message);
      } finally {await rm(rejectDir,{recursive:true,force:true})}

      await access.update({userId:owner.user_id,sessionId:ownerSession.id},staff,reviewer.version,['users:read'],false,null);
      await assert.rejects(list.countQueue(actor));await assert.rejects(list.list(actor,'all',null));
    });
    await t.test('scoped admin directory hides privileged accounts and immediately rechecks role, grant and session', async () => {
      const [[owner]]=await pool.query('SELECT user_id FROM platform_owner WHERE singleton=1');
      const [[ownerSession]]=await pool.execute("SELECT id FROM auth_sessions WHERE user_id=? AND status='active' LIMIT 1",[owner.user_id]);
      const staff=randomUUID(), staffSession=randomUUID(), ordinary=randomUUID(), otherAdmin=randomUUID();
      for(const [id,name] of [[staff,'Scoped Admin'],[ordinary,'Scoped Ordinary'],[otherAdmin,'Scoped Other Admin']])
        await pool.execute("INSERT INTO users (id,display_name,account_status) VALUES (?,?,'active')",[id,name]);
      const access=createAccessManagement(pool),ownerActor={userId:owner.user_id,sessionId:ownerSession.id};
      const assignment=await access.appoint(ownerActor,staff,null);await access.appoint(ownerActor,otherAdmin,null);
      await pool.execute("INSERT INTO auth_sessions (id,user_id,status,last_seen_at,expires_at) VALUES (?,?,'active',?,?)",[staffSession,staff,new Date(),new Date(Date.now()+3600000)]);
      const users=createAdministrationUsers(pool),actor={userId:staff,sessionId:staffSession};
      const result=await users.staffList(actor,'Scoped',null);
      assert.ok(result.items.some(item=>item.id===ordinary));assert.ok(!result.items.some(item=>item.id===staff||item.id===otherAdmin||item.id===owner.user_id));
      assert.equal(await users.staffDetail(actor,owner.user_id),null);assert.equal(await users.staffDetail(actor,otherAdmin),null);
      assert.equal((await users.staffDetail(actor,ordinary)).displayName,'Scoped Ordinary');
      await pool.execute("INSERT INTO user_contacts (id,user_id,type,value,normalized_value,verified_at) VALUES (?,?,'email','scoped@example.test',?,?)",[randomUUID(),ordinary,Buffer.from(`scoped-${ordinary}@example.test`),new Date()]);
      assert.equal((await users.staffSensitiveRead(actor,ordinary,'contacts')).status,'unauthorized');
      assert.equal((await users.staffList(actor,`scoped-${ordinary}@example.test`,null)).items.length,0);
      assert.equal((await users.staffSensitiveRead(actor,ordinary,'wallet')).status,'unauthorized');
      assert.equal(await users.setStatus(actor,ordinary,'active','Scoped Ordinary',true),'unauthorized');
      const changed=await access.update(ownerActor,staff,assignment.version,['users:read','users:contacts:read','wallets:read','users:suspend','users:delete','admins:read'],false,null);
      assert.ok(changed);
      assert.ok(!(await users.staffList(actor,'Scoped',null)).items.some(item=>item.id===otherAdmin));
      assert.equal(await users.staffDetail(actor,otherAdmin),null);
      assert.equal((await users.staffSensitiveRead(actor,ordinary,'contacts')).data[0].value,'scoped@example.test');
      assert.equal((await users.staffList(actor,`scoped-${ordinary}@example.test`,null)).items[0].id,ordinary);
      assert.equal((await users.staffSensitiveRead(actor,ordinary,'wallet')).data.balance,0);
      assert.equal((await users.staffSensitiveRead(actor,otherAdmin,'contacts')).status,'not_found');
      assert.equal(await users.setStatus(actor,otherAdmin,'active','Scoped Other Admin',true),'not_found');
      assert.equal(await users.deleteAccount(actor,otherAdmin,'Scoped Other Admin',true),'not_found');
      const otherSession=randomUUID();
      await pool.execute("INSERT INTO auth_sessions (id,user_id,status,last_seen_at,expires_at) VALUES (?,?,'active',?,?)",[otherSession,ordinary,new Date(),new Date(Date.now()+3600000)]);
      const refreshId=randomUUID();await pool.execute('INSERT INTO refresh_tokens (id,session_id,family_id,token_hash,expires_at) VALUES (?,?,?,?,?)',[refreshId,otherSession,randomUUID(),Buffer.from(randomUUID()),new Date(Date.now()+3600000)]);
      assert.equal((await users.sessions.list(actor,ordinary,true,null)).status,'unauthorized');
      const sessionGrants=await access.update(ownerActor,staff,changed.version,['users:read','users:contacts:read','wallets:read','users:suspend','users:delete','users:sessions:revoke'],false,null);
      assert.ok(sessionGrants);
      assert.ok((await users.sessions.list(actor,ordinary,true,null)).data.items.some(item=>item.id===otherSession));
      assert.equal((await users.sessions.list(actor,otherAdmin,true,null)).status,'not_found');
      assert.equal((await users.sessions.list(actor,owner.user_id,true,null)).status,'not_found');
      assert.equal((await users.sessions.revoke(actor,ordinary,true,otherSession,'Wrong')).status,'conflict');
      assert.equal((await users.sessions.revoke(actor,ordinary,true,otherSession,'Scoped Ordinary')).status,'ok');
      const [[revokedSession]]=await pool.execute('SELECT status FROM auth_sessions WHERE id=?',[otherSession]);assert.equal(revokedSession.status,'revoked');
      const [[revokedRefresh]]=await pool.execute('SELECT revoked_at FROM refresh_tokens WHERE id=?',[refreshId]);assert.ok(revokedRefresh.revoked_at);
      const [[sessionAudit]]=await pool.execute("SELECT action FROM access_audit WHERE target_id=? AND action='session_revoked'",[ordinary]);assert.equal(sessionAudit.action,'session_revoked');
      await pool.execute("DELETE FROM admin_permission_grants WHERE user_id=? AND permission='users:sessions:revoke'",[staff]);
      assert.equal((await users.sessions.list(actor,ordinary,true,null)).status,'unauthorized');
      const racingTarget=randomUUID();await pool.execute("INSERT INTO users (id,display_name,account_status) VALUES (?,'Scoped Race','active')",[racingTarget]);
      const [appointRace,deleteRace]=await Promise.allSettled([
        access.appoint(ownerActor,racingTarget,null),
        users.deleteAccount(actor,racingTarget,'Scoped Race',true)
      ]);
      if (appointRace.status==='fulfilled') {
        assert.equal(deleteRace.status,'fulfilled');assert.equal(deleteRace.value,'not_found');
      } else {
        assert.equal(appointRace.reason.code,'NOT_FOUND');assert.equal(deleteRace.status,'fulfilled');assert.equal(deleteRace.value,'ok');
      }

      assert.equal(await users.setStatus(actor,ordinary,'active','Scoped Ordinary',true),'ok');
      assert.equal(await users.setStatus(actor,ordinary,'suspended','Scoped Ordinary',true),'ok');
      assert.equal(await users.deleteAccount(actor,ordinary,'Wrong',true),'conflict');
      assert.equal(await users.deleteAccount(actor,ordinary,'Scoped Ordinary',true),'ok');
      assert.equal(await users.staffDetail(actor,ordinary),null);
      await pool.execute("DELETE FROM admin_permission_grants WHERE user_id=? AND permission='users:read'",[staff]);
      assert.equal((await users.staffList(actor,'Scoped',null)).items.length,0);assert.equal(await users.staffDetail(actor,ordinary),null);
      await pool.execute("INSERT INTO admin_permission_grants (user_id,permission) VALUES (?,'users:read')",[staff]);
      await pool.execute("UPDATE auth_sessions SET status='revoked' WHERE id=?",[staffSession]);
      assert.equal((await users.staffList(actor,'Scoped',null)).items.length,0);assert.equal(await users.staffDetail(actor,ordinary),null);
    });
    await t.test('permanent deletion removes only the target and all current linked data', async () => {
      const [[owner]] = await pool.query('SELECT user_id FROM platform_owner WHERE singleton=1');
      const [[ownerSession]] = await pool.execute("SELECT id FROM auth_sessions WHERE user_id=? AND status='active' LIMIT 1", [owner.user_id]);
      const actor={userId:owner.user_id,sessionId:ownerSession.id}, target=randomUUID(), other=randomUUID(), contact=randomUUID(), challenge=randomUUID(), subject=Buffer.from(`subject-${randomUUID()}`), photo=randomUUID(), now=new Date();
      const directory=await mkdtemp(join(tmpdir(),'metalearn-erasure-integration-'));
      try {
        await pool.execute("INSERT INTO users (id,display_name,account_status,avatar_photo_key) VALUES (?, 'Deletion target', 'active', ?)",[target,photo]);
        await pool.execute("INSERT INTO users (id,display_name,account_status) VALUES (?, 'Other account', 'active')",[other]);
        await pool.execute("INSERT INTO user_role_assignments (user_id,role_id) VALUES (?, 'user'), (?, 'user')",[target,other]);
        await pool.execute("INSERT INTO user_contacts (id,user_id,type,value,normalized_value,verified_at) VALUES (?,?,'phone','synthetic',?,?)",[contact,target,Buffer.from(`delete-${target}`),now]);
        await pool.execute('INSERT INTO password_credentials (id,user_id,password_hash,password_changed_at) VALUES (?,?,?,?)',[randomUUID(),target,'test-hash',now]);
        await pool.execute("INSERT INTO external_identities (id,user_id,provider,provider_subject) VALUES (?,?,'google',?)",[randomUUID(),target,subject]);
        await pool.execute('INSERT INTO google_pending_registrations (token_hash,subject,display_name,expires_at) VALUES (?,?,?,?)',[Buffer.alloc(32,101),subject,'Pending',new Date(Date.now()+600000)]);
        await pool.execute("INSERT INTO auth_challenges (id,user_id,contact_id,purpose,code_digest,expires_at,max_attempts) VALUES (?,?,?,'phone_verification',?,?,5)",[challenge,target,contact,Buffer.alloc(32,2),new Date(Date.now()+600000)]);
        await pool.execute('INSERT INTO registration_flows (token_hash,user_id,contact_id,challenge_id,expires_at) VALUES (?,?,?,?,?)',[Buffer.alloc(32,102),target,contact,challenge,new Date(Date.now()+600000)]);
        await pool.execute('INSERT INTO recovery_flows (token_hash,user_id,contact_id,challenge_id,expires_at) VALUES (?,?,?,?,?)',[Buffer.alloc(32,103),target,contact,challenge,new Date(Date.now()+600000)]);
        await pool.execute('INSERT INTO password_reset_grants (token_hash,user_id,expires_at) VALUES (?,?,?)',[Buffer.alloc(32,104),target,new Date(Date.now()+600000)]);
        await pool.execute("INSERT INTO pending_contacts (id,user_id,type,value,normalized_value,code_digest,expires_at) VALUES (?,?,'email','pending',?,?,?)",[randomUUID(),target,Buffer.from(`pending-${target}`),Buffer.alloc(32,5),new Date(Date.now()+600000)]);
        await pool.execute("INSERT INTO security_notifications (id,user_id,event,available_at) VALUES (?,?,'password_changed',?)",[randomUUID(),target,now]);
        await pool.execute('INSERT INTO demo_wallet_entries (user_id,request_id,amount_toman,balance_after_toman) VALUES (?,?,10000,10000)',[target,randomUUID()]);
        const targetSession=await issueSession(pool,target,now,{contactId:contact,passwordHash:'test-hash'});
        await createAccessManagement(pool).appoint(actor,target,null);
        await writeFile(join(directory,`${photo}.webp`),'photo');
        const ownPodcast=randomUUID(),ownRevision=randomUUID(),otherPodcast=randomUUID(),otherRevision=randomUUID(),audio=randomUUID(),cover=randomUUID();
        await pool.execute('INSERT INTO podcasts (id,author_id) VALUES (?,?),(?,?)',[ownPodcast,target,otherPodcast,other]);
        await pool.execute("INSERT INTO podcast_revisions (id,podcast_id,title,audio_key,audio_format,audio_bytes,cover_key) VALUES (?,?,'Owned',?,'mp3',5,?),(?,?,'Other',?,'mp3',5,?)",[ownRevision,ownPodcast,audio,cover,otherRevision,otherPodcast,audio,cover]);
        await pool.execute('INSERT INTO podcast_publications (podcast_id,revision_id,published_by) VALUES (?,?,?),(?,?,?)',[ownPodcast,ownRevision,owner.user_id,otherPodcast,otherRevision,target]);
        const mediaDir=join(directory,'podcasts');await mkdir(join(mediaDir,'audio'),{recursive:true});await mkdir(join(mediaDir,'covers'));await writeFile(join(mediaDir,'audio',`${audio}.mp3`),'audio');await writeFile(join(mediaDir,'covers',`${cover}.webp`),'cover');
        const photos=createAvatarPhotos(pool,Buffer.alloc(32,7),directory), remove=createUserDeletion(pool,photos,mediaDir);
        assert.equal(await remove(actor,owner.user_id,'anything'),'conflict');
        assert.equal(await remove(actor,target,'wrong'),'conflict');
        assert.equal(await remove(actor,target,'Deletion target'),'ok');
        for(const table of ['users','user_contacts','password_credentials','external_identities','user_role_assignments','auth_sessions','auth_challenges','registration_flows','recovery_flows','password_reset_grants','pending_contacts','security_notifications','admin_access','admin_permission_grants','demo_wallet_entries']) {
          const column=table==='users'?'id':'user_id';
          const [rows]=await pool.execute(`SELECT COUNT(*) AS n FROM ${table} WHERE ${column}=?`,[target]);assert.equal(Number(rows[0].n),0,table);
        }
        const [[remainingAudit]]=await pool.execute('SELECT COUNT(*) AS n FROM access_audit WHERE actor_id=? OR target_id=?',[target,target]);assert.equal(Number(remainingAudit.n),0);
        const [[pendingGoogle]]=await pool.execute('SELECT COUNT(*) AS n FROM google_pending_registrations WHERE subject=?',[subject]);assert.equal(Number(pendingGoogle.n),0);
        const [[otherUser]]=await pool.execute('SELECT COUNT(*) AS n FROM users WHERE id=?',[other]);assert.equal(Number(otherUser.n),1);
        const [[ownGone]]=await pool.execute('SELECT COUNT(*) AS n FROM podcasts WHERE id=?',[ownPodcast]);assert.equal(Number(ownGone.n),0);
        const [[otherPublication]]=await pool.execute('SELECT published_by FROM podcast_publications WHERE podcast_id=?',[otherPodcast]);assert.equal(otherPublication.published_by,null);
        assert.equal((await readFile(join(mediaDir,'audio',`${audio}.mp3`))).toString(),'audio');assert.equal((await readFile(join(mediaDir,'covers',`${cover}.webp`))).toString(),'cover');
        assert.equal(await rotateSession(pool,targetSession.token,new Date()),null);assert.equal(await photos.read(photo),null);
      } finally { await rm(directory,{recursive:true,force:true}); }
    });
    await t.test('demo wallet serializes concurrent credits, deduplicates retries, and scopes history', async () => {
      const user = randomUUID(), other = randomUUID(), session = randomUUID(), now = new Date();
      await pool.execute("INSERT INTO users (id,display_name,account_status) VALUES (?,'Demo wallet','active'),(?,'Other user','active')", [user,other]);
      await pool.execute("INSERT INTO auth_sessions (id,user_id,status,last_seen_at,expires_at) VALUES (?,?,'active',?,?)", [session,user,now,new Date(now.getTime()+60000)]);
      const wallet = createDemoWallet(pool), key = randomUUID();
      const same = await Promise.all(Array.from({length: 6}, () => wallet.topUp(user,session,key,50000)));
      assert.equal(same.filter(item => item.status === 'ok' && !item.replayed).length, 1);
      assert.equal(same.filter(item => item.status === 'ok' && item.replayed).length, 5);
      assert.equal((await wallet.topUp(user,session,key,60000)).status,'conflict');
      const credits = await Promise.all(Array.from({length: 6}, () => wallet.topUp(user,session,randomUUID(),10000)));
      assert.ok(credits.every(item => item.status === 'ok'));
      const history = await wallet.read(user,null,3);
      assert.equal(history.balance,110000); assert.equal(history.entries.length,3); assert.ok(history.nextCursor);
      assert.equal((await wallet.read(user,history.nextCursor,20)).entries.length,4);
      assert.equal((await wallet.read(other,null,20)).balance,0);
      await pool.execute("UPDATE auth_sessions SET status='revoked' WHERE id=?", [session]);
      assert.equal((await wallet.topUp(user,session,randomUUID(),10000)).status,'unauthorized');
    });
    await t.test('profile changes affect only the authenticated active account', async () => {
      const user = randomUUID(), other = randomUUID(), session = randomUUID(), now = new Date();
      await pool.execute("INSERT INTO users (id, display_name, account_status) VALUES (?, 'Before name', 'active'), (?, 'Other name', 'active')", [user, other]);
      await pool.execute("INSERT INTO auth_sessions (id, user_id, status, last_seen_at, expires_at) VALUES (?, ?, 'active', ?, ?)", [session, user, now, new Date(now.getTime() + 60000)]);
      const writer = createProfileWriter(pool);
      assert.equal(await writer.updateName(other, session, 'Wrong target'), false);
      assert.equal(await writer.updateName(user, session, 'Updated name'), true);
      const [[row]] = await pool.execute('SELECT display_name FROM users WHERE id=?', [user]);
      assert.equal(row.display_name, 'Updated name');
      const directory = await mkdtemp(join(tmpdir(), 'metalearn-integration-avatar-'));
      try {
        const photos = createAvatarPhotos(pool, Buffer.alloc(32, 7), directory);
        const image = await sharp({create: {width: 20, height: 20, channels: 3, background: '#aabbcc'}}).png().toBuffer();
        assert.equal(await photos.save(other, session, image), false);
        assert.equal(await photos.save(user, session, image), true);
        const [[stored]] = await pool.execute('SELECT avatar_id, avatar_photo_key FROM users WHERE id=?', [user]);
        assert.equal(stored.avatar_id, null); assert.ok(stored.avatar_photo_key);
        assert.equal((await sharp(await photos.read(stored.avatar_photo_key)).metadata()).format, 'webp');
      } finally { await rm(directory, { recursive: true, force: true }); }
      assert.equal(await writer.updateAvatar(other, session, 2), false);
      assert.equal(await writer.updateAvatar(user, session, 5), true);
      const [[avatarRow]] = await pool.execute('SELECT avatar_id FROM users WHERE id=?', [user]);
      assert.equal(avatarRow.avatar_id, 5);
      const photoKey = randomUUID();
      await pool.execute('UPDATE users SET avatar_id=NULL, avatar_photo_key=? WHERE id=?', [photoKey, user]);
      assert.equal(await writer.updateAvatar(user, session, 4), true);
      const [[switched]] = await pool.execute('SELECT avatar_id, avatar_photo_key FROM users WHERE id=?', [user]);
      assert.equal(switched.avatar_id, 4); assert.equal(switched.avatar_photo_key, null);
      assert.equal(await writer.updateProfile(other, session, {displayName: 'Wrong target', avatarId: 6}), false);
      assert.equal(await writer.updateProfile(user, session, {displayName: 'Combined name', avatarId: 6}), true);
      const [[combined]] = await pool.execute('SELECT display_name, avatar_id, avatar_photo_key FROM users WHERE id=?', [user]);
      assert.equal(combined.display_name, 'Combined name'); assert.equal(combined.avatar_id, 6); assert.equal(combined.avatar_photo_key, null);
      await pool.execute("UPDATE auth_sessions SET status='revoked' WHERE id=?", [session]);
      assert.equal(await writer.updateProfile(user, session, {displayName: 'After revoke'}), false);
      assert.equal(await writer.updateName(user, session, 'After revoke'), false);
      assert.equal(await writer.updateAvatar(user, session, 2), false);
    });
    await t.test('Google first password is atomic and cannot overwrite a concurrent winner', async () => {
      const user = randomUUID(), contact = randomUUID(), subject = `password-setup-${randomUUID()}`, now = new Date();
      const email = `setup-${randomUUID()}@gmail.com`;
      await pool.execute("INSERT INTO users (id,display_name,account_status) VALUES (?,'Google password','active')", [user]);
      await pool.execute("INSERT INTO user_contacts (id,user_id,type,value,normalized_value,verified_at) VALUES (?,?,'email',?,?,?)", [contact,user,email,Buffer.from(email),now]);
      await pool.execute("INSERT INTO external_identities (id,user_id,provider,provider_subject) VALUES (?,?,'google',?)", [randomUUID(),user,Buffer.from(subject)]);
      const acting = await issueGoogleSession(pool,user,subject,now);
      const service = createPasswordChange(pool,Buffer.alloc(32,29));
      const [first, second] = await Promise.all([
        service.setInitial(user,acting.sessionId,acting.token,'First valid password 123','setup-ip'),
        service.setInitial(user,acting.sessionId,acting.token,'Second valid password 456','setup-ip')
      ]);
      const winners = [first, second].filter(Boolean); assert.equal(winners.length, 1);
      const [[credentials]] = await pool.execute('SELECT COUNT(*) AS n FROM password_credentials WHERE user_id=?', [user]);
      assert.equal(Number(credentials.n), 1);
      const [sessions] = await pool.execute('SELECT id,status FROM auth_sessions WHERE user_id=?', [user]);
      assert.equal(sessions.find(row => row.id === acting.sessionId).status, 'revoked');
      assert.equal(sessions.find(row => row.id === winners[0].sessionId).status, 'active');
      assert.ok(await rotateSession(pool,winners[0].token,new Date()));
    });
    await t.test('changing a password rotates the current session and revokes previous sessions', async () => {
      const user = randomUUID(), contact = randomUUID(), now = new Date();
      const email = `password-${randomUUID()}@example.test`, previous = 'Old test password 123X', replacement = 'New test password 456Y';
      await pool.execute("INSERT INTO users (id,display_name,account_status) VALUES (?,'Password test','active')", [user]);
      await pool.execute("INSERT INTO user_contacts (id,user_id,type,value,normalized_value,verified_at) VALUES (?,?,'email',?,?,?)", [contact,user,email,Buffer.from(email),now]);
      const passwordHash = await hashPassword(previous);
      await pool.execute('INSERT INTO password_credentials (id,user_id,password_hash,password_changed_at) VALUES (?,?,?,?)', [randomUUID(),user,passwordHash,now]);
      const acting = await issueSession(pool,user,now,{contactId:contact,passwordHash});
      const other = await issueSession(pool,user,now,{contactId:contact,passwordHash});
      const service = createPasswordChange(pool,Buffer.alloc(32,19));
      assert.equal(await service.change(user,acting.sessionId,acting.token,'wrong',replacement,'password-test-ip'),null);
      const next = await service.change(user,acting.sessionId,acting.token,previous,replacement,'password-test-ip');
      assert.ok(next && next.sessionId !== acting.sessionId);
      const [rows] = await pool.execute('SELECT id,status FROM auth_sessions WHERE user_id=?', [user]);
      assert.equal(rows.find(row=>row.id===acting.sessionId).status,'revoked');
      assert.equal(rows.find(row=>row.id===other.sessionId).status,'revoked');
      assert.equal(rows.find(row=>row.id===next.sessionId).status,'active');
      assert.equal(await rotateSession(pool,acting.token,new Date()),null);
      assert.ok(await rotateSession(pool,next.token,new Date()));
      const [[notices]] = await pool.execute("SELECT COUNT(*) AS count FROM security_notifications WHERE user_id=? AND event='password_changed'", [user]);
      assert.equal(notices.count,1);
    });
    await t.test('session revocation is isolated and preserves the acting session', async () => {
      const user = randomUUID(), another = randomUUID(), current = randomUUID(), other = randomUUID(), foreign = randomUUID(), now = new Date(), expiry = new Date(now.getTime()+3600000);
      await pool.execute("INSERT INTO users (id, display_name, account_status) VALUES (?, 'Session test', 'active'), (?, 'Other account', 'active')", [user, another]);
      for (const [id, owner] of [[current,user],[other,user],[foreign,another]]) {
        await pool.execute("INSERT INTO auth_sessions (id,user_id,status,last_seen_at,expires_at) VALUES (?,?,'active',?,?)", [id,owner,now,expiry]);
        await pool.execute('INSERT INTO refresh_tokens (id,session_id,family_id,token_hash,expires_at) VALUES (?,?,?,?,?)', [randomUUID(),id,randomUUID(),Buffer.from(randomUUID()),expiry]);
      }
      const service = createSessionManagement(pool);
      assert.equal(await service.revoke(user,current,current),'current');
      assert.equal(await service.revoke(user,current,foreign),'not_found');
      assert.equal(await service.revoke(user,current,null),'ok');
      const [sessions] = await pool.execute('SELECT id,status FROM auth_sessions WHERE user_id=?', [user]);
      assert.equal(sessions.find(row=>row.id===current).status,'active');
      assert.equal(sessions.find(row=>row.id===other).status,'revoked');
      const [[token]] = await pool.execute('SELECT revoked_at FROM refresh_tokens WHERE session_id=?', [other]);
      assert.ok(token.revoked_at);
      const [[untouched]] = await pool.execute('SELECT status FROM auth_sessions WHERE id=?', [foreign]);
      assert.equal(untouched.status,'active');
    });
    await t.test('email conflicts are revealed only after proof, without transferring the contact', async () => {
      const owner = randomUUID(), applicant = randomUUID(), session = randomUUID(), now = new Date();
      const address = `occupied-${randomUUID()}@example.test`, fresh = `fresh-${randomUUID()}@example.test`;
      await pool.execute("INSERT INTO users (id, display_name, account_status) VALUES (?, 'Email owner', 'active'), (?, 'Email applicant', 'active')", [owner, applicant]);
      await pool.execute("INSERT INTO auth_sessions (id, user_id, status, last_seen_at, expires_at) VALUES (?, ?, 'active', ?, ?)", [session, applicant, now, new Date(now.getTime() + 600000)]);
      await pool.execute("INSERT INTO user_contacts (id, user_id, type, value, normalized_value, verified_at, is_primary) VALUES (?, ?, 'email', ?, ?, ?, 1)", [randomUUID(), owner, address, Buffer.from(address), now]);
      const sent = [];
      const email = { async sendVerificationCode(to, code) { sent.push({to, code}); } };
      const service = createPendingContactService(pool, email, {async sendVerificationCode() {}}, Buffer.alloc(32, 12), Buffer.alloc(32, 13));
      assert.equal(await service.start(applicant, session, 'email', address, 'email-test-ip'), 'accepted');
      assert.equal(sent.length, 1); assert.equal(sent[0].to, address);
      const wrong = sent[0].code === '000000' ? '000001' : '000000';
      assert.equal(await service.verify(applicant, 'email', wrong, 'email-test-ip', session), false);
      assert.equal(await service.verify(applicant, 'email', sent[0].code, 'email-test-ip', session), 'email_taken');
      assert.equal(await service.verify(applicant, 'email', sent[0].code, 'email-test-ip', session), false);
      const [unchanged] = await pool.execute("SELECT user_id FROM user_contacts WHERE type='email' AND normalized_value=?", [Buffer.from(address)]);
      assert.deepEqual(unchanged.map(row => row.user_id), [owner]);
      assert.equal(await service.start(applicant, session, 'email', fresh, 'email-test-ip'), 'accepted');
      assert.equal(await service.verify(applicant, 'email', sent[1].code, 'email-test-ip', session), true);
      const [[added]] = await pool.execute("SELECT user_id, verified_at FROM user_contacts WHERE type='email' AND normalized_value=?", [Buffer.from(fresh)]);
      assert.equal(added.user_id, applicant); assert.ok(added.verified_at);
    });
    await t.test('the shared fixed-window limiter is atomic under concurrent calls', async () => {
      const key = Buffer.alloc(32, 9), now = new Date();
      const outcomes = await Promise.all(Array.from({ length: 20 }, () => consumeRateLimit({ pool, key, scope: 'login-ip', identifier: 'test-peer', max: 5, windowMs: 60000, now })));
      assert.equal(outcomes.filter(Boolean).length, 5);
    });
    await t.test('two concurrent uses of the same challenge produce one success', async () => {
      const userId = randomUUID(), contactId = randomUUID(), challengeId = randomUUID(), key = Buffer.alloc(32, 4), now = new Date();
      const digest = digestChallengeCode(key, { challengeId, contactId, purpose: 'phone_verification' }, '123456');
      await pool.execute("INSERT INTO users (id, display_name, account_status) VALUES (?, 'Synthetic test user', 'pending')", [userId]);
      await pool.execute("INSERT INTO user_contacts (id, user_id, type, value, normalized_value) VALUES (?, ?, 'phone', 'synthetic-only', ?)", [contactId, userId, Buffer.from(`test-${contactId}`)]);
      await pool.execute("INSERT INTO auth_challenges (id, user_id, contact_id, purpose, code_digest, expires_at, max_attempts) VALUES (?, ?, ?, 'phone_verification', ?, ?, 5)", [challengeId, userId, contactId, Buffer.from(digest), new Date(now.getTime() + 60000)]);
      const run = () => consumeChallenge({ store: createMysqlChallengeStore(pool), key, userId, contactId, challengeId, purpose: 'phone_verification', code: '123456', now,
        onSuccess: async tx => { await tx.connection.execute("UPDATE users SET account_status = 'active' WHERE id = ?", [userId]); return true; } });
      const outcomes = await Promise.all([run(), run()]);
      assert.equal(outcomes.filter(result => result.ok).length, 1);
      const [rows] = await pool.execute('SELECT attempts_count, consumed_at FROM auth_challenges WHERE id = ?', [challengeId]);
      assert.equal(rows[0].attempts_count, 1); assert.ok(rows[0].consumed_at);
    });
    await t.test('rotating a Google session preserves its creation time', async () => {
      const userId = randomUUID(), subject = `integration-${randomUUID()}`, now = new Date(Date.now() - 120000);
      await pool.execute("INSERT INTO users (id, display_name, account_status) VALUES (?, 'Synthetic Google user', 'active')", [userId]);
      await pool.execute("INSERT INTO external_identities (id, user_id, provider, provider_subject) VALUES (?, ?, 'google', ?)", [randomUUID(), userId, Buffer.from(subject)]);
      const session = await issueGoogleSession(pool, userId, subject, now);
      const rotated = await rotateSession(pool, session.token, new Date(now.getTime() + 60000));
      assert.ok(rotated); assert.equal(rotated.sessionId, session.sessionId);
      const [rows] = await pool.execute('SELECT created_at, last_seen_at FROM auth_sessions WHERE id = ?', [session.sessionId]);
      assert.equal(rows[0].created_at.getTime(), now.getTime());
      assert.equal(rows[0].last_seen_at.getTime(), now.getTime() + 60000);
    });
    await t.test('creator inbox reads public and targeted notifications and denies ordinary accounts', async () => {
      const [[owner]]=await pool.query('SELECT user_id FROM platform_owner WHERE singleton=1');
      const teacher=randomUUID(),ordinary=randomUUID(),teacherSession=randomUUID(),ordinarySession=randomUUID(),mine=randomUUID(),other=randomUUID(),broadcast=randomUUID();
      for(const [id,name] of [[teacher,'Synthetic teacher'],[ordinary,'Synthetic reader']])await pool.execute("INSERT INTO users (id,display_name,account_status) VALUES (?,?,'active')",[id,name]);
      await pool.execute("INSERT INTO user_role_assignments (user_id,role_id) VALUES (?,'teacher'),(?,'user')",[teacher,ordinary]);
      for(const [session,user] of [[teacherSession,teacher],[ordinarySession,ordinary]])await pool.execute("INSERT INTO auth_sessions (id,user_id,status,last_seen_at,expires_at) VALUES (?,?,'active',?,?)",[session,user,new Date(),new Date(Date.now()+3600000)]);
      for(const [id,audience,message] of [[mine,'targeted','teacher only'],[other,'targeted','other only'],[broadcast,'public','not enabled']])await pool.execute('INSERT INTO notifications (id,audience,sender_id,sender_name,message) VALUES (?,?,?,?,?)',[id,audience,owner.user_id,'Owner',message]);
      await pool.execute('INSERT INTO notification_recipients (notification_id,user_id) VALUES (?,?),(?,?)',[mine,teacher,other,ordinary]);
      const inbox=createNotificationService(pool),result=await inbox.list({userId:teacher,sessionId:teacherSession},null);
      assert.ok(result.items.some(n=>n.id===mine));assert.ok(!result.items.some(n=>n.id===other));assert.ok(result.items.some(n=>n.id===broadcast));
      await assert.rejects(inbox.list({userId:ordinary,sessionId:ordinarySession},null));
      const [[ownerSession]]=await pool.execute("SELECT id FROM auth_sessions WHERE user_id=? AND status='active' LIMIT 1",[owner.user_id]);
      const publicNotice=await inbox.send({userId:owner.user_id,sessionId:ownerSession.id},{title:'Public title',message:'Public body'});
      const delivered=await inbox.detail({userId:teacher,sessionId:teacherSession},publicNotice.id);assert.equal(delivered.title,'Public title');assert.equal(delivered.message,'Public body');assert.equal(delivered.recipients,null);
      const teacherActor={userId:teacher,sessionId:teacherSession},ownerReadActor={userId:owner.user_id,sessionId:ownerSession.id};const beforeUnread=(await inbox.unreadCount(teacherActor)).count;assert.ok(beforeUnread>0);await inbox.markRead(teacherActor,publicNotice.id);await inbox.markRead(teacherActor,publicNotice.id);assert.equal((await inbox.unreadCount(teacherActor)).count,beforeUnread-1);const [reads]=await pool.execute('SELECT user_id FROM notification_reads WHERE notification_id=?',[publicNotice.id]);assert.deepEqual(reads.map(r=>r.user_id),[teacher]);assert.ok((await inbox.unreadCount(ownerReadActor)).count>0);await assert.rejects(inbox.markRead(teacherActor,other));
      await assert.rejects(inbox.send({userId:teacher,sessionId:teacherSession},{title:'Forbidden',message:'No grant'}));
      const admin=randomUUID(),adminSession=randomUUID(),access=createAccessManagement(pool),ownerActor={userId:owner.user_id,sessionId:ownerSession.id};
      await pool.execute("INSERT INTO users (id,display_name,account_status) VALUES (?,'Broadcast admin','active')",[admin]);const appointed=await access.appoint(ownerActor,admin,null);
      await pool.execute("INSERT INTO auth_sessions (id,user_id,status,last_seen_at,expires_at) VALUES (?,?,'active',?,?)",[adminSession,admin,new Date(),new Date(Date.now()+3600000)]);
      await assert.rejects(inbox.send({userId:admin,sessionId:adminSession},{title:'Denied',message:'Not yet'}));
      const privateSent=randomUUID();await pool.execute("INSERT INTO notifications (id,audience,sender_id,sender_name,message) VALUES (?,'targeted',?,'Broadcast admin','sent privately')",[privateSent,admin]);await pool.execute('INSERT INTO notification_recipients (notification_id,user_id) VALUES (?,?)',[privateSent,teacher]);
      const adminActor={userId:admin,sessionId:adminSession};const sentDetail=await inbox.detail(adminActor,privateSent);assert.equal(sentDetail.message,'sent privately');assert.deepEqual(sentDetail.recipients,[{id:teacher,displayName:'Synthetic teacher'}]);assert.equal((await inbox.detail(ownerActor,privateSent)).message,'sent privately');await assert.rejects(inbox.detail(adminActor,other));let cursor=null,foundSent=false;do{const page=await inbox.list(adminActor,cursor);foundSent ||= page.items.some(n=>n.id===privateSent);cursor=page.nextCursor}while(cursor&&!foundSent);assert.ok(foundSent);
      const granted=await access.update(ownerActor,admin,appointed.version,['notifications:send'],false,null);const sent=await inbox.send({userId:admin,sessionId:adminSession},{title:'Admin title',message:'Admin message'});assert.ok((await inbox.list({userId:teacher,sessionId:teacherSession},null)).items.some(n=>n.id===sent.id&&n.title==='Admin title'));
      const revoked=await access.update(ownerActor,admin,granted.version,['users:read'],false,null);await assert.rejects(inbox.send({userId:admin,sessionId:adminSession},{title:'Denied',message:'Revoked'}));
      await assert.rejects(inbox.remove({userId:admin,sessionId:adminSession},publicNotice.id,{confirmation:'حذف'}));
      await access.update(ownerActor,admin,revoked.version,['notifications:delete'],false,null);await inbox.remove({userId:admin,sessionId:adminSession},publicNotice.id,{confirmation:'حذف'});await assert.rejects(inbox.detail({userId:teacher,sessionId:teacherSession},publicNotice.id));
      assert.equal((await inbox.detail(ownerActor,mine)).message,'teacher only');assert.equal((await inbox.detail(ownerActor,other)).message,'other only');await inbox.remove(ownerActor,mine,{confirmation:'حذف'});const [remainingRecipients]=await pool.execute('SELECT notification_id FROM notification_recipients WHERE notification_id=?',[mine]);assert.equal(remainingRecipients.length,0);

      await pool.execute("DELETE FROM user_role_assignments WHERE user_id=? AND role_id='teacher'",[teacher]);await assert.rejects(inbox.list({userId:teacher,sessionId:teacherSession},null));
    });
    await t.test('two workers claim a password notice once and use only verified phones', async () => {
      const userId = randomUUID(), eventId = randomUUID(), now = new Date(), sent = [];
      await pool.execute("INSERT INTO users (id, display_name, account_status) VALUES (?, 'Synthetic notice user', 'active')", [userId]);
      await pool.execute("INSERT INTO user_contacts (id, user_id, type, value, normalized_value, verified_at) VALUES (?, ?, 'phone', ?, ?, ?)", [randomUUID(), userId, '+989121234567', Buffer.from(`notice-${userId}`), now]);
      await pool.execute("INSERT INTO security_notifications (id, user_id, event, available_at) VALUES (?, ?, 'password_changed', ?)", [eventId, userId, now]);
      const provider = { async sendPasswordChangedNotice(phone) { sent.push(phone); } };
      const results = await Promise.all([processSecurityNotification(pool, provider, now), processSecurityNotification(pool, provider, now)]);
      assert.equal(results.filter(x => x === 'accepted').length, 1);
      assert.equal(results.filter(x => x === 'empty').length, 1);
      assert.deepEqual(sent, ['+989121234567']);
      const [rows] = await pool.execute('SELECT status, attempts, lease_token FROM security_notifications WHERE id = ?', [eventId]);
      assert.equal(rows[0].status, 'accepted'); assert.equal(rows[0].attempts, 1); assert.equal(rows[0].lease_token, null);
    });
  } finally { await pool.end(); }
});
