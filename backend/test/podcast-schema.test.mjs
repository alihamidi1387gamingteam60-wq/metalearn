import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getTableConfig } from 'drizzle-orm/mysql-core';
import { podcastPublications, podcastRelated, podcastRevisionTags, podcastRevisions, podcastTags, podcastWorkingCopies, podcasts } from '../dist/database/schema/podcasts.js';

test('podcast schema keeps media as keys and uses separate published and working revisions',()=>{
  const names=[podcasts,podcastRevisions,podcastWorkingCopies,podcastPublications,podcastTags,podcastRevisionTags,podcastRelated].map(t=>getTableConfig(t).name);
  assert.deepEqual(names,['podcasts','podcast_revisions','podcast_working_copies','podcast_publications','podcast_tags','podcast_revision_tags','podcast_related']);
  const columns=getTableConfig(podcastRevisions).columns.map(c=>c.name);
  assert.ok(columns.includes('audio_key'));assert.ok(columns.includes('cover_key'));assert.ok(!columns.includes('audio_data'));assert.ok(!columns.includes('file_path'));
  const sql=readFileSync(new URL('../drizzle/0016_sudden_piledriver.sql',import.meta.url),'utf8');
  for(const constraint of ['podcast_publication_revision_fk','podcast_working_revision_fk','podcast_related_revision_fk','podcast_related_position_check','podcast_related_not_self_check','podcast_related_distinct_idx','podcast_audio_metadata_check','podcast_tags_normalized_unique'])assert.ok(sql.includes(constraint),constraint);
  assert.match(sql,/enum\('draft','pending','changes_requested'\)/);assert.doesNotMatch(sql,/'rejected'/);
  assert.match(sql,/BETWEEN 1 AND 4/);assert.match(sql,/104857600/);assert.doesNotMatch(sql,/\bDROP\b/i);
});

test('pending submitter migration backfills the current author and preserves the user deletion relationship',()=>{
  const sql=readFileSync('drizzle/0019_workable_madripoor.sql','utf8');
  assert.match(sql,/ADD `submitted_by` char\(36\)/);
  assert.match(sql,/SET w\.submitted_by=p\.author_id WHERE w\.status='pending'/);
  assert.match(sql,/FOREIGN KEY \(`submitted_by`\) REFERENCES `users`\(`id`\) ON DELETE set null/i);
});
