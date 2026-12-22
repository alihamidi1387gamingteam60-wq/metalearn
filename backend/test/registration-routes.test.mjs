import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../dist/app.js';

const accessTokens = { async issue() { return { token: 'access-token', expiresAt: new Date(Date.now() + 60000) }; }, async verify() { return null; } };

test('registration endpoints use CSRF, a restricted HttpOnly cookie and strict bodies', async () => {
  const calls = [];
  const registration = {
    async start(input) { calls.push(['start', input]); return 'T'.repeat(43); },
    async verify(token, code) { calls.push(['verify', token, code]); return code === '765432' ? { token: 'reg-session', expiresAt: new Date(Date.now() + 60000) } : null; },
    async resend(token) { calls.push(['resend', token]); }
  };
  const server = createApp(['http://localhost:3000'], { accessTokens, secureCookies: true, registration }).listen(0, '127.0.0.1');
  try {
    await new Promise(resolve => server.once('listening', resolve));
    const root = `http://127.0.0.1:${server.address().port}/api/v1/auth`, origin = 'http://localhost:3000';
    const csrf = await fetch(`${root}/csrf`, { headers: { Origin: origin } });
    const csrfCookie = csrf.headers.get('set-cookie').split(';')[0];
    const csrfToken = (await csrf.json()).data.csrfToken;
    const headers = { Origin: origin, Cookie: csrfCookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken };
    const post = (path, body, h = headers) => fetch(`${root}/${path}`, { method: 'POST', headers: h, body: JSON.stringify(body) });
    const body = { fullName: 'Test User', phone: '09121234567', password: 'Long valid password 1', confirmPassword: 'Long valid password 1', termsAccepted: true };
    assert.equal((await post('register', { ...body, role: 'owner' })).status, 400);
    assert.equal((await post('register', { ...body, termsAccepted: false })).status, 400);
    for (const invalid of [{ ...body, termsAccepted: undefined }, { ...body, termsAccepted: 'true' }, { ...body, fullName: '' }, { ...body, fullName: 'Short' }, { ...body, phone: '' }, { ...body, phone: '123' }, { ...body, email: 'person@example.test' }, { ...body, password: '' }, { ...body, confirmPassword: 'different' }, { ...body, confirmPassword: undefined }]) {
      assert.equal((await post('register', invalid)).status, 400);
    }
    assert.equal(calls.length, 0);
    const response = await post('register', body);
    assert.equal(response.status, 202);
    const cookie = response.headers.get('set-cookie');
    assert.match(cookie, /^__Host-metalearn-registration=/); assert.match(cookie, /HttpOnly/); assert.match(cookie, /Secure/);
    assert.equal(JSON.stringify(await response.json()).includes('T'.repeat(43)), false);
    const headersWithFlow = { ...headers, Cookie: `${csrfCookie}; ${cookie.split(';')[0]}` };
    assert.equal((await post('phone/send-code', {}, headersWithFlow)).status, 202);
    assert.equal((await post('phone/verify-code', { code: '000000' }, headersWithFlow)).status, 400);
    const verified = await post('phone/verify-code', { code: '765432' }, headersWithFlow);
    assert.equal(verified.status, 200); const verifiedData = (await verified.json()).data; assert.equal(verifiedData.verified, true); assert.equal(verifiedData.next, 'home'); assert.equal(typeof verifiedData.accessExpiresInMs, 'number');
    assert.ok(calls.some(call => call[0] === 'verify' && call[1] === 'T'.repeat(43)));
  } finally { await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
});

test('local registration diagnostics use only fixed field and error category labels', async () => {
  const { classifyRegistrationError } = await import('../dist/modules/auth/support/registration-diagnostic.js');
  assert.equal(classifyRegistrationError({ code: 'ER_NO_SUCH_TABLE', message: 'private SQL or data' }), 'database_missing_table');
  assert.equal(classifyRegistrationError({ cause: { code: 'ECONNREFUSED' } }), 'database_connection_refused');
  assert.equal(classifyRegistrationError({ code: 'secret-private-value' }), 'unclassified');
  const reports = [];
  const origin = 'http://localhost:3000';
  const registration = { async start() { throw new Error('should not run'); } };
  const server = createApp([origin], { accessTokens, registration, registrationDiagnostic: (...args) => reports.push(args) }).listen(0, '127.0.0.1');
  try {
    await new Promise(resolve => server.once('listening', resolve));
    const root = `http://127.0.0.1:${server.address().port}/api/v1/auth`;
    const csrf = await fetch(`${root}/csrf`, { headers: { Origin: origin } });
    const cookie = csrf.headers.get('set-cookie').split(';')[0], token = (await csrf.json()).data.csrfToken;
    const response = await fetch(`${root}/register`, { method: 'POST', headers: { Origin: origin, Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': token }, body: JSON.stringify({ fullName: 'private', phone: 'private', password: 'private' }) });
    assert.equal(response.status, 400); assert.equal(reports[0][0], 'validation');
    assert.equal(JSON.stringify(reports).includes('private'), false);
  } finally { await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
});
