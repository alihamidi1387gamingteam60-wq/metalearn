import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {getTableConfig} from 'drizzle-orm/mysql-core';
import {comments} from '../dist/database/schema/comments.js';

test('one comment table has bounded text, moderation status and domain-matched reply constraints',()=>{
 const cfg=getTableConfig(comments);assert.equal(cfg.name,'comments');
 for(const name of ['id','podcast_id','article_id','course_id','parent_id','author_id','body','status','created_at','updated_at'])assert.ok(cfg.columns.some(c=>c.name===name),name);
 const sql=readFileSync('drizzle/0021_overrated_captain_stacy.sql','utf8');
 for(const name of ['comments_target_check','comments_future_targets_disabled_check','comments_parent_not_self_check','comments_body_length_check','comments_parent_podcast_fk','comments_parent_article_fk','comments_parent_course_fk','comments_author_idx'])assert.ok(sql.includes(name),name);
 assert.match(sql,/enum\('pending','approved','rejected'\) NOT NULL DEFAULT 'pending'/);
 assert.match(sql,/FOREIGN KEY \(`parent_id`,`podcast_id`\) REFERENCES `comments`\(`id`,`podcast_id`\) ON DELETE no action/);
 assert.match(sql,/FOREIGN KEY \(`author_id`\) REFERENCES `users`\(`id`\) ON DELETE no action/);
 assert.match(sql,/FOREIGN KEY \(`podcast_id`\) REFERENCES `podcasts`\(`id`\) ON DELETE no action/);
 assert.match(sql,/`article_id` IS NULL AND `comments`\.`course_id` IS NULL/);
 assert.doesNotMatch(sql,/\bDROP\b/i);
});

test('migration removes review identity, timestamp and rejection reason',()=>{
 const cfg=getTableConfig(comments);for(const name of ['reviewed_by','reviewed_at','rejection_reason'])assert.ok(!cfg.columns.some(c=>c.name===name));
 const sql=readFileSync('drizzle/0022_puzzling_shockwave.sql','utf8');for(const name of ['reviewed_by','reviewed_at','rejection_reason'])assert.match(sql,new RegExp(`DROP COLUMN \`${name}\``));assert.match(sql,/DROP FOREIGN KEY `comments_reviewed_by_users_id_fk`/);
});
