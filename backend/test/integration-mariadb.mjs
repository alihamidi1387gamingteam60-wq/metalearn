/**
 * Explicit opt-in only: applies draft migrations to an EMPTY, disposable test database.
 * Never point this at a real or shared database. This does not create or drop the database.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import mysql from 'mysql2/promise';
import { drizzle } from 'drizzle-orm/mysql2';
import { migrate } from 'drizzle-orm/mysql2/migrator';
import { consumeRateLimit } from '../dist/modules/security/mysql-rate-limit.js';
import { createMysqlChallengeStore } from '../dist/modules/auth/mysql-challenge-store.js';
import { consumeChallenge } from '../dist/modules/auth/challenge-lifecycle.js';
import { digestChallengeCode } from '../dist/modules/auth/challenge-code.js';

const enabled = process.env.ALLOW_DISPOSABLE_DB_MIGRATION === 'yes';
test('MariaDB draft migration and transactional concurrency', { skip: !enabled && 'Set explicit disposable database options to run; no database was touched.' }, async t => {
  const { TEST_DB_HOST: host, TEST_DB_PORT: port, TEST_DB_NAME: database, TEST_DB_USER: user, TEST_DB_PASSWORD: password } = process.env;
  if (!host || !port || !database || !user || password === undefined || !/^metalearn_test_[a-z0-9_]{1,40}$/.test(database)) {
    throw new Error('Test database configuration is missing or unsafe. Use a disposable database named metalearn_test_<suffix>.');
  }
  if (user.toLowerCase() === 'root') throw new Error('Use a dedicated test-only database account, not root.');
  const pool = mysql.createPool({ host, port: Number(port), database, user, password, timezone: 'Z', connectionLimit: 12 });
  try {
    const [version] = await pool.query('SELECT VERSION() AS version');
    assert.match(version[0].version, /mariadb/i, 'Integration target must be MariaDB.');
    const [tables] = await pool.query('SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?', [database]);
    assert.equal(tables.length, 0, 'Refusing to migrate a database containing any tables.');
    // DDL may not roll back on failure. This must be a database dedicated to this test.
    await migrate(drizzle(pool), { migrationsFolder: './drizzle' });
    await t.test('the shared fixed-window limiter is atomic under concurrent calls', async () => {
      const key = Buffer.alloc(32, 9), now = new Date();
      const outcomes = await Promise.all(Array.from({ length: 20 }, () => consumeRateLimit({ pool, key, scope: 'login-ip', identifier: 'test-peer', max: 5, windowMs: 60000, now })));
      assert.equal(outcomes.filter(Boolean).length, 5);
    });
    await t.test('two concurrent uses of the same challenge produce one success', async () => {
      const userId = randomUUID(), contactId = randomUUID(), challengeId = randomUUID(), key = Buffer.alloc(32, 4), now = new Date();
      const digest = digestChallengeCode(key, { challengeId, contactId, purpose: 'phone_verification' }, '123456');
      await pool.execute("INSERT INTO users (id, display_name, account_status) VALUES (?, 'Synthetic test user', 'pending')", [userId]);
      await pool.execute("INSERT INTO user_contacts (id, user_id, type, value, normalized_value) VALUES (?, ?, 'phone', 'synthetic-only', ?)", [contactId, userId, Buffer.from(`test-${contactId}`)]);
      await pool.execute("INSERT INTO auth_challenges (id, user_id, contact_id, purpose, code_digest, expires_at, max_attempts) VALUES (?, ?, ?, 'phone_verification', ?, ?, 5)", [challengeId, userId, contactId, Buffer.from(digest), new Date(now.getTime() + 60000)]);
      const run = () => consumeChallenge({ store: createMysqlChallengeStore(pool), key, userId, contactId, challengeId, purpose: 'phone_verification', code: '123456', now,
        onSuccess: async tx => { await tx.connection.execute("UPDATE users SET account_status = 'active' WHERE id = ?", [userId]); return true; } });
      const outcomes = await Promise.all([run(), run()]);
      assert.equal(outcomes.filter(result => result.ok).length, 1);
      const [rows] = await pool.execute('SELECT attempts_count, consumed_at FROM auth_challenges WHERE id = ?', [challengeId]);
      assert.equal(rows[0].attempts_count, 1); assert.ok(rows[0].consumed_at);
    });
  } finally { await pool.end(); }
});
