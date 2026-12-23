import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRegistrationService } from '../dist/modules/auth/services/registration-service.js';

test('registration issues scoped flow, resends and verifies current challenge', async () => {
  let flow, challenge; const sms = [], operations = [];
  const connection = {
    async beginTransaction() {}, async commit() {}, async rollback() {}, release() {},
    async execute(sql, args) {
      operations.push(sql);
      if (sql.startsWith('SELECT attempts')) return [[{ attempts: 1 }], []];
      if (sql.startsWith('INSERT INTO auth_challenges')) { challenge = { id: args[0], user_id: args[1], contact_id: args[2], purpose: 'phone_verification', code_digest: args[3], expires_at: args[4], attempts_count: 0, max_attempts: 5, consumed_at: null }; }
      if (sql.startsWith('INSERT INTO registration_flows')) flow = { user_id: args[1], contact_id: args[2], challenge_id: args[3], phone: '+989121234567' };
      if (sql.startsWith('SELECT id, user_id, contact_id')) return [[challenge], []];
      if (sql.startsWith('SELECT user_id, contact_id, challenge_id FROM registration_flows')) return [[flow], []];
      if (sql.startsWith('SELECT u.account_status FROM users')) return [[{ account_status: 'active' }], []];
      if (sql.startsWith('SELECT c.type')) return [[{ type: 'phone', account_status: 'pending' }], []];
      if (sql.startsWith('UPDATE registration_flows SET challenge_id')) flow.challenge_id = args[0];
      return [{ affectedRows: 1 }, []];
    }
  };
  const pool = { async getConnection() { return connection; }, async execute(sql) { if (sql.startsWith('SELECT f.user_id')) return [[flow], []]; throw new Error('Unexpected pool query'); } };
  const service = createRegistrationService(pool, { async sendVerificationCode(phone, code) { sms.push({ phone, code }); } }, Buffer.alloc(32, 1), Buffer.alloc(32, 2));
  const token = await service.start({ fullName: 'Test User', phone: '09121234567', password: 'Long valid passphrase 1', confirmPassword: 'Long valid passphrase 1', termsAccepted: true }, '127.0.0.1');
  assert.match(token, /^[A-Za-z0-9_-]{43}$/); assert.equal(sms.length, 1);
  const previous = flow.challenge_id;
  await service.resend(token, '127.0.0.1');
  assert.equal(sms.length, 2); assert.notEqual(flow.challenge_id, previous);
  assert.ok((await service.verify(token, sms[1].code, '127.0.0.1'))?.token);
  assert.ok(operations.some(sql => sql.startsWith('UPDATE registration_flows SET consumed_at')));
  assert.ok(operations.some(sql => sql.includes("SET account_status = 'active'")));
});

test('resending creates a fresh scoped challenge', async () => {
  let flow, challenge; const sms = [], operations = [];
  const connection = {
    async beginTransaction() {}, async commit() {}, async rollback() {}, release() {},
    async execute(sql, args) {
      operations.push(sql);
      if (sql.startsWith('SELECT attempts')) return [[{ attempts: 1 }], []];
      if (sql.startsWith('INSERT INTO auth_challenges')) { challenge = { id: args[0], user_id: args[1], contact_id: args[2], purpose: 'phone_verification', code_digest: args[3], expires_at: args[4], attempts_count: 0, max_attempts: 5, consumed_at: null }; }
      if (sql.startsWith('INSERT INTO registration_flows')) flow = { user_id: args[1], contact_id: args[2], challenge_id: args[3], phone: '+989121234567' };
      if (sql.startsWith('SELECT id, user_id, contact_id')) return [[challenge], []];
      if (sql.startsWith('SELECT user_id, contact_id, challenge_id FROM registration_flows')) return [[flow], []];
      if (sql.startsWith('SELECT u.account_status FROM users')) return [[{ account_status: 'active' }], []];
      if (sql.startsWith('SELECT c.type')) return [[{ type: 'phone', account_status: 'pending' }], []];
      if (sql.startsWith('UPDATE registration_flows SET challenge_id')) flow.challenge_id = args[0];
      return [{ affectedRows: 1 }, []];
    }
  };
  const pool = { async getConnection() { return connection; }, async execute(sql) { if (sql.startsWith('SELECT f.user_id')) return [[flow], []]; throw new Error('Unexpected pool query'); } };
  const service = createRegistrationService(pool, { async sendVerificationCode(phone, code) { sms.push({ phone, code }); } }, Buffer.alloc(32, 1), Buffer.alloc(32, 2));
  const token = await service.start({ fullName: 'Test User', phone: '09121234567', password: 'Long valid passphrase 1', confirmPassword: 'Long valid passphrase 1', termsAccepted: true }, '127.0.0.1');
  assert.match(token, /^[A-Za-z0-9_-]{43}$/); assert.equal(sms.length, 1);
  const previous = flow.challenge_id;
  await service.resend(token, '127.0.0.1');
  assert.equal(sms.length, 2); assert.notEqual(flow.challenge_id, previous);
  assert.match(sms[1].code, /^\d{6}$/);
  assert.ok((await service.verify(token, sms[1].code, '127.0.0.1'))?.token);
  assert.ok(operations.some(sql => sql.startsWith('UPDATE registration_flows SET consumed_at')));
  assert.ok(operations.some(sql => sql.includes("SET account_status = 'active'")));
});

test('duplicate registration returns the same token shape as a new request without creating a second flow', async () => {
  let duplicate = false, insertedFlows = 0; const sent = [];
  const connection = {
    async beginTransaction() {}, async commit() {}, async rollback() {}, release() {},
    async execute(sql) {
      if (sql.startsWith('SELECT attempts')) return [[{ attempts: 1 }], []];
      if (duplicate && sql.startsWith('INSERT INTO user_contacts')) { const error = new Error('private'); error.code = 'ER_DUP_ENTRY'; throw error; }
      if (sql.startsWith('INSERT INTO registration_flows')) insertedFlows++;
      return [{ affectedRows: 1 }, []];
    }
  };
  const pool = { async getConnection() { return connection; } };
  const service = createRegistrationService(pool, { async sendVerificationCode(...args) { sent.push(args); } }, Buffer.alloc(32, 1), Buffer.alloc(32, 2));
  const input = { fullName: 'Test User', phone: '09121234567', password: 'Long valid passphrase 1', confirmPassword: 'Long valid passphrase 1', termsAccepted: true };
  const fresh = await service.start(input, '127.0.0.1');
  duplicate = true;
  const repeated = await service.start(input, '127.0.0.1');
  assert.match(fresh, /^[A-Za-z0-9_-]{43}$/);
  assert.match(repeated, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(fresh, repeated);
  assert.equal(insertedFlows, 1);
  assert.equal(sent.length, 1, 'a duplicate does not send another registration message');
});
