import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('account popover is centered with viewport margins through 450px', async () => {
  const css = await readFile(new URL('../src/components/layout/header-actions.css', import.meta.url), 'utf8');
  const rule = css.match(/@media \(max-width: 450px\)\s*\{\s*\.account-menu__panel\s*\{([^}]*)\}/)?.[1];
  assert.ok(rule);
  assert.match(rule, /position:\s*fixed/);
  assert.match(rule, /left:\s*50%/);
  assert.match(rule, /width:\s*min\(252px,\s*calc\(100vw - 32px\)\)/);
  assert.match(rule, /transform:\s*translateX\(-50%\)/);
});
