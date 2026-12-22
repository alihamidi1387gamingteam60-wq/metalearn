import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const routeFiles = [
  'auth/avatar-photo', 'auth/email', 'auth/google', 'auth/password', 'auth/password-change',
  'auth/pending-contact', 'auth/profile', 'auth/recovery', 'auth/registration', 'auth/session-management',
  'authorization/access'
];

test('feature routers delegate HTTP handlers to controllers without direct database queries', async () => {
  for (const feature of routeFiles) {
    const [module, name] = feature.split('/');
    const source = await readFile(new URL(`../src/modules/${module}/routes/${name}-routes.ts`, import.meta.url), 'utf8');
    const controller = await readFile(new URL(`../src/modules/${module}/controllers/${name}-controller.ts`, import.meta.url), 'utf8');
    assert.doesNotMatch(controller, /from ['"]joi['"]|\bJoi\./, feature);
    assert.match(source, /from ['"].*-controller\.js['"]/, feature);
    assert.match(source, /controller\./, feature);
    assert.doesNotMatch(source, /\b(?:SELECT|INSERT INTO|UPDATE\s+\w+\s+SET|DELETE FROM)\b/i, feature);
  }
});
