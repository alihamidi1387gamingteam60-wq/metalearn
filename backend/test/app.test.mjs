import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApp } from '../dist/app.js';
import { readAppConfig, readDatabaseConfig, readMigrationDatabaseConfig } from '../dist/config/env.js';

test('validates explicit origins and production credentials', () => {
  assert.throws(() => readAppConfig({ NODE_ENV: 'production', CORS_ORIGINS: '*' }));
  assert.throws(() => readAppConfig({ NODE_ENV: 'production', CORS_ORIGINS: 'http://localhost:3000' }));
  assert.deepEqual(readAppConfig({ NODE_ENV: 'development', CORS_ORIGINS: 'http://localhost:3000' }).origins, ['http://localhost:3000']);
  assert.throws(() => readDatabaseConfig({ NODE_ENV: 'production', DB_HOST: 'localhost', DB_PORT: '3306', DB_NAME: 'db', DB_USER: 'root', DB_PASSWORD: '' }));
});

test('migration config permits an explicitly blank local password but fails closed in production', () => {
  const local = { NODE_ENV: 'development', DB_HOST: '127.0.0.1', DB_PORT: '3306', DB_NAME: 'test', DB_MIGRATION_USER: 'local-user', DB_MIGRATION_PASSWORD: '' };
  assert.equal(readMigrationDatabaseConfig(local).password, '');
  assert.throws(() => readMigrationDatabaseConfig({ ...local, DB_MIGRATION_PASSWORD: undefined }));
  assert.throws(() => readMigrationDatabaseConfig({ ...local, NODE_ENV: 'production' }));
  assert.throws(() => readMigrationDatabaseConfig({ ...local, NODE_ENV: 'production', DB_MIGRATION_USER: 'ROOT', DB_MIGRATION_PASSWORD: 'not-empty' }));
  assert.throws(() => readMigrationDatabaseConfig({ ...local, DB_PORT: '0' }));
});

test('health is liveness only and unknown routes return 404', async () => {
  const server = createApp(['http://localhost:3000']).listen(0, '127.0.0.1');
  try {
    await new Promise(resolve => server.once('listening', resolve));
    const url = `http://127.0.0.1:${server.address().port}`;
    const response = await fetch(`${url}/api/v1/health`, { headers: { Origin: 'http://localhost:3000' } });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('access-control-allow-origin'), 'http://localhost:3000');
    assert.ok(response.headers.get('x-request-id'));
    assert.deepEqual(await response.json(), { data: { status: 'ok' } });
    const denied = await fetch(`${url}/api/v1/health`, { headers: { Origin: 'https://untrusted.example' } });
    assert.equal(denied.headers.get('access-control-allow-origin'), null);
    assert.equal((await fetch(`${url}/api/v1/me`)).status, 404);
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});

test('CSRF tokens are origin-bound, host-only and required on unsafe auth requests', async () => {
  const server = createApp(['http://localhost:3000'], { secureCookies: true }).listen(0, '127.0.0.1');
  try {
    await new Promise(resolve => server.once('listening', resolve));
    const url = `http://127.0.0.1:${server.address().port}/api/v1/auth`;
    const origin = 'http://localhost:3000';
    const csrf = await fetch(`${url}/csrf`, { headers: { Origin: origin } });
    assert.equal(csrf.status, 200);
    assert.equal(csrf.headers.get('cache-control'), 'no-store');
    const cookie = csrf.headers.get('set-cookie');
    assert.match(cookie, /^__Host-metalearn-csrf=/);
    assert.match(cookie, /HttpOnly/); assert.match(cookie, /Secure/); assert.match(cookie, /SameSite=Lax/);
    const { data: { csrfToken } } = await csrf.json();
    const authCookie = cookie.split(';')[0];
    const post = headers => fetch(`${url}/not-implemented`, { method: 'POST', headers });
    assert.equal((await post({ Origin: origin, Cookie: authCookie })).status, 403);
    assert.equal((await post({ Origin: 'https://evil.example', Cookie: authCookie, 'X-CSRF-Token': csrfToken })).status, 403);
    assert.equal((await post({ Cookie: authCookie, 'X-CSRF-Token': csrfToken })).status, 403);
    assert.equal((await post({ Origin: origin, Cookie: authCookie, 'X-CSRF-Token': 'x'.repeat(43) })).status, 403);
    assert.equal((await post({ Origin: origin, Cookie: authCookie, 'X-CSRF-Token': csrfToken })).status, 404);
    assert.equal((await fetch(`${url}/csrf`, { headers: { Origin: 'https://evil.example' } })).status, 403);
    const reused = await fetch(`${url}/csrf`, { headers: { Origin: origin, Cookie: authCookie } });
    assert.equal((await reused.json()).data.csrfToken, csrfToken);
  } finally { await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
});
