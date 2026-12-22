import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SignJWT } from 'jose';
import { createAccessTokens } from '../dist/modules/auth/support/access-token.js';

const key = Buffer.alloc(32, 9), now = new Date('2026-01-01T00:00:00Z');
const session = { userId: '11111111-1111-4111-8111-111111111111', sessionId: '22222222-2222-4222-8222-222222222222', expiresAt: new Date(now.getTime() + 3600000) };
test('access JWT validates issuer, audience, signature, type and lifetime', async () => {
  const access = createAccessTokens(key.toString('base64'));
  const { token, expiresAt } = await access.issue(session, now);
  assert.equal(expiresAt.getTime(), now.getTime() + 600000);
  assert.deepEqual(await access.verify(token, now), { userId: session.userId, sessionId: session.sessionId, expiresAt });
  assert.equal(await access.verify(token, new Date(now.getTime() + 600000)), null);
  assert.equal(await createAccessTokens(Buffer.alloc(32, 8).toString('base64')).verify(token, now), null);
  for (const [header, iss, aud] of [[{ alg: 'HS256', typ: 'JWT' }, 'metalearn-auth', 'metalearn-api'], [{ alg: 'HS256', typ: 'at+jwt' }, 'wrong', 'metalearn-api'], [{ alg: 'HS256', typ: 'at+jwt' }, 'metalearn-auth', 'other']]) {
    const forged = await new SignJWT({ sid: session.sessionId }).setProtectedHeader(header).setIssuer(iss).setAudience(aud).setSubject(session.userId).setIssuedAt(now.getTime() / 1000).setExpirationTime(now.getTime() / 1000 + 60).sign(key);
    assert.equal(await access.verify(forged, now), null);
  }
});
test('access secret must be independent high entropy material in canonical encoding', () => {
  assert.throws(() => createAccessTokens('bad'));
  assert.throws(() => createAccessTokens(Buffer.alloc(31).toString('base64')));
});
test('custom access lifetime controls issuance, verification and session cap', async () => {
  const access = createAccessTokens(key.toString('base64'), 42);
  const issued = await access.issue(session, now);
  assert.equal(issued.expiresAt.getTime(), now.getTime() + 42000);
  assert.ok(await access.verify(issued.token, new Date(now.getTime() + 41000)));
  assert.equal(await access.verify(issued.token, new Date(now.getTime() + 42000)), null);
  const shortened = await access.issue({ ...session, expiresAt: new Date(now.getTime() + 10000) }, now);
  assert.equal(shortened.expiresAt.getTime(), now.getTime() + 10000);
  assert.equal(await createAccessTokens(key.toString('base64'), 5).verify(issued.token, new Date(now.getTime() + 6000)), null);
});
