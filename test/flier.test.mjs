import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const code=ts.transpileModule(readFileSync('src/features/error-game/flier.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const record={exports:{}};new Function('exports','module',code)(record.exports,record);
const {newFlier,flapFlier,stepFlier,FLIER_X,FLIER_HEIGHT}=record.exports,playing=()=>({...newFlier(),status:'playing'});
test('flapping rises under gravity; inactive and invalid frames stay unchanged',()=>{
 const ready=newFlier();assert.equal(flapFlier(ready),ready);assert.equal(stepFlier(ready,1),ready);const up=flapFlier(playing());assert.ok(up.velocity<0);const next=stepFlier(up,1/60);assert.ok(next.y<up.y);assert.ok(next.velocity>up.velocity);assert.equal(stepFlier(next,NaN),next);assert.ok(stepFlier(up,10).y>up.y-12);
});
test('boundaries and gate edges collide, traversing the gap scores exactly once',()=>{
 assert.equal(stepFlier({...playing(),y:FLIER_HEIGHT-14},1/60).status,'over');
 const gate={x:FLIER_X,gapY:280,passed:false};assert.equal(stepFlier({...playing(),y:100,gates:[gate]},1/60).status,'over');assert.equal(stepFlier({...playing(),y:280,gates:[gate]},1/60).status,'playing');
 const passed=stepFlier({...playing(),spawnIn:9999,gates:[{...gate,x:FLIER_X-70}]},1/60);assert.equal(passed.score,1);assert.equal(stepFlier(passed,1/60).score,1);
});
test('spawned gaps stay within safe bounds and are spaced from later gates',()=>{
 for(const random of [()=>0,()=>1]){const next=stepFlier({...playing(),spawnIn:0},1/60,random);assert.equal(next.gates.length,1);assert.ok(next.gates[0].gapY>=170&&next.gates[0].gapY<390);assert.ok(next.spawnIn>=235)}
});
