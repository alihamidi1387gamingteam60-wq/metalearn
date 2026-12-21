import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readTokenLifetimes } from '../dist/config/token-lifetimes.js';

test('token lifetime configuration defaults and strict whole-second validation', () => {
  assert.deepEqual(readTokenLifetimes({}), { accessSeconds: 600, sessionSeconds: 2592000, refreshIdleSeconds: 604800 });
  const valid = { ACCESS_TOKEN_TTL_SECONDS: '20', REFRESH_SESSION_TTL_SECONDS: '300', REFRESH_IDLE_TTL_SECONDS: '60' };
  assert.deepEqual(readTokenLifetimes(valid), { accessSeconds: 20, sessionSeconds: 300, refreshIdleSeconds: 60 });
  for (const raw of ['', '0', '-1', '1.5', '1s', '1e2', ' 10', '86401', '9999999999999999999']) assert.throws(() => readTokenLifetimes({ ...valid, ACCESS_TOKEN_TTL_SECONDS: raw }), /ACCESS_TOKEN_TTL_SECONDS/);
  assert.throws(() => readTokenLifetimes({ ...valid, REFRESH_IDLE_TTL_SECONDS: '301' }), /REFRESH_SESSION_TTL_SECONDS/);
  assert.throws(() => readTokenLifetimes({ ...valid, ACCESS_TOKEN_TTL_SECONDS: '301' }), /REFRESH_SESSION_TTL_SECONDS/);
  assert.throws(() => readTokenLifetimes({ ...valid, REFRESH_SESSION_TTL_SECONDS: '31536001' }), /REFRESH_SESSION_TTL_SECONDS/);
});
