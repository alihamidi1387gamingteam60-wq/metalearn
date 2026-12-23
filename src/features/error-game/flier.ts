/** Local, frame-rate-independent physics for the error-screen flying game. */
export const FLIER_WIDTH=360;
export const FLIER_HEIGHT=560;
export const FLIER_X=90;
export const FLIER_RADIUS=14;
export const GAP_HEIGHT=190;
const PIPE_WIDTH=52;
const GRAVITY=1050;
const FLAP=-330;
const SPEED=130;
export type FlierStatus='ready'|'playing'|'paused'|'over';
export type Gate={x:number;gapY:number;passed:boolean};
export type FlierState={status:FlierStatus;y:number;velocity:number;score:number;distance:number;spawnIn:number;gates:Gate[]};
export function newFlier():FlierState{return {status:'ready',y:FLIER_HEIGHT/2,velocity:0,score:0,distance:0,spawnIn:220,gates:[]}}
export function flapFlier(state:FlierState):FlierState{return state.status==='playing'?{...state,velocity:FLAP}:state}
export function stepFlier(state:FlierState,elapsed:number,random:()=>number=Math.random):FlierState {
 if(state.status!=='playing'||!Number.isFinite(elapsed)||elapsed<=0)return state;
 const dt=Math.min(elapsed,1/30),velocity=Math.min(480,state.velocity+GRAVITY*dt),y=state.y+velocity*dt;
 let spawnIn=state.spawnIn-SPEED*dt;
 let gates=state.gates.map(gate=>({...gate,x:gate.x-SPEED*dt})).filter(gate=>gate.x+PIPE_WIDTH>0);
 if(spawnIn<=0){const pick=Math.max(0,Math.min(.999999,random()));gates.push({x:FLIER_WIDTH+PIPE_WIDTH,gapY:170+pick*220,passed:false});spawnIn=235}
 let score=state.score;
 gates=gates.map(gate=>{if(!gate.passed&&gate.x+PIPE_WIDTH<FLIER_X-FLIER_RADIUS){score++;return {...gate,passed:true}}return gate});
 const hit=y-FLIER_RADIUS<=0||y+FLIER_RADIUS>=FLIER_HEIGHT||gates.some(gate=>gate.x<FLIER_X+FLIER_RADIUS&&gate.x+PIPE_WIDTH>FLIER_X-FLIER_RADIUS&&(y-FLIER_RADIUS<gate.gapY-GAP_HEIGHT/2||y+FLIER_RADIUS>gate.gapY+GAP_HEIGHT/2));
 return {...state,status:hit?'over':'playing',y,velocity,score,distance:state.distance+SPEED*dt,spawnIn,gates};
}
