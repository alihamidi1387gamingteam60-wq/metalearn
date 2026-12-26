import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const code=ts.transpileModule(readFileSync('src/features/error-game/runner.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const record={exports:{}};new Function('exports','module',code)(record.exports,record);
const {newRunner,jumpRunner,stepRunner,PLAYER_X,RUNNER_WIDTH}=record.exports;
const playing=()=>({...newRunner(),status:'playing'});
test('jump has gravity, lands, and cannot be repeated in midair',()=>{
 let state=jumpRunner(playing());assert.ok(state.velocity<0);state=stepRunner(state,1/60);assert.ok(state.height>0);assert.equal(jumpRunner(state),state);
 for(let i=0;i<100;i++)state=stepRunner(state,1/60,()=>0);assert.equal(state.height,0);assert.equal(state.velocity,0);
});
test('obstacles collide on the ground, can be jumped, and score once when passed',()=>{
 const obstacle={x:PLAYER_X+30,width:25,height:38,passed:false};
 const hit=stepRunner({...playing(),nextSpawn:9999,obstacles:[obstacle]},1/60);assert.equal(hit.status,'over');
 const safe=stepRunner({...playing(),height:70,velocity:0,nextSpawn:9999,obstacles:[obstacle]},1/60);assert.equal(safe.status,'playing');
 const passed=stepRunner({...playing(),nextSpawn:9999,obstacles:[{...obstacle,x:PLAYER_X-30}]},1/60);assert.equal(passed.score,1);assert.equal(stepRunner(passed,1/60).score,1);
});
test('spawn spacing stays fair and inactive or invalid delta never advances the game',()=>{
 const ready=newRunner();assert.equal(stepRunner(ready,10),ready);const state=playing();assert.equal(stepRunner(state,NaN),state);
 const spawned=stepRunner({...state,nextSpawn:0},1/60,()=>0);assert.equal(spawned.obstacles.length,1);assert.ok(spawned.obstacles[0].x>RUNNER_WIDTH);assert.ok(spawned.nextSpawn>=spawned.speed*1.45);
 const slow=stepRunner(state,30);assert.ok(slow.distance<10);
});
