import { sql } from 'drizzle-orm';
import { char, check, datetime, foreignKey, index, int, mysqlEnum, mysqlTable, primaryKey, text, tinyint, uniqueIndex, varbinary, varchar } from 'drizzle-orm/mysql-core';
import { users } from './auth.js';

const id = (name:string) => char(name, {length:36});
const created = () => datetime('created_at', {fsp:3}).notNull().default(sql`CURRENT_TIMESTAMP(3)`);

/** Stable identity and author; a podcast is not publicly visible merely because it exists. */
export const podcasts = mysqlTable('podcasts', {
  id:id('id').primaryKey(), authorId:id('author_id').notNull().references(()=>users.id),
  createdAt:created(), updatedAt:datetime('updated_at',{fsp:3}).notNull().default(sql`CURRENT_TIMESTAMP(3)`)
}, t=>[index('podcasts_author_created_idx').on(t.authorId,t.createdAt,t.id)]);

/** Immutable once submitted/published; enforcement belongs to the future transactional service. */
export const podcastRevisions = mysqlTable('podcast_revisions', {
  id:id('id').primaryKey(), podcastId:id('podcast_id').notNull().references(()=>podcasts.id),
  title:varchar('title',{length:200}).notNull(), description:text('description'),
  coverKey:id('cover_key'), audioKey:id('audio_key'),
  audioFormat:mysqlEnum('audio_format',['mp3','m4a']), audioBytes:int('audio_bytes',{unsigned:true}),
  audioDurationMs:int('audio_duration_ms',{unsigned:true}),
  createdAt:created()
}, t=>[
  uniqueIndex('podcast_revisions_id_podcast_unique').on(t.id,t.podcastId),
  index('podcast_revisions_podcast_created_idx').on(t.podcastId,t.createdAt,t.id),
  check('podcast_audio_metadata_check',sql`(${t.audioKey} IS NULL AND ${t.audioFormat} IS NULL AND ${t.audioBytes} IS NULL) OR (${t.audioKey} IS NOT NULL AND ${t.audioFormat} IS NOT NULL AND ${t.audioBytes} IS NOT NULL AND ${t.audioBytes} BETWEEN 1 AND 104857600)`)
]);

/** One working copy per podcast, separate from its published revision. */
export const podcastWorkingCopies = mysqlTable('podcast_working_copies', {
  podcastId:id('podcast_id').primaryKey().references(()=>podcasts.id), revisionId:id('revision_id').notNull(),
  status:mysqlEnum('status',['draft','pending','changes_requested']).notNull().default('draft'),
  feedback:text('feedback'), reviewerId:id('reviewer_id').references(()=>users.id),
  submittedBy:id('submitted_by').references(()=>users.id,{onDelete:'set null'}), submittedAt:datetime('submitted_at',{fsp:3}),
  updatedAt:datetime('updated_at',{fsp:3}).notNull().default(sql`CURRENT_TIMESTAMP(3)`)
}, t=>[
  foreignKey({name:'podcast_working_revision_fk',columns:[t.revisionId,t.podcastId],foreignColumns:[podcastRevisions.id,podcastRevisions.podcastId]}),
  index('podcast_working_status_submitted_idx').on(t.status,t.submittedAt,t.podcastId),
  index('podcast_working_reviewer_idx').on(t.reviewerId),
  index('podcast_working_submitter_idx').on(t.submittedBy)
]);

/** Existence of this row denotes publication, but serving still requires application policy. */
export const podcastPublications = mysqlTable('podcast_publications', {
  podcastId:id('podcast_id').primaryKey().references(()=>podcasts.id), revisionId:id('revision_id').notNull(),
  publishedBy:id('published_by').references(()=>users.id),
  publishedAt:datetime('published_at',{fsp:3}).notNull().default(sql`CURRENT_TIMESTAMP(3)`)
}, t=>[
  foreignKey({name:'podcast_publication_revision_fk',columns:[t.revisionId,t.podcastId],foreignColumns:[podcastRevisions.id,podcastRevisions.podcastId]}),
  index('podcast_publications_date_idx').on(t.publishedAt,t.podcastId),
  index('podcast_publications_publisher_idx').on(t.publishedBy)
]);

/** Normalization is a service contract; a binary key avoids collation-dependent surprises. */
export const podcastTags = mysqlTable('podcast_tags', {
  id:id('id').primaryKey(), name:varchar('name',{length:80}).notNull(),
  normalizedKey:varbinary('normalized_key',{length:320}).notNull()
}, t=>[uniqueIndex('podcast_tags_normalized_unique').on(t.normalizedKey)]);
export const podcastRevisionTags = mysqlTable('podcast_revision_tags', {
  revisionId:id('revision_id').notNull().references(()=>podcastRevisions.id), tagId:id('tag_id').notNull().references(()=>podcastTags.id)
}, t=>[primaryKey({columns:[t.revisionId,t.tagId]}),index('podcast_revision_tags_tag_idx').on(t.tagId,t.revisionId)]);

/** Four numbered slots enforce the maximum independently for each revision. */
export const podcastRelated = mysqlTable('podcast_related', {
  revisionId:id('revision_id').notNull(), podcastId:id('podcast_id').notNull(),
  position:tinyint('position',{unsigned:true}).notNull(), relatedPodcastId:id('related_podcast_id').notNull().references(()=>podcasts.id)
}, t=>[
  primaryKey({columns:[t.revisionId,t.position]}),
  foreignKey({name:'podcast_related_revision_fk',columns:[t.revisionId,t.podcastId],foreignColumns:[podcastRevisions.id,podcastRevisions.podcastId]}),
  uniqueIndex('podcast_related_distinct_idx').on(t.revisionId,t.relatedPodcastId),
  index('podcast_related_target_idx').on(t.relatedPodcastId),
  check('podcast_related_position_check',sql`${t.position} BETWEEN 1 AND 4`),
  check('podcast_related_not_self_check',sql`${t.podcastId} <> ${t.relatedPodcastId}`)
]);
