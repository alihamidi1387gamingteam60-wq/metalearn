import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../dist/app.js';
import { createAuthorization } from '../dist/modules/authorization/middleware/authorization.js';

const userId = '11111111-1111-4111-8111-111111111111';
const sessionId = '22222222-2222-4222-8222-222222222222';
test('contact endpoints keep ownership private until proof and report limits and delivery failures', async () => {
  let start = 'accepted', verified = false, args;
  const authorization = createAuthorization(async token => token === 'valid'
    ? {user: {id: userId}, sessionId, roles: ['user'], expiresAt: new Date(Date.now() + 60000)} : null, false);
  const pendingContacts = {async start() {return start;}, async verify(...value) {args = value; return verified;}};
  const server = createApp(['http://localhost:3000'], {authorization, pendingContacts}).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}/api/v1/auth`, origin = 'http://localhost:3000';
    const csrf = await fetch(`${base}/csrf`, {headers:{Origin:origin}});
    const headers = {Origin: origin, Cookie: `${csrf.headers.get('set-cookie').split(';')[0]}; metalearn-access=valid`, 'X-CSRF-Token': (await csrf.json()).data.csrfToken, 'Content-Type':'application/json'};
    const post = (path, body, h = headers) => fetch(`${base}/${path}`, {method:'POST', headers:h, body:JSON.stringify(body)});
    assert.equal((await post('contact/start', {type:'email', value:'person@example.test'}, {...headers, 'X-CSRF-Token':'bad'})).status, 403);
    for (const address of ['free@example.test', 'existing@example.test']) {
      const response = await post('contact/start', {type:'email', value:address});
      assert.equal(response.status, 202); assert.deepEqual(await response.json(), {data:{message:'Request received.'}});
    }
    start = 'limited'; assert.equal((await post('contact/start', {type:'email', value:'person@example.test'})).status, 429);
    start = 'delivery_failed'; assert.equal((await post('contact/start', {type:'email', value:'person@example.test'})).status, 503);
    let response = await post('contact/verify', {type:'email', code:'123456'});
    assert.equal(response.status, 400); assert.deepEqual((await response.json()).error.code, 'INVALID_CODE');
    assert.equal(args[0], userId); assert.equal(args[4], sessionId);
    verified = 'email_taken'; response = await post('contact/verify', {type:'email', code:'123456'});
    assert.deepEqual(await response.json(), {data:{verified:false, reason:'EMAIL_IN_USE'}});
    verified = true; response = await post('contact/verify', {type:'email', code:'123456'});
    assert.deepEqual(await response.json(), {data:{verified:true}});
  } finally { await new Promise(resolve => server.close(resolve)); }
});
