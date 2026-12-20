import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApp } from '../dist/app.js';
import { readAppConfig, readDatabaseConfig } from '../dist/config/env.js';

test('validates explicit origins and production credentials', () => {
  assert.throws(() => readAppConfig({ NODE_ENV: 'production', CORS_ORIGINS: '*' }));
  assert.throws(() => readAppConfig({ NODE_ENV: 'production', CORS_ORIGINS: 'http://localhost:3000' }));
  assert.deepEqual(readAppConfig({ NODE_ENV: 'development', CORS_ORIGINS: 'http://localhost:3000' }).origins, ['http://localhost:3000']);
  assert.throws(() => readDatabaseConfig({ NODE_ENV: 'production', DB_HOST: 'localhost', DB_PORT: '3306', DB_NAME: 'db', DB_USER: 'root', DB_PASSWORD: '' }));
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
