import { sql } from 'drizzle-orm';
import { char, check, datetime, foreignKey, index, int, longtext, mysqlEnum, mysqlTable, primaryKey, tinyint, uniqueIndex, varbinary, varchar, type AnyMySqlColumn } from 'drizzle-orm/mysql-core';
import { users } from './auth.js';

const id = (name: string) => char(name, { length: 36 });
const timestamp = (name: string) => datetime(name, { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`);

/** Identity, stable public slug, and pointers to the working and published snapshots. */
export const articles = mysqlTable('articles', {
  id: id('id').primaryKey(), authorId: id('author_id').notNull().references(() => users.id),
  slug: varchar('slug', { length: 200 }), slugKey: varbinary('slug_key', { length: 800 }),
  workingRevisionId: id('working_revision_id'),
  workingStatus: mysqlEnum('working_status', ['draft', 'pending', 'changes_requested']),
  feedback: longtext('feedback'), reviewerId: id('reviewer_id').references(() => users.id),
  // RESTRICT avoids MariaDB rejecting SET NULL on a column used by a CHECK.
  // Account-deletion services must explicitly clear non-owned submission references.
  submittedBy: id('submitted_by').references(() => users.id, { onDelete: 'no action' }),
  submittedAt: datetime('submitted_at', { fsp: 3 }),
  publishedRevisionId: id('published_revision_id'), publishedBy: id('published_by').references(() => users.id),
  publishedAt: datetime('published_at', { fsp: 3 }),
  createdAt: timestamp('created_at'), updatedAt: timestamp('updated_at')
}, t => [
  uniqueIndex('articles_slug_key_unique').on(t.slugKey),
  index('articles_author_created_idx').on(t.authorId, t.createdAt, t.id),
  index('articles_working_status_idx').on(t.workingStatus, t.submittedAt, t.id),
  index('articles_published_at_idx').on(t.publishedAt, t.id),
  index('articles_reviewer_idx').on(t.reviewerId), index('articles_submitter_idx').on(t.submittedBy), index('articles_publisher_idx').on(t.publishedBy),
  foreignKey({ name: 'articles_working_revision_fk', columns: [t.workingRevisionId, t.id], foreignColumns: [articleRevisions.id as AnyMySqlColumn, articleRevisions.articleId as AnyMySqlColumn] }),
  foreignKey({ name: 'articles_published_revision_fk', columns: [t.publishedRevisionId, t.id], foreignColumns: [articleRevisions.id as AnyMySqlColumn, articleRevisions.articleId as AnyMySqlColumn] }),
  check('articles_slug_pair_check', sql`(${t.slug} IS NULL AND ${t.slugKey} IS NULL) OR (${t.slug} IS NOT NULL AND ${t.slugKey} IS NOT NULL AND CHAR_LENGTH(TRIM(${t.slug})) > 0 AND OCTET_LENGTH(${t.slugKey}) > 0)`),
  check('articles_working_pair_check', sql`(${t.workingRevisionId} IS NULL AND ${t.workingStatus} IS NULL AND ${t.feedback} IS NULL AND ${t.reviewerId} IS NULL AND ${t.submittedBy} IS NULL AND ${t.submittedAt} IS NULL) OR (${t.workingRevisionId} IS NOT NULL AND ${t.workingStatus} IS NOT NULL)`),
  check('articles_distinct_revisions_check', sql`${t.workingRevisionId} IS NULL OR ${t.publishedRevisionId} IS NULL OR ${t.workingRevisionId} <> ${t.publishedRevisionId}`),
  check('articles_publication_check', sql`(${t.publishedRevisionId} IS NULL AND ${t.publishedAt} IS NULL AND ${t.publishedBy} IS NULL) OR (${t.publishedRevisionId} IS NOT NULL AND ${t.publishedAt} IS NOT NULL AND ${t.slug} IS NOT NULL)`)
]);

/** A private file until a future service authorizes access through a published revision. */
export const articleMedia = mysqlTable('article_media', {
  id: id('id').primaryKey(), articleId: id('article_id').notNull().references((): AnyMySqlColumn => articles.id),
  uploadedBy: id('uploaded_by').notNull().references(() => users.id),
  storageKey: id('storage_key').notNull(), mimeType: varchar('mime_type', { length: 100 }).notNull(),
  byteSize: int('byte_size', { unsigned: true }).notNull(), width: int('width', { unsigned: true }).notNull(),
  height: int('height', { unsigned: true }).notNull(), createdAt: timestamp('created_at')
}, t => [
  uniqueIndex('article_media_storage_key_unique').on(t.storageKey),
  uniqueIndex('article_media_id_article_unique').on(t.id, t.articleId),
  index('article_media_article_idx').on(t.articleId, t.id), index('article_media_uploader_idx').on(t.uploadedBy),
  check('article_media_dimensions_check', sql`${t.byteSize} > 0 AND ${t.width} > 0 AND ${t.height} > 0`)
]);

/** JSON structure and snapshot immutability must be enforced by future transactional services. */
export const articleRevisions = mysqlTable('article_revisions', {
  id: id('id').primaryKey(), articleId: id('article_id').notNull().references((): AnyMySqlColumn => articles.id),
  title: varchar('title', { length: 2000 }), description: longtext('description'),
  contentJson: longtext('content_json'), contentVersion: int('content_version', { unsigned: true }).notNull().default(1),
  tagsJson: longtext('tags_json'), coverMediaId: id('cover_media_id'), coverAlt: varchar('cover_alt', { length: 500 }),
  createdBy: id('created_by').notNull().references(() => users.id), createdAt: timestamp('created_at')
}, t => [
  uniqueIndex('article_revisions_id_article_unique').on(t.id, t.articleId),
  index('article_revisions_article_created_idx').on(t.articleId, t.createdAt, t.id), index('article_revisions_creator_idx').on(t.createdBy),
  foreignKey({ name: 'article_revisions_cover_fk', columns: [t.coverMediaId, t.articleId], foreignColumns: [articleMedia.id, articleMedia.articleId] }),
  check('article_revisions_content_json_check', sql`${t.contentJson} IS NULL OR JSON_VALID(${t.contentJson})`),
  check('article_revisions_tags_json_check', sql`${t.tagsJson} IS NULL OR JSON_VALID(${t.tagsJson})`),
  check('article_revisions_version_check', sql`${t.contentVersion} > 0`)
]);

/** Inline image references must be synchronized transactionally with the validated document. */
export const articleRevisionMedia = mysqlTable('article_revision_media', {
  revisionId: id('revision_id').notNull(), articleId: id('article_id').notNull(), mediaId: id('media_id').notNull()
}, t => [
  primaryKey({ columns: [t.revisionId, t.mediaId] }),
  foreignKey({ name: 'article_revision_media_revision_fk', columns: [t.revisionId, t.articleId], foreignColumns: [articleRevisions.id, articleRevisions.articleId] }),
  foreignKey({ name: 'article_revision_media_media_fk', columns: [t.mediaId, t.articleId], foreignColumns: [articleMedia.id, articleMedia.articleId] }),
  index('article_revision_media_media_idx').on(t.mediaId, t.articleId)
]);

/** Ordered related-article slots belong to a revision, like podcast recommendations. */
export const articleRelated = mysqlTable('article_related', {
  revisionId: id('revision_id').notNull(), articleId: id('article_id').notNull(),
  position: tinyint('position', { unsigned: true }).notNull(),
  relatedArticleId: id('related_article_id').notNull().references(() => articles.id)
}, t => [
  primaryKey({ columns: [t.revisionId, t.position] }),
  foreignKey({ name: 'article_related_revision_fk', columns: [t.revisionId, t.articleId], foreignColumns: [articleRevisions.id, articleRevisions.articleId] }),
  uniqueIndex('article_related_distinct_idx').on(t.revisionId, t.relatedArticleId),
  index('article_related_target_idx').on(t.relatedArticleId),
  check('article_related_position_check', sql`${t.position} BETWEEN 1 AND 4`),
  check('article_related_not_self_check', sql`${t.articleId} <> ${t.relatedArticleId}`)
]);

/** Durable outbox for article file deletion. No article FK: it survives the article. */
export const articleDeletionJobs = mysqlTable('article_deletion_jobs', {
  id: id('id').primaryKey(), articleId: id('article_id').notNull(),
  keysJson: longtext('keys_json').notNull(), createdAt: timestamp('created_at'),
  completedAt: datetime('completed_at', { fsp: 3 })
}, t => [index('article_deletion_pending_idx').on(t.completedAt, t.createdAt),
  check('article_deletion_keys_json_check', sql`JSON_VALID(${t.keysJson})`)]);
