import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkRetiredConsentTable, checkLegacyOwnerAssignments, checkLegacyAdminAssignments } from '../dist/database/migration-safety.js';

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

 test('owner migration refuses to silently alter legacy assignments', async () => {
  const db = count => ({ async query() { return [[{ count }], []]; } });
  await checkLegacyOwnerAssignments(db(0), []);
  await checkLegacyOwnerAssignments(db(0), ['user_role_assignments']);
  await assert.rejects(checkLegacyOwnerAssignments(db(1), ['user_role_assignments']), /Migration blocked/);
  await assert.rejects(checkLegacyOwnerAssignments(db(undefined), ['user_role_assignments']), /Migration blocked/);
});


test('legacy admin assignments require review before introducing managed grants', async () => {
  let calls = 0; const db = count => ({ async query() { calls++; return [[{ count }], []]; } });
  await checkLegacyAdminAssignments(db(1), []);
  await checkLegacyAdminAssignments(db(1), ['user_role_assignments', 'admin_access']);
  assert.equal(calls, 0);
  await checkLegacyAdminAssignments(db(0), ['user_role_assignments']);
  await assert.rejects(checkLegacyAdminAssignments(db(1), ['user_role_assignments']), /Migration blocked/);
  await assert.rejects(checkLegacyAdminAssignments(db(undefined), ['user_role_assignments']), /Migration blocked/);
});
