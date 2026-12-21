import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import postcss from 'postcss';

test('global pointer covers enabled controls without changing drag cursor rules', async () => {
  const css = postcss.parse(await readFile(new URL('../src/app/globals.css', import.meta.url), 'utf8'));
  const rules = [];
  css.walkRules(rule => { if (rule.nodes?.some(node => node.type === 'decl' && node.prop === 'cursor' && node.value === 'pointer')) rules.push(rule.selector); });
  const selector = rules.find(value => value.startsWith(':where(button:not(:disabled)'));
  assert.ok(selector);
  assert.match(selector, /a\[href\]:not\(\[aria-disabled="true"\]\)/);
  assert.match(selector, /input:is\(/);
  assert.match(selector, /\[role="button"\]:not\(\[aria-disabled="true"\]\)/);
  const carousel = await readFile(new URL('../src/components/ui/carousel/carousel.css', import.meta.url), 'utf8');
  assert.match(carousel, /cursor:\s*grab;/);
  assert.match(carousel, /cursor:\s*grabbing;/);
});
