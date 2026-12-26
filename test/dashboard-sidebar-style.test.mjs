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

test('desktop dashboard and administration share a bounded sticky sidebar, not mobile', async () => {
  const css = await readFile(new URL('../src/features/dashboard/dashboard.css', import.meta.url), 'utf8');
  const rule = css.match(/@media\s*\(min-width:\s*761px\)\s*\{\s*\.dashboard-sidebar\s*\{([^}]*)\}/)?.[1];
  assert.ok(rule);
  assert.match(rule, /position:\s*sticky/);
  assert.match(rule, /top:\s*16px/);
  assert.match(rule, /max-height:\s*calc\(100dvh\s*-\s*32px\)/);
  assert.match(rule, /overflow-y:\s*auto/);
});
