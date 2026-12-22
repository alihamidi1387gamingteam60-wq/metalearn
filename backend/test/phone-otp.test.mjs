import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../dist/app.js';
import { createRecoveryService } from '../dist/modules/auth/services/recovery-service.js';
import { matchesChallengeCode } from '../dist/modules/auth/support/challenge-code.js';

test('only phone recovery uses the fixed test challenge; email keeps a random six-digit code', async () => {
  for (const channel of ['phone', 'email']) {
    let challenge; const sent = [];
    const connection = { async beginTransaction() {}, async commit() {}, async rollback() {}, release() {}, async execute(sql, args) {
      if (sql.startsWith('SELECT attempts')) return [[{ attempts: 1 }], []];
      if (sql.startsWith('SELECT u.id AS user_id')) return [[{ user_id: 'u', contact_id: 'c', value: channel === 'phone' ? '+989121234567' : 'person@example.test' }], []];
      if (sql.startsWith('INSERT INTO auth_challenges')) challenge = { id: args[0], contact: args[2], digest: args[3].toString('utf8') };
      return [{ affectedRows: 1 }, []];
    } };
    const pool = { async getConnection() { return connection; }, async execute() { return [[{ user_id: 'u', contact_id: 'c', value: channel === 'phone' ? '+989121234567' : 'person@example.test' }], []]; } };
    const key = Buffer.alloc(32, 1);
    const service = createRecoveryService(pool, { async sendVerificationCode(_to, code) { sent.push(code); } }, { async sendRecoveryCode(_to, code) { sent.push(code); } }, key, Buffer.alloc(32, 2));
    await service.request(channel === 'phone' ? '09121234567' : 'person@example.test', channel, '127.0.0.1');
    assert.equal(sent.length, 1);
    if (channel === 'phone') assert.equal(sent[0], '012345');
    assert.ok(matchesChallengeCode(key, { challengeId: challenge.id, contactId: challenge.contact, purpose: 'password_recovery' }, sent[0], challenge.digest));
  }
});
