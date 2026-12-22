import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSessionMetadataWriter } from '../dist/modules/auth/repositories/session-metadata.js';
import { authCookies } from '../dist/modules/auth/support/auth-cookies.js';

test('browser metadata is bounded, scoped and only fills missing session metadata', async () => {
  const calls=[], writer=createSessionMetadataWriter({async execute(...args){calls.push(args)}}), session={sessionId:'s',userId:'u',token:'token',expiresAt:new Date(Date.now()+60000)};
  await writer(session,undefined); assert.equal(calls.length,0);
  await writer(session,`Example\r\nAgent ${'x'.repeat(400)}`);
  assert.match(calls[0][0],/COALESCE\(user_agent, \?\)/); assert.equal(calls[0][1][0].length,255); assert.doesNotMatch(calls[0][1][0],/[\r\n]/); assert.deepEqual(calls[0][1].slice(1),['s','u']);
});
test('unavailable metadata storage never prevents the auth cookie from being set', async () => {
  const expiresAt=new Date(Date.now()+60000), cookies=[], access={async issue(){return {token:'access',expiresAt}}};
  const auth=authCookies(false,access,async()=>{throw new Error('unavailable')});
  const response={req:{get(){return 'agent'}},cookie(...args){cookies.push(args)}};
  await auth.set(response,{sessionId:'s',userId:'u',token:'refresh',expiresAt});
  assert.equal(cookies.length,2);
});
