import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../dist/app.js';
import { createAuthorization } from '../dist/modules/authorization/middleware/authorization.js';
import { AccessError } from '../dist/modules/authorization/services/access-management.js';
import { ADMIN_PERMISSIONS, DEFAULT_ADMIN_PERMISSIONS, normalizeAdminPermissions } from '../dist/modules/authorization/policies/catalog.js';

const owner = '11111111-1111-4111-8111-111111111111';
const target = '22222222-2222-4222-8222-222222222222';
const sessionId = '33333333-3333-4333-8333-333333333333';

test('catalog defaults are read-only, distinct and exclude contacts and financial data', () => {
  assert.equal(new Set(ADMIN_PERMISSIONS).size, ADMIN_PERMISSIONS.length);
  assert.deepEqual(normalizeAdminPermissions(['courses:read', 'users:read']), ['users:read', 'courses:read']);
  assert.equal(normalizeAdminPermissions(['users:read', 'users:read']), null);
  assert.equal(normalizeAdminPermissions(['constructor']), null);
  for (const p of DEFAULT_ADMIN_PERMISSIONS) assert.match(p, /:read$/);
  for (const p of ['users:contacts:read', 'orders:read', 'payments:read', 'wallets:read']) assert.ok(!DEFAULT_ADMIN_PERMISSIONS.includes(p));
});

test('owner endpoints require authenticated owner, CSRF and strict requests', async () => {
  let role = 'owner', active = true; const calls = [];
  const auth = createAuthorization(async token => token === 'valid' && active ? { user: { id: owner }, sessionId, roles: ['user', role], expiresAt: new Date(Date.now() + 30000) } : null, false);
  const access = {
    async effective() { return []; },
    async list(actor) { calls.push(['list', actor]); return []; },
    async detail(actor,id) { calls.push(['detail',actor,id]); if(id !== target) throw new AccessError('NOT_FOUND'); return {userId:id,permissions:['users:read'],version:sessionId,appointedAt:'2026-12-20T20:29:00.123000'}; },
    async audit(actor, limit) { calls.push(['audit', actor, limit]); return []; },
    async auditDetail(actor,id) { calls.push(['auditDetail',actor,id]); if(id!==target) throw new AccessError('NOT_FOUND'); return {id,reason:'دلیل تغییر'}; },
    async appoint(...args) { calls.push(['appoint', ...args]); return { userId: target }; },
    async update(...args) { calls.push(['update', ...args]); if (!args[3].length && !args[4]) throw new AccessError('CONFIRM_REQUIRED'); return null; }
  };
  const server = createApp(['http://localhost:3000'], { authorization: auth, accessManagement: access }).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  try {
    const root = `http://127.0.0.1:${server.address().port}/api/v1`, origin = 'http://localhost:3000';
    const csrf = await fetch(`${root}/auth/csrf`, { headers: { Origin: origin } });
    const cookie = csrf.headers.get('set-cookie').split(';')[0], token = (await csrf.json()).data.csrfToken;
    const headers = { Origin: origin, Cookie: `${cookie}; metalearn-access=valid`, 'X-CSRF-Token': token, 'Content-Type': 'application/json' };
    assert.equal((await fetch(`${root}/access/catalog`)).status, 401);
    role = 'admin'; assert.equal((await fetch(`${root}/access/audit/${target}`, { headers })).status, 403); assert.equal((await fetch(`${root}/access/catalog`, { headers })).status, 403); assert.equal((await fetch(`${root}/access/admins/${target}`, { headers })).status,403);
    role = 'teacher'; assert.equal((await fetch(`${root}/access/admins`, { headers })).status, 403);
    role = 'owner'; assert.equal((await fetch(`${root}/access/catalog`, { headers })).status, 200);
    assert.equal((await fetch(`${root}/access/admins`, { headers })).status, 200);
    assert.deepEqual(calls[0], ['list', { userId: owner, sessionId }]);
    assert.equal((await fetch(`${root}/access/admins/not-a-uuid`,{headers})).status,400);
    assert.equal((await fetch(`${root}/access/admins/${owner}`,{headers})).status,404);
    const detail = await fetch(`${root}/access/admins/${target}`,{headers}); assert.equal(detail.status,200); assert.equal(detail.headers.get('cache-control'),'no-store'); assert.deepEqual((await detail.json()).data.permissions,['users:read']);
    assert.deepEqual(calls.at(-1),['detail',{userId:owner,sessionId},target]);
    assert.equal((await fetch(`${root}/access/audit/not-a-uuid`, { headers })).status, 400);
    assert.equal((await fetch(`${root}/access/audit/${owner}`, { headers })).status, 404);
    const report=await fetch(`${root}/access/audit/${target}`, { headers }); assert.equal(report.status,200); assert.equal(report.headers.get('cache-control'),'no-store'); assert.equal((await report.json()).data.reason,'دلیل تغییر');
    const url = `${root}/access/admins/${target}/permissions`;
    const put = (body, h = headers) => fetch(url, { method: 'PUT', headers: h, body: JSON.stringify(body) });
    assert.equal((await put({ version: sessionId, permissions: [] }, { ...headers, 'X-CSRF-Token': 'wrong' })).status, 403);
    assert.equal((await put({ version: sessionId, permissions: [], admin: true })).status, 400);
    assert.equal((await put({ version: sessionId, permissions: ['not:real'] })).status, 400);
    assert.equal((await put({ version: sessionId, permissions: ['users:read', 'users:read'] })).status, 400);
    assert.equal((await put({ version: sessionId, permissions: [] })).status, 409);
    assert.equal((await put({ version: sessionId, permissions: [], confirmRemoval: true })).status, 200);
    assert.equal((await put({ version: sessionId, permissions: ['users:read'], reason:'  دلیل تغییر مجوز  ' })).status, 200);
    assert.equal(calls.at(-1)[6], 'دلیل تغییر مجوز');
    assert.equal((await put({ version: sessionId, permissions: ['users:read'], reason:'   ' })).status, 200);
    assert.equal(calls.at(-1)[6], null);
    assert.equal((await put({ version: sessionId, permissions: ['users:read'], reason: 23 })).status, 400);
    assert.equal((await put({ version: sessionId, permissions: ['users:read'], reason:'الف'.repeat(501) })).status, 400);
    assert.equal((await fetch(`${root}/access/admins`, { method: 'POST', headers, body: JSON.stringify({ userId: target, role: 'owner' }) })).status, 400);
    assert.equal((await fetch(`${root}/access/admins`, { method: 'POST', headers, body: JSON.stringify({ userId: target }) })).status, 201);
    assert.equal((await fetch(`${root}/access/admins`, { method: 'POST', headers, body: JSON.stringify({ userId: target, reason:'  انتصاب مدیر  ' }) })).status, 201);
    assert.equal(calls.at(-1)[3], 'انتصاب مدیر');
    active = false; assert.equal((await fetch(`${root}/access/admins`, { headers })).status, 401);
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test('admin permission middleware reloads authorization and never treats teacher or owner as admin', async () => {
  const { default: express } = await import('express');
  let roles = ['user', 'admin'], grant = true, valid = true;
  const authorization = createAuthorization(async token => valid && token === 'valid' ? { user: { id: target }, sessionId, roles, expiresAt: new Date(Date.now()+60000) } : null, false, async (id, permission) => id === target && permission === 'courses:read' && grant);
  assert.throws(() => authorization.requireAdmin('not:real'), /Unknown/);
  const app = express(); app.use((req, _res, next) => { req.cookies = { 'metalearn-access': 'valid' }; next(); });
  app.get('/protected', authorization.requireAdmin('courses:read'), (_req, res) => res.sendStatus(204));
  const server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/protected`;
    assert.equal((await fetch(url)).status, 204);
    grant = false; assert.equal((await fetch(url)).status, 403);
    grant = true; roles = ['user', 'teacher']; assert.equal((await fetch(url)).status, 403);
    roles = ['user', 'owner']; assert.equal((await fetch(url)).status, 403);
    roles = ['user', 'admin']; valid = false; assert.equal((await fetch(url)).status, 401);
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test('database admin permission checker denies unknown keys and missing grants', async () => {
  const { createAdminPermissionCheck } = await import('../dist/modules/authorization/middleware/authorization.js');
  let rows = [], queries = 0;
  const check = createAdminPermissionCheck({ async execute(_sql, args) { queries++; assert.deepEqual(args, [target, 'users:read']); return [rows]; } });
  assert.equal(await check(target, 'not:real'), false); assert.equal(queries, 0);
  assert.equal(await check(target, 'users:read'), false);
  rows = [{ 1: 1 }]; assert.equal(await check(target, 'users:read'), true);
});
