import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('dashboard sidebar uses readable navigation text at desktop and narrow widths', async () => {
  const css = await readFile(new URL('../src/features/dashboard/dashboard.css', import.meta.url), 'utf8');
  const base = css.match(/\.dashboard-nav__item\s*\{([^}]*)\}/)?.[1];
  assert.ok(base);
  assert.match(base, /font-size:\s*15px/);
  assert.match(base, /min-height:\s*48px/);
  assert.match(css, /@media \(max-width: 360px\)[\s\S]*?\.dashboard-nav__item\s*\{\s*font-size:\s*14px/);
});
