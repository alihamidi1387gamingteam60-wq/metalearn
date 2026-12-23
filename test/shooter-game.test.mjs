import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const source = readFileSync('src/features/error-game/shooter.ts', 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const record = { exports: {} }; new Function('exports', 'module', code)(record.exports, record);
const { newShooter, stepShooter, HEIGHT, WIDTH } = record.exports;
const none = { left: false, right: false, fire: false };
test('movement is bounded and firing observes cooldown', () => {
  let game = { ...newShooter(), x: WIDTH - 19 };
  game = stepShooter(game, { ...none, right: true, fire: true }, .05);
  assert.equal(game.x, WIDTH - 18); assert.equal(game.shots.length, 1);
  assert.equal(stepShooter(game, { ...none, fire: true }, .05).shots.length, 1);
  assert.equal(stepShooter({ ...game, x: 19 }, { ...none, left: true }, .05).x, 18);
});
test('shots destroy enemies once and winning a wave creates the next', () => {
  const state = { ...newShooter(), enemies: [{ x: 100, y: 100 }], shots: [{ x: 100, y: 115 }] };
  const next = stepShooter(state, none, .01);
  assert.equal(next.score, 10); assert.equal(next.shots.length, 0); assert.equal(next.wave, 2); assert.ok(next.enemies.length);
});
test('escaped enemies cost lives, game ends and paused state is unchanged', () => {
  const state = { ...newShooter(), lives: 1, enemies: [{ x: 10, y: HEIGHT - 45 }] };
  const next = stepShooter(state, none, .01);
  assert.equal(next.lives, 0); assert.equal(next.status, 'over');
  const paused = { ...state, status: 'paused' }; assert.equal(stepShooter(paused, none, .05), paused);
  assert.equal(stepShooter(next, none, .05), next);
});
test('large frame gaps are bounded', () => {
  const state = newShooter();
  assert.deepEqual(stepShooter(state, none, 30), stepShooter(state, none, .05));
});
test('touch target moves the ship within bounds and fires continuously while held', () => {
  const state = newShooter();
  const next = stepShooter(state, { ...none, targetX: -100, fire: true }, .05);
  assert.equal(next.x, 18); assert.equal(next.shots.length, 1); assert.equal(next.shots[0].x, 18);
  const right = stepShooter(next, { ...none, targetX: WIDTH + 200, fire: false }, .05);
  assert.equal(right.x, WIDTH - 18); assert.equal(right.shots.length, 1);
  assert.equal(stepShooter(right, none, .05).x, WIDTH - 18);
});
