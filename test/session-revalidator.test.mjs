import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const source = await readFile(new URL('../src/features/auth/session-revalidator.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { createSessionRevalidator } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
test('only a definitive invalid session clears UI; network errors preserve it', async () => {
  let result = { id: 'u' }, invalid = 0, users = [];
  const monitor = createSessionRevalidator({ check: async () => { if (result === 'error') throw Error('offline'); return result; }, generation: () => 0, onUser: user => users.push(user), onInvalid: () => invalid++ });
  await monitor.check(); result = 'error'; await monitor.check(); assert.equal(invalid, 0); assert.equal(users.length, 1);
  result = null; await monitor.check(); assert.equal(invalid, 1);
});
test('stale checks, unmounted monitors, and overlapping requests do not change new session state', async () => {
  let resolve, generation = 0, calls = 0, invalid = 0;
  const monitor = createSessionRevalidator({ check: () => { calls++; return new Promise(r => { resolve = r; }); }, generation: () => generation, onUser: () => {}, onInvalid: () => invalid++ });
  const pending = monitor.check(); await monitor.check(); assert.equal(calls, 1);
  generation++; resolve(null); await pending; assert.equal(invalid, 0);
  const pending2 = monitor.check(); monitor.stop(); resolve(null); await pending2; assert.equal(invalid, 0);
});
