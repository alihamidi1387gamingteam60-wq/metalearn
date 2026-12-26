import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';

test('server mounts all auth routes even when legacy flags are false', async () => {
  const reserve = createServer();
  reserve.listen(0, '127.0.0.1');
  await once(reserve, 'listening');
  const port = reserve.address().port;
  await new Promise(resolve => reserve.close(resolve));
  const env = { ...process.env, SMS_PROVIDER: 'farazsms', SMS_API_KEY: 'example', SMS_SENDER_ID: 'example', SMS_PATTERN_CODE: 'example', SMS_PATTERN_VARIABLE: 'code', NODE_ENV: 'test', PORT: String(port), CORS_ORIGINS: 'http://localhost:3000', FRONTEND_URL: 'http://localhost:3000', BACKEND_URL: `http://localhost:${port}`, GOOGLE_CALLBACK_URL: `http://localhost:${port}/api/v1/auth/google/callback`, GOOGLE_CLIENT_ID: 'example', GOOGLE_CLIENT_SECRET: 'example', RESEND_API_KEY: 'example', EMAIL_FROM: 'test@example.com', DB_HOST: '127.0.0.1', DB_PORT: '1', DB_NAME: 'test', DB_USER: 'test', DB_PASSWORD: '', RATE_LIMIT_HMAC_SECRET: Buffer.alloc(32, 1).toString('base64'), OTP_HMAC_SECRET: Buffer.alloc(32, 2).toString('base64'), JWT_ACCESS_SECRET: Buffer.alloc(32, 3).toString('base64'), AUTH_PASSWORD_ENABLED: 'false', AUTH_REGISTRATION_ENABLED: 'false', AUTH_EMAIL_ENABLED: 'false', AUTH_RECOVERY_ENABLED: 'false', AUTH_GOOGLE_ENABLED: 'false' };
  const child = spawn(process.execPath, ['dist/bootstrap.js'], { cwd: process.cwd(), env, stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('server startup timed out')), 15000);
      child.stdout.on('data', data => { if (String(data).includes('listening on port')) { clearTimeout(timer); resolve(); } });
      child.once('exit', code => { clearTimeout(timer); reject(new Error(`server exited ${code}`)); });
    });
    const base = `http://127.0.0.1:${port}/api/v1/auth`;
    for (const path of ['/login', '/register', '/email/send-code', '/recovery/request']) {
      const response = await fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      assert.notEqual(response.status, 404, `${path} should be mounted`);
    }
    const response = await fetch(base + '/google/callback', { redirect: 'manual' });
    assert.equal(response.status, 303);
  } finally {
    child.kill();
    if (child.exitCode === null && child.signalCode === null) await once(child, 'exit');
  }
});
