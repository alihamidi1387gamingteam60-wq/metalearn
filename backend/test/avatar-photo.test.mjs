import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { createApp } from '../dist/app.js';
import { createAuthorization } from '../dist/modules/authorization/middleware/authorization.js';
import {
  createAvatarPhotos,
  DEFAULT_AVATAR_DIR,
  LEGACY_AVATAR_DIRS,
  InvalidPhotoError,
  MAX_PHOTO_BYTES,
  processAvatar,
} from '../dist/modules/auth/services/avatar-photo.js';

const userId = '11111111-1111-4111-8111-111111111111';
const sessionId = '22222222-2222-4222-8222-222222222222';
const image = () =>
  sharp({
    create: { width: 20, height: 30, channels: 3, background: '#5588bb' },
  })
    .png()
    .toBuffer();

test('processor rejects invalid content and emits sanitized WebP', async () => {
  const output = await processAvatar(await image());
  const info = await sharp(output).metadata();
  assert.equal(info.format, 'webp');
  assert.equal(info.width, 20);
  assert.equal(info.height, 30);
  assert.equal(info.exif, undefined);
  await assert.rejects(processAvatar(Buffer.from('<svg/>')), InvalidPhotoError);
  await assert.rejects(
    processAvatar(Buffer.alloc(MAX_PHOTO_BYTES + 1)),
    InvalidPhotoError,
  );
  const gif = await sharp({
    create: { width: 2, height: 2, channels: 3, background: '#ffffff' },
  })
    .gif()
    .toBuffer();
  await assert.rejects(processAvatar(gif), InvalidPhotoError);
  const oversizedPixels = await sharp({
    create: { width: 4500, height: 4500, channels: 3, background: '#ffffff' },
  })
    .png()
    .toBuffer();
  assert.ok(oversizedPixels.length < MAX_PHOTO_BYTES);
  await assert.rejects(processAvatar(oversizedPixels), InvalidPhotoError);
});

test('storage generates an opaque key, binds updates to the active session and rejects path traversal', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'metalearn-avatar-test-'));
  let query;
  let affectedRows = 1;
  const pool = {
    async execute(sql, args) {
      query = { sql, args };
      return [{ affectedRows }];
    },
  };
  const photos = createAvatarPhotos(pool, Buffer.alloc(32, 2), dir);
  try {
    assert.equal(await photos.save(userId, sessionId, await image()), true);
    assert.match(query.sql, /s\.status='active'/);
    assert.match(query.sql, /u\.account_status='active'/);
    assert.match(query.sql, /u\.avatar_id=NULL/);
    assert.deepEqual(query.args.slice(1), [userId, sessionId]);
    const [name] = await readdir(dir);
    assert.match(name, /^[0-9a-f-]{36}\.webp$/);
    assert.equal(
      (await sharp(await photos.read(query.args[0])).metadata()).format,
      'webp',
    );
    assert.equal(await photos.read('../../secret'), null);
    affectedRows = 0;
    assert.equal(await photos.save(userId, sessionId, await image()), false);
    assert.deepEqual(await readdir(dir), [name]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('photo API requires permission and CSRF, limits payload and serves only own photo', async () => {
  let active = true,
    allowed = true,
    roles = ['user'],
    saved = [],
    reads = [];
  const key = '33333333-3333-4333-8333-333333333333';
  const authorization = createAuthorization(
    async (token) =>
      token === 'valid' && active
        ? {
            user: { id: userId, avatarPhotoKey: key },
            sessionId,
            roles,
            expiresAt: new Date(Date.now() + 60000),
          }
        : null,
    false,
  );
  const photos = {
    allow: async () => allowed,
    save: async (...args) => {
      saved.push(args);
      await processAvatar(args[2]);
      return true;
    },
    read: async (k) => {
      reads.push(k);
      return Buffer.from('file');
    },
  };
  const app = createApp(['http://localhost:3000'], {
    authorization,
    avatarPhotos: photos,
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}/api/v1/auth`,
      origin = 'http://localhost:3000';
    const csrf = await fetch(`${base}/csrf`, { headers: { Origin: origin } });
    const headers = {
      Origin: origin,
      Cookie: `${csrf.headers.get('set-cookie').split(';')[0]}; metalearn-access=valid`,
      'X-CSRF-Token': (await csrf.json()).data.csrfToken,
    };
    const post = (data, h = headers) =>
      fetch(`${base}/profile/photo`, {
        method: 'POST',
        headers: h,
        body: data,
      });
    const form = (bytes) => {
      const f = new FormData();
      f.append('photo', new Blob([bytes], { type: 'image/png' }), 'user.png');
      return f;
    };
    assert.equal(
      (await post(form(await image()), { ...headers, 'X-CSRF-Token': 'bad' }))
        .status,
      403,
    );
    roles = ['admin'];
    assert.equal((await post(form(await image()))).status, 403);
    roles = ['user'];
    assert.equal((await post(form(Buffer.from('not an image')))).status, 400);
    assert.equal(
      (await post(form(Buffer.alloc(MAX_PHOTO_BYTES + 1)))).status,
      413,
    );
    assert.equal((await post(form(await image()))).status, 200);
    assert.deepEqual(saved.at(-1).slice(0, 2), [userId, sessionId]);
    const response = await fetch(`${base}/profile/photo?key=other`, {
      headers,
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'image/webp');
    assert.match(response.headers.get('cache-control'), /no-store/);
    assert.deepEqual(reads, [key]);
    allowed = false;
    assert.equal((await post(form(await image()))).status, 429);
    active = false;
    assert.equal((await post(form(await image()))).status, 401);
    assert.equal(
      (await fetch(`${base}/profile/photo`, { headers })).status,
      401,
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('upload intake releases slots after upload errors and asynchronous save failures', async () => {
  let calls = 0;
  const authorization = createAuthorization(async token => token === 'valid'
    ? { user: { id: userId }, sessionId, roles: ['user'], expiresAt: new Date(Date.now() + 60000) }
    : null, false);
  const photos = {
    allow: async () => true,
    save: async () => { calls++; throw new Error('private storage failure'); },
    read: async () => null
  };
  const server = createApp(['http://localhost:3000'], { authorization, avatarPhotos: photos }).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}/api/v1/auth`, origin = 'http://localhost:3000';
    const csrf = await fetch(`${base}/csrf`, { headers: { Origin: origin } });
    const headers = { Origin: origin, Cookie: `${csrf.headers.get('set-cookie').split(';')[0]}; metalearn-access=valid`, 'X-CSRF-Token': (await csrf.json()).data.csrfToken };
    const post = data => fetch(`${base}/profile/photo`, { method: 'POST', headers, body: data });
    for (let i = 0; i < 6; i++) {
      const invalid = new FormData(); invalid.append('unexpected', new Blob(['data']), 'file.png');
      assert.equal((await post(invalid)).status, 400);
    }
    for (let i = 0; i < 6; i++) {
      const form = new FormData(); form.append('photo', new Blob(['data']), 'file.png');
      const response = await post(form);
      assert.equal(response.status, 500);
      assert.deepEqual(await response.json(), { error: { code: 'INTERNAL_ERROR', message: 'Internal error.' } });
    }
    assert.equal(calls, 6);
  } finally { await new Promise(resolve => server.close(resolve)); }
});


test('avatar storage uses the same backend directory in source and build, with safe legacy reads', async () => {
  const root = resolve(process.cwd());
  assert.equal(DEFAULT_AVATAR_DIR, join(root, 'uploads', 'avatars'));
  assert.deepEqual(LEGACY_AVATAR_DIRS, [join(root, 'src', 'uploads', 'avatars'), join(root, 'dist', 'uploads', 'avatars')]);
  const dir = await mkdtemp(join(tmpdir(), 'metalearn-avatar-legacy-'));
  const canonical = join(dir, 'current'), oldSource = join(dir, 'old-source'), oldBuild = join(dir, 'old-build');
  const key = '11111111-1111-4111-8111-111111111111';
  const photos = createAvatarPhotos({ async execute() { return [{ affectedRows: 1 }]; } }, Buffer.alloc(32), canonical, [oldSource, oldBuild]);
  try {
    await mkdir(oldSource, { recursive: true }); await mkdir(oldBuild, { recursive: true });
    await writeFile(join(oldSource, `${key}.webp`), 'source');
    await writeFile(join(oldBuild, `${key}.webp`), 'build');
    assert.equal((await photos.read(key)).toString(), 'source');
    await mkdir(canonical, { recursive: true }); await writeFile(join(canonical, `${key}.webp`), 'current');
    assert.equal((await photos.read(key)).toString(), 'current');
    assert.equal(await photos.read('../secret'), null);
    assert.equal(await photos.read('22222222-2222-4222-8222-222222222222'), null);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
test('photo removal validates keys and idempotently removes current and legacy copies', async () => {
  const root=await mkdtemp(join(tmpdir(),'metalearn-photo-delete-'));const a=join(root,'current'),b=join(root,'legacy');const key='33333333-3333-4333-8333-333333333333';
  try {await mkdir(a);await mkdir(b);await writeFile(join(a,`${key}.webp`),'one');await writeFile(join(b,`${key}.webp`),'two');
    const photos=createAvatarPhotos({},Buffer.alloc(32,2),a,[b]);await assert.rejects(photos.remove('../other'),InvalidPhotoError);await photos.remove(key);assert.deepEqual(await readdir(a),[]);assert.deepEqual(await readdir(b),[]);await photos.remove(key);
  } finally {await rm(root,{recursive:true,force:true})}
});
