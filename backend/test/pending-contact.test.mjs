import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPendingContactService } from '../dist/modules/auth/services/pending-contact.js';

function fixture({ owned = [], claimed = [], sessionUser = 'u', conflictOnInsert = false, deliveryFails = false } = {}) {
  let pending; const calls = [], sent = [];
  const connection = {
    async beginTransaction() { calls.push('begin'); }, async commit() { calls.push('commit'); }, async rollback() { calls.push('rollback'); }, release() {},
    async execute(sql, args) {
      calls.push([sql, args]);
      if (sql.startsWith('SELECT attempts')) return [[{ attempts: 1 }], []];
      if (sql.startsWith('SELECT s.user_id')) return [sessionUser ? [{ user_id: sessionUser }] : [], []];
      if (sql.startsWith('SELECT id, normalized_value')) return [owned, []];
      if (sql.startsWith('SELECT user_id FROM user_contacts')) return [claimed, []];
      if (sql.startsWith('SELECT p.id')) return [pending && pending.user_id === args[0] && pending.type === args[1] ? [pending] : [], []];
      if (sql.startsWith('INSERT INTO pending_contacts')) pending = { id: args[0], user_id: args[1], type: args[2], value: args[3], normalized_value: args[4], code_digest: args[5], expires_at: args[6], attempts_count: 0 };
      if (sql.startsWith('UPDATE pending_contacts SET attempts_count')) pending.attempts_count++;
      if (sql.startsWith('INSERT INTO user_contacts')) { if (conflictOnInsert) { const e = new Error('duplicate'); e.code = 'ER_DUP_ENTRY'; throw e; } owned.push({ id: args[0], normalized_value: args[4], verified_at: args[5] }); }
      if (sql.startsWith('DELETE FROM pending_contacts')) pending = undefined;
      return [{ affectedRows: 1 }, []];
    }
  };
  const pool = { async getConnection() { return connection; }, async execute(sql, args) { return connection.execute(sql, args); } };
  const email = { async sendVerificationCode(to, code) { if (deliveryFails) throw new Error('delivery failed'); sent.push([to, code]); } }, sms = { async sendVerificationCode(to, code) { if (deliveryFails) throw new Error('delivery failed'); sent.push([to, code]); } };
  return { service: createPendingContactService(pool, email, sms, Buffer.alloc(32, 1), Buffer.alloc(32, 2)), calls, sent, owned };
}

test('email candidate stays outside user contacts until verified and is bound to its user', async () => {
  const { service, calls, sent, owned } = fixture();
  assert.equal(await service.start('u', 's', 'email', 'Person@example.test', 'ip'), 'accepted');
  assert.equal(owned.length, 0); assert.equal(sent.length, 1);
  assert.equal(await service.verify('other', 'email', sent[0][1], 'ip', 's'), false);
  assert.equal(await service.verify('u', 'email', '000000' === sent[0][1] ? '000001' : '000000', 'ip', 's'), false);
  assert.equal(owned.length, 0);
  assert.equal(await service.verify('u', 'email', sent[0][1], 'ip', 's'), true);
  assert.equal(owned.length, 1); assert.ok(owned[0].verified_at instanceof Date);
  assert.equal(await service.verify('u', 'email', sent[0][1], 'ip', 's'), false);
  assert.ok(calls.some(call => Array.isArray(call) && call[0].startsWith('DELETE FROM pending_contacts')));
});

test('duplicate email receives a code but is revealed only after proof and never transferred', async () => {
  const existing = fixture({ claimed: [{ user_id: 'other' }] });
  assert.equal(await existing.service.start('u', 's', 'email', 'person@example.test', 'ip'), 'accepted');
  assert.equal(existing.sent.length, 1);
  const code = existing.sent[0][1], wrong = code === '000000' ? '000001' : '000000';
  assert.equal(await existing.service.verify('u', 'email', wrong, 'ip', 's'), false);
  assert.equal(await existing.service.verify('u', 'email', code, 'ip', 's'), 'email_taken');
  assert.equal(existing.owned.length, 0);
  assert.equal(await existing.service.verify('u', 'email', code, 'ip', 's'), false);
  const raced = fixture({ conflictOnInsert: true });
  await raced.service.start('u', 's', 'email', 'person@example.test', 'ip');
  assert.equal(await raced.service.verify('u', 'email', raced.sent[0][1], 'ip', 's'), 'email_taken');
  assert.equal(raced.owned.length, 0);
});

test('new email request replaces old proof and it is bound to the initiating session', async () => {
  const { service, sent, owned } = fixture();
  await service.start('u', 's', 'email', 'first@example.test', 'ip');
  const previous = sent[0][1];
  await service.start('u', 's', 'email', 'second@example.test', 'ip');
  const current = sent[1][1];
  assert.equal(await service.verify('u', 'email', current, 'ip', 'other-session'), false);
  if (previous !== current) assert.equal(await service.verify('u', 'email', previous, 'ip', 's'), false);
  assert.equal(await service.verify('u', 'email', current, 'ip', 's'), true);
  assert.equal(owned[0].normalized_value.toString(), 'second@example.test');
});

test('failed email delivery is not reported as successful and removes that request', async () => {
  const { service, calls } = fixture({ deliveryFails: true });
  assert.equal(await service.start('u', 's', 'email', 'person@example.test', 'ip'), 'delivery_failed');
  assert.ok(calls.some(call => Array.isArray(call) && call[0].startsWith('DELETE FROM pending_contacts')));
});

test('contact addition requires a recent matching session', async () => {
  const { service, sent } = fixture({ sessionUser: 'other' });
  assert.equal(await service.start('u', 's', 'email', 'person@example.test', 'ip'), 'reauth');
  assert.equal(sent.length, 0);
});

test('phone contact is committed only to the authenticated user after the current confirmation flow', async () => {
  const { service, sent, owned } = fixture();
  assert.equal(await service.start('u', 's', 'phone', '09121234567', 'ip'), 'accepted');
  assert.equal(owned.length, 0); assert.equal(sent.length, 1);
  assert.equal(await service.verify('other', 'phone', sent[0][1], 'ip', 's'), false);
  assert.equal(await service.verify('u', 'phone', '00000', 'ip', 's'), false);
  assert.equal(await service.verify('u', 'phone', sent[0][1], 'ip', 's'), true);
  assert.equal(owned.length, 1);
});

test('phone challenge is bound to the session and rejects wrong codes', async () => {
  const { service, sent, owned } = fixture();
  assert.equal(await service.start('u', 's', 'phone', '09121234567', 'ip'), 'accepted');
  const code = sent[0][1];
  assert.equal(await service.verify('u', 'phone', code, 'ip', 'other'), false);
  assert.equal(await service.verify('u', 'phone', '00000', 'ip', 's'), false);
  assert.equal(owned.length, 0);
  assert.equal(await service.verify('u', 'phone', code, 'ip', 's'), true);
});


test('phone verification locks after repeated wrong codes', async () => {
  const { service, sent, owned } = fixture();
  await service.start('u', 's', 'phone', '09121234567', 'ip');
  const code = sent[0][1], wrong = code === '000000' ? '000001' : '000000';
  for (let i = 0; i < 5; i++) assert.equal(await service.verify('u', 'phone', wrong, 'ip', 's'), false);
  assert.equal(await service.verify('u', 'phone', code, 'ip', 's'), false);
  assert.equal(owned.length, 0);
});

test('phone provider failure invalidates its pending proof', async () => {
  const { service, calls } = fixture({ deliveryFails: true });
  assert.equal(await service.start('u', 's', 'phone', '09121234567', 'ip'), 'delivery_failed');
  assert.ok(calls.some(call => Array.isArray(call) && call[0].startsWith('DELETE FROM pending_contacts')));
});
