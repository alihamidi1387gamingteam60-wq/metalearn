import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkRetiredConsentTable } from '../dist/database/migration-safety.js';

test('retired consent table migration refuses to silently discard existing records', async () => {
  let queries = 0;
  const db = count => ({ async query() { queries++; return [[{ count }], []]; } });
  await checkRetiredConsentTable(db(2), []);
  assert.equal(queries, 0);
  await checkRetiredConsentTable(db(0), ['user_consents']);
  await assert.rejects(checkRetiredConsentTable(db(2), ['user_consents']), /Migration blocked/);
  await assert.rejects(checkRetiredConsentTable(db(undefined), ['user_consents']), /Migration blocked/);
  await assert.rejects(checkRetiredConsentTable({ async query() { throw new Error('database unavailable'); } }, ['user_consents']), /database unavailable/);
});
