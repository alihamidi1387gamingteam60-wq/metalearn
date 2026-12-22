/** The board has no DOM or persistence dependencies, so its rules can be tested independently. */
export const BOARD_SIZE = 15;
export type Direction = 'up' | 'right' | 'down' | 'left';
export type Point = { x: number; y: number };
export type GameStatus = 'ready' | 'playing' | 'paused' | 'over' | 'won';
export type SnakeState = { snake: Point[]; food: Point | null; direction: Direction; queued: Direction; turnQueued: boolean; score: number; status: GameStatus };

const movement: Record<Direction, Point> = { up: { x: 0, y: -1 }, right: { x: 1, y: 0 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 } };
const opposite: Record<Direction, Direction> = { up: 'down', right: 'left', down: 'up', left: 'right' };
const samePoint = (a: Point, b: Point) => a.x === b.x && a.y === b.y;

export function initialGame(): SnakeState {
  return { snake: [{ x: 7, y: 7 }], food: { x: 3, y: 3 }, direction: 'right', queued: 'right', turnQueued: false, score: 0, status: 'ready' };
}

export function turn(state: SnakeState, direction: Direction): SnakeState {
  if (state.status !== 'playing' || state.turnQueued || direction === opposite[state.direction] || direction === state.direction) return state;
  return { ...state, queued: direction, turnQueued: true };
}

export function nextFood(snake: Point[], random: () => number = Math.random): Point | null {
  const occupied = new Set(snake.map(point => point.y * BOARD_SIZE + point.x));
  const remaining = BOARD_SIZE * BOARD_SIZE - occupied.size;
  if (remaining <= 0) return null;
  let index = Math.min(remaining - 1, Math.max(0, Math.floor(random() * remaining)));
  for (let cell = 0; cell < BOARD_SIZE * BOARD_SIZE; cell++) {
    if (occupied.has(cell)) continue;
    if (index-- === 0) return { x: cell % BOARD_SIZE, y: Math.floor(cell / BOARD_SIZE) };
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
  if (head.x < 0 || head.y < 0 || head.x >= BOARD_SIZE || head.y >= BOARD_SIZE || body.some(point => samePoint(point, head))) {
    return { ...state, direction, turnQueued: false, status: 'over' };
  }
  const snake = [head, ...body];
  if (!ate) return { ...state, snake, direction, queued: direction, turnQueued: false };
  const food = nextFood(snake, random);
  return { ...state, snake, food, direction, queued: direction, turnQueued: false, score: state.score + 1, status: food ? 'playing' : 'won' };
}
