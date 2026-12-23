import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { test } from 'node:test';
import path from 'node:path';

// Extensionless TypeScript imports must resolve to one module on Windows too.
test('source module names cannot collide across casing or JS/TS extensions', async () => {
  async function checkDirectory(directory) {
    const entries = await readdir(directory, { withFileTypes: true });
    const names = new Map();
    for (const entry of entries) {
      const fullPath = path.join(directory, entry.name);
      if (entry.isDirectory()) { await checkDirectory(fullPath); continue; }
      const ext = path.extname(entry.name);
      if (!['.ts', '.tsx', '.js', '.jsx'].includes(ext.toLowerCase())) continue;
      const key = path.basename(entry.name, ext).toLowerCase();
      assert.ok(!names.has(key), `Ambiguous module names: ${path.join(directory, names.get(key) || '')} and ${fullPath}`);
      names.set(key, entry.name);
    }
  }
  await checkDirectory('src');
});
