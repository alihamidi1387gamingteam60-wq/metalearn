/** Small deterministic shooter simulation; drawing and browser input live elsewhere. */
export const WIDTH = 480;
export const HEIGHT = 720;
export type Enemy = { x: number; y: number };
export type Shot = { x: number; y: number };
export type ShooterState = { x: number; enemies: Enemy[]; shots: Shot[]; score: number; lives: number; wave: number; cooldown: number; status: 'playing' | 'paused' | 'over' };
export type ShooterInput = { left: boolean; right: boolean; fire: boolean; targetX?: number };

function waveEnemies(wave: number): Enemy[] {
  const count = Math.min(10, 4 + wave);
  return Array.from({ length: count }, (_, i) => ({ x: 40 + (i % 5) * 100, y: -40 - Math.floor(i / 5) * 75 }));
}
export function newShooter(): ShooterState {
  return { x: WIDTH / 2, enemies: waveEnemies(1), shots: [], score: 0, lives: 3, wave: 1, cooldown: 0, status: 'playing' };
}
export function stepShooter(state: ShooterState, input: ShooterInput, elapsed: number): ShooterState {
  if (state.status !== 'playing') return state;
  const dt = Math.max(0, Math.min(elapsed, .05));
  const desiredX = input.targetX ?? (state.x + (Number(input.right) - Number(input.left)) * 270 * dt);
  const x = Math.max(18, Math.min(WIDTH - 18, desiredX));
  let cooldown = Math.max(0, state.cooldown - dt);
  const shots = state.shots.map(shot => ({ ...shot, y: shot.y - 450 * dt })).filter(shot => shot.y > -10);
  if (input.fire && cooldown === 0) { shots.push({ x, y: HEIGHT - 65 }); cooldown = .22; }
  const enemies = state.enemies.map(enemy => ({ ...enemy, y: enemy.y + Math.min(145, 45 + state.wave * 7) * dt }));
  let score = state.score, lives = state.lives;
  const remaining: Enemy[] = [];
  for (const enemy of enemies) {
    const hit = shots.findIndex(shot => Math.abs(shot.x - enemy.x) < 22 && Math.abs(shot.y - enemy.y) < 20);
    if (hit !== -1) { shots.splice(hit, 1); score += 10; }
    else if (enemy.y >= HEIGHT - 45) { lives--; }
    else remaining.push(enemy);
  }
  if (lives <= 0) return { ...state, x, enemies: remaining, shots, score, lives: 0, cooldown, status: 'over' };
  const wave = remaining.length ? state.wave : state.wave + 1;
  return { ...state, x, enemies: remaining.length ? remaining : waveEnemies(wave), shots, score, lives, wave, cooldown };
}
