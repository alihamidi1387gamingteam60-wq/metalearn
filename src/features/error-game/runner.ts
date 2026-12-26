/** A small, deterministic runner engine. Coordinates are logical canvas pixels. */
export const RUNNER_WIDTH = 600;
export const RUNNER_HEIGHT = 360;
export const GROUND = 290;
export const PLAYER_X = 70;
const GRAVITY = 1500;
const JUMP_VELOCITY = -600;
export type RunnerStatus = 'ready' | 'playing' | 'paused' | 'over';
export type Obstacle = { x:number; width:number; height:number; passed:boolean };
export type RunnerState = { status:RunnerStatus; height:number; velocity:number; distance:number; score:number; speed:number; nextSpawn:number; obstacles:Obstacle[] };
export function newRunner():RunnerState {
  return {status:'ready',height:0,velocity:0,distance:0,score:0,speed:250,nextSpawn:420,obstacles:[]};
}
export function jumpRunner(state:RunnerState):RunnerState {
  return state.status==='playing' && state.height===0 ? {...state,velocity:JUMP_VELOCITY} : state;
}
/** Delta is capped to avoid large tab-switch or lag jumps through obstacles. */
export function stepRunner(state:RunnerState,elapsed:number,random:()=>number=Math.random):RunnerState {
  if(state.status!=='playing'||!Number.isFinite(elapsed)||elapsed<=0)return state;
  const dt=Math.min(elapsed,1/30),speed=Math.min(420,250+state.distance/180),distance=state.distance+speed*dt;
  let velocity=state.velocity+GRAVITY*dt,height=state.height-velocity*dt;
  if(height<=0){height=0;velocity=0}
  let nextSpawn=state.nextSpawn-speed*dt;
  let obstacles=state.obstacles.map(item=>({...item,x:item.x-speed*dt})).filter(item=>item.x+item.width>0);
  if(nextSpawn<=0){
    const pick=Math.max(0,Math.min(.999999,random()));
    const width=pick<.55?25:38,height=pick<.55?38:47;
    obstacles.push({x:RUNNER_WIDTH+10,width,height,passed:false});
    // At least 1.45 seconds between obstacles, enough to land before the next jump.
    nextSpawn=speed*(1.45+Math.max(0,Math.min(.999999,random()))*.65);
  }
  let score=state.score;
  obstacles=obstacles.map(item=>{if(!item.passed&&item.x+item.width<=PLAYER_X+10){score++;return {...item,passed:true}}return item});
  const crashed=obstacles.some(item=>item.x<PLAYER_X+58&&item.x+item.width>PLAYER_X+10&&height<item.height-3);
  return {...state,status:crashed?'over':'playing',height,velocity,distance,score,speed,nextSpawn,obstacles};
}
