import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync('src/features/error-game/snake.ts', 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const record = { exports: {} };
new Function('exports', 'module', code)(record.exports, record);
const { BOARD_SIZE, initialGame, tick, turn, nextFood } = record.exports;
const playing = () => ({ ...initialGame(), status: 'playing' });

test('snake advances only during play and does not accept reverse or multiple turns per tick', () => {
  assert.deepEqual(tick(initialGame()), initialGame());
  const state = playing();
  assert.equal(turn(state, 'left'), state);
  const turned = turn(state, 'up');
  assert.equal(turn(turned, 'left'), turned);
  const moved = tick(turned);
  assert.deepEqual(moved.snake[0], { x: 7, y: 6 });
  assert.equal(moved.direction, 'up');
  assert.equal(turn(moved, 'left').queued, 'left');
});

test('snake eats, grows, scores and places food in an empty cell', () => {
  const state = { ...playing(), food: { x: 8, y: 7 } };
  const next = tick(state, () => 0);
  assert.equal(next.score, 1); assert.equal(next.snake.length, 2);
  assert.deepEqual(next.food, { x: 0, y: 0 });
  assert.equal(next.snake.some(point => point.x === next.food.x && point.y === next.food.y), false);
});

test('wall and body collisions end the game but a vacated tail cell is allowed', () => {
  const wall = { ...playing(), snake: [{ x: BOARD_SIZE - 1, y: 3 }] };
  assert.equal(tick(wall).status, 'over');
  const loop = { ...playing(), snake: [{ x: 3, y: 3 }, { x: 3, y: 4 }, { x: 4, y: 4 }, { x: 4, y: 3 }], direction: 'right', queued: 'right', food: { x: 0, y: 0 } };
  assert.equal(tick(loop).status, 'playing');
  assert.equal(tick({ ...loop, food: { x: 4, y: 3 } }).status, 'over');
  assert.equal(tick({ ...loop, snake: [...loop.snake, { x: 5, y: 3 }] }).status, 'over');
});

test('full board ends cleanly and food selection does not loop', () => {
  const all = Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, i) => ({ x: i % BOARD_SIZE, y: Math.floor(i / BOARD_SIZE) }));
  assert.equal(nextFood(all), null);
  assert.deepEqual(nextFood(all.slice(1), () => 0.99), { x: 0, y: 0 });
  const last = { ...playing(), snake: all.slice(1), food: { x: 0, y: 0 }, direction: 'left', queued: 'left' };
  const result = tick(last, () => 0);
  assert.equal(result.status, 'won'); assert.equal(result.food, null);
});

test('rectangular fullscreen boards use both dimensions for movement, food and victory', () => {
  const state = { ...initialGame(30, 10), status: 'playing', snake: [{ x: 29, y: 5 }], food: { x: 0, y: 0 } };
  assert.equal(tick(state).status, 'over');
  const nearBottom = { ...state, snake: [{ x: 10, y: 9 }], direction: 'down', queued: 'down' };
  assert.equal(tick(nearBottom).status, 'over');
  const all = Array.from({ length: 300 }, (_, i) => ({ x: i % 30, y: Math.floor(i / 30) }));
  assert.equal(nextFood(all, () => 0, 30, 10), null);
  assert.deepEqual(nextFood(all.slice(0, -1), () => 0, 30, 10), { x: 29, y: 9 });
  assert.equal(tick({ ...state, snake: all.slice(0, -1).reverse(), food: all.at(-1), direction: 'right', queued: 'right' }).status, 'won');
});
