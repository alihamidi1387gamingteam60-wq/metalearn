import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { getTableConfig } from 'drizzle-orm/mysql-core';
import { articles, articleRevisions, articleMedia, articleRevisionMedia, articleRelated } from '../dist/database/schema/articles.js';

test('article schema has compact distinct working and published revision references', () => {
  const config = getTableConfig(articles);
  const names = config.foreignKeys.map(key => key.getName());
  assert.ok(names.includes('articles_working_revision_fk'));
  assert.ok(names.includes('articles_published_revision_fk'));
  const submitter = config.foreignKeys.find(key => key.getName()==='articles_submitted_by_users_id_fk');
  assert.equal(submitter.onDelete, 'no action');
  assert.ok(config.checks.some(check => check.name === 'articles_distinct_revisions_check'));
  assert.ok(config.indexes.some(index => index.config.name === 'articles_slug_key_unique' && index.config.unique));
  const rev = getTableConfig(articleRevisions);
  assert.ok(rev.checks.some(check => check.name === 'article_revisions_content_json_check'));
  assert.ok(rev.checks.some(check => check.name === 'article_revisions_tags_json_check'));
  assert.ok(rev.foreignKeys.some(key => key.getName() === 'article_revisions_cover_fk'));
  assert.equal(getTableConfig(articleRevisionMedia).foreignKeys.length, 2);
  assert.ok(getTableConfig(articleMedia).indexes.some(index => index.config.name === 'article_media_id_article_unique'));
});

test('article migration only introduces article tables; existing comments stay disabled', async () => {
  const sql = await readFile(new URL('../drizzle/0025_gifted_the_liberteens.sql', import.meta.url), 'utf8');
  const tables = [...sql.matchAll(/CREATE TABLE `([^`]+)`/g)].map(match => match[1]).sort();
  assert.deepEqual(tables, ['article_media', 'article_revision_media', 'article_revisions', 'articles']);
  assert.doesNotMatch(sql, /ALTER TABLE `comments`/);
  assert.match(sql, /JSON_VALID\(`article_revisions`\.`content_json`\)/);
  assert.match(sql, /articles_distinct_revisions_check/);
  assert.match(sql, /articles_submitted_by_users_id_fk` FOREIGN KEY \(`submitted_by`\) REFERENCES `users`\(`id`\) ON DELETE no action/);
  assert.match(sql, /articles_working_pair_check/);
});

test('related articles are ordered and constrained per article revision', async () => {
  const config = getTableConfig(articleRelated);
  assert.deepEqual(config.primaryKeys[0].columns.map(column => column.name), ['revision_id', 'position']);
  assert.ok(config.foreignKeys.some(key => key.getName() === 'article_related_revision_fk'));
  assert.ok(config.foreignKeys.some(key => key.getName() === 'article_related_related_article_id_articles_id_fk'));
  assert.ok(config.indexes.some(index => index.config.name === 'article_related_distinct_idx' && index.config.unique));
  assert.ok(config.checks.some(check => check.name === 'article_related_not_self_check'));
  assert.ok(config.checks.some(check => check.name === 'article_related_position_check'));
  const sql = await readFile(new URL('../drizzle/0026_chubby_power_pack.sql', import.meta.url), 'utf8');
  assert.match(sql, /BETWEEN 1 AND 4/);
  assert.match(sql, /FOREIGN KEY \(`revision_id`,`article_id`\) REFERENCES `article_revisions`\(`id`,`article_id`\)/);
  assert.doesNotMatch(sql, /DROP TABLE|ALTER TABLE `articles`/i);
});
