/** The board has no DOM or persistence dependencies, so its rules can be tested independently. */
export const BOARD_SIZE = 15;
export type Direction = 'up' | 'right' | 'down' | 'left';
export type Point = { x: number; y: number };
export type GameStatus = 'ready' | 'playing' | 'paused' | 'over' | 'won';
export type SnakeState = { columns: number; rows: number; snake: Point[]; food: Point | null; direction: Direction; queued: Direction; turnQueued: boolean; score: number; status: GameStatus };

const movement: Record<Direction, Point> = { up: { x: 0, y: -1 }, right: { x: 1, y: 0 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 } };
const opposite: Record<Direction, Direction> = { up: 'down', right: 'left', down: 'up', left: 'right' };
const samePoint = (a: Point, b: Point) => a.x === b.x && a.y === b.y;

export function initialGame(columns = BOARD_SIZE, rows = BOARD_SIZE): SnakeState {
  return { columns, rows, snake: [{ x: Math.floor(columns / 2), y: Math.floor(rows / 2) }], food: { x: Math.floor(columns / 4), y: Math.floor(rows / 4) }, direction: 'right', queued: 'right', turnQueued: false, score: 0, status: 'ready' };
}

export function turn(state: SnakeState, direction: Direction): SnakeState {
  if (state.status !== 'playing' || state.turnQueued || direction === opposite[state.direction] || direction === state.direction) return state;
  return { ...state, queued: direction, turnQueued: true };
}

export function nextFood(snake: Point[], random: () => number = Math.random, columns = BOARD_SIZE, rows = BOARD_SIZE): Point | null {
  const occupied = new Set(snake.map(point => point.y * columns + point.x));
  const remaining = columns * rows - occupied.size;
  if (remaining <= 0) return null;
  let index = Math.min(remaining - 1, Math.max(0, Math.floor(random() * remaining)));
  for (let cell = 0; cell < columns * rows; cell++) {
    if (occupied.has(cell)) continue;
    if (index-- === 0) return { x: cell % columns, y: Math.floor(cell / columns) };
  }
  return null;
}

export function tick(state: SnakeState, random: () => number = Math.random): SnakeState {
  if (state.status !== 'playing') return state;
  const direction = state.queued, delta = movement[direction];
  const head = { x: state.snake[0].x + delta.x, y: state.snake[0].y + delta.y };
  const ate = state.food !== null && samePoint(head, state.food);
  // Moving into the cell just vacated by the tail is valid unless the snake grows.
  const body = ate ? state.snake : state.snake.slice(0, -1);
  if (head.x < 0 || head.y < 0 || head.x >= state.columns || head.y >= state.rows || body.some(point => samePoint(point, head))) {
    return { ...state, direction, turnQueued: false, status: 'over' };
  }
  const snake = [head, ...body];
  if (!ate) return { ...state, snake, direction, queued: direction, turnQueued: false };
  const food = nextFood(snake, random, state.columns, state.rows);
  return { ...state, snake, food, direction, queued: direction, turnQueued: false, score: state.score + 1, status: food ? 'playing' : 'won' };
}
