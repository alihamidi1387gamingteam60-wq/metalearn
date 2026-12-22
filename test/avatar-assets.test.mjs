import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';

test('the eight local avatar choices are valid PNG files with positive dimensions', async () => {
  const directory = new URL('../public/avatars/', import.meta.url);
  const names = (await readdir(directory)).sort();
  assert.deepEqual(names, Array.from({length: 8}, (_, index) => `avatar-${index + 1}.png`).sort());
  for (const name of names) {
    const image = await readFile(new URL(name, directory));
    assert.deepEqual(image.subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    assert.ok(image.readUInt32BE(16) > 0 && image.readUInt32BE(20) > 0, `${name} has valid dimensions`);
  }
});

test('visible avatars load eagerly while the shared component defaults to lazy loading', async () => {
  const read = path => readFile(new URL(path, import.meta.url), 'utf8');
  const avatar = await read('../src/components/ui/avatar/AccountAvatar.tsx');
  assert.match(avatar, /loading = 'lazy'/);
  assert.equal((avatar.match(/loading=\{loading\}/g) ?? []).length, 3); // forwarded once, used on both image variants
  const profile = await read('../src/features/dashboard/DashboardProfile.tsx');
  assert.match(profile, /avatarPhotoKey=\{profile\.avatarPhotoKey\}\s+loading="eager"/);
  assert.match(profile, /<AccountAvatar avatarId=\{id\} loading="eager"/);
  const shell = await read('../src/features/dashboard/DashboardShell.tsx');
  assert.match(shell, /<AccountAvatar[^>]*loading="eager"/);
});
