import {sql} from 'drizzle-orm';
import {char,check,datetime,foreignKey,index,mysqlEnum,mysqlTable,text,uniqueIndex} from 'drizzle-orm/mysql-core';
import {users} from './auth.js';
import {podcasts} from './podcasts.js';

/** Shared comment tree. Podcast targets are enabled first; article and course targets remain blocked
 * until their content tables and foreign keys are introduced.
 * Deletion is intentionally RESTRICT: future services must remove subtrees
 * transactionally before deleting users or content. */
export const comments=mysqlTable('comments',{
 id:char('id',{length:36}).primaryKey(),
 podcastId:char('podcast_id',{length:36}).references(()=>podcasts.id),
 articleId:char('article_id',{length:36}),
 courseId:char('course_id',{length:36}),
 parentId:char('parent_id',{length:36}),
 authorId:char('author_id',{length:36}).notNull().references(()=>users.id),
 body:text('body').notNull(),
 status:mysqlEnum('status',['pending','approved','rejected']).notNull().default('pending'),
 createdAt:datetime('created_at',{fsp:3}).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
 updatedAt:datetime('updated_at',{fsp:3}).notNull().default(sql`CURRENT_TIMESTAMP(3)`)
},t=>[
 uniqueIndex('comments_id_podcast_unique').on(t.id,t.podcastId),
 uniqueIndex('comments_id_article_unique').on(t.id,t.articleId),
 uniqueIndex('comments_id_course_unique').on(t.id,t.courseId),
 foreignKey({name:'comments_parent_podcast_fk',columns:[t.parentId,t.podcastId],foreignColumns:[t.id,t.podcastId]}),
 foreignKey({name:'comments_parent_article_fk',columns:[t.parentId,t.articleId],foreignColumns:[t.id,t.articleId]}),
 foreignKey({name:'comments_parent_course_fk',columns:[t.parentId,t.courseId],foreignColumns:[t.id,t.courseId]}),
 index('comments_podcast_status_created_idx').on(t.podcastId,t.status,t.createdAt,t.id),
 index('comments_article_status_created_idx').on(t.articleId,t.status,t.createdAt,t.id),
 index('comments_course_status_created_idx').on(t.courseId,t.status,t.createdAt,t.id),
 index('comments_status_created_idx').on(t.status,t.createdAt,t.id),
 index('comments_parent_podcast_created_idx').on(t.parentId,t.podcastId,t.createdAt,t.id),
 index('comments_author_idx').on(t.authorId,t.id),
 check('comments_target_check',sql`(${t.podcastId} IS NOT NULL) + (${t.articleId} IS NOT NULL) + (${t.courseId} IS NOT NULL) = 1`),
 check('comments_future_targets_disabled_check',sql`${t.articleId} IS NULL AND ${t.courseId} IS NULL`),
 check('comments_parent_not_self_check',sql`${t.parentId} IS NULL OR ${t.parentId} <> ${t.id}`),
 check('comments_body_length_check',sql`CHAR_LENGTH(TRIM(${t.body})) BETWEEN 1 AND 5000`)
]);

/** At most one root comment can be pinned per podcast. Deleting it removes the pin. */
export const podcastCommentPins=mysqlTable('podcast_comment_pins',{
 podcastId:char('podcast_id',{length:36}).primaryKey().references(()=>podcasts.id,{onDelete:'cascade'}),
 commentId:char('comment_id',{length:36}).notNull()
},t=>[
 foreignKey({name:'podcast_comment_pins_comment_fk',columns:[t.commentId,t.podcastId],foreignColumns:[comments.id,comments.podcastId]}).onDelete('cascade')
]);
