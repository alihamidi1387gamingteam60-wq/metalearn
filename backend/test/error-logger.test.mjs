import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createApp} from '../dist/app.js';
import {describeError,createErrorLogger} from '../dist/observability/error-logger.js';

const secret='TOP_SECRET_PASSWORD_EMAIL_token@example.test';
test('structured diagnostics preserve safe codes and source frames, never messages or arbitrary error properties',()=>{
 const cause=Object.assign(new Error(`SQL ${secret}`),{code:'ER_BAD_FIELD_ERROR',sql:`SELECT '${secret}'`});
 const error=new Error(`request body ${secret}`,{cause});error.extra={cookie:secret};
 const stack=describeError(error);assert.equal(stack[0].type,'Error');assert.equal(stack[1].code,'ER_BAD_FIELD_ERROR');assert.ok(!JSON.stringify(stack).includes(secret));
 assert.equal(describeError(secret)[0].type,'NonErrorThrown');
 const hostile=new Error('x');Object.defineProperty(hostile,'stack',{get(){throw Error('hostile')}});assert.equal(describeError(hostile)[0].type,'UninspectableError');
 const circular=new Error('x');circular.cause=circular;assert.equal(describeError(circular).length,1);
 const lines=[];const logger=createErrorLogger(line=>lines.push(JSON.parse(line)));logger.background('pending_contacts_cleanup',cause);assert.equal(lines[0].error[0].code,'ER_BAD_FIELD_ERROR');assert.ok(!JSON.stringify(lines).includes(secret));
});
test('HTTP logger correlates backend errors and safe 4xx without exposing request data or changing response',async()=>{
 const lines=[];const pool={async query(){const cause=Object.assign(new Error(`SQL ${secret}`),{code:'ER_BAD_FIELD_ERROR'});throw new Error(`bad ${secret}`,{cause})}};
 const app=createApp([],{podcastPublicMediaPool:pool,logSink:line=>lines.push(JSON.parse(line))});const server=app.listen(0,'127.0.0.1');await once(server,'listening');const base=`http://127.0.0.1:${server.address().port}`;
 try{
  let response=await fetch(`${base}/api/v1/podcasts/latest?token=${secret}`,{headers:{cookie:`secret=${secret}`,'x-request-id':secret}});assert.equal(response.status,500);const id=response.headers.get('x-request-id');assert.match(id,/^[0-9a-f-]{36}$/);assert.notEqual(id,secret);assert.deepEqual(await response.json(),{error:{code:'INTERNAL_ERROR',message:'Internal error.'}});
  assert.equal(lines.length,1);assert.equal(lines[0].event,'http.exception');assert.equal(lines[0].requestId,id);assert.equal(lines[0].path,'/api/v1/podcasts/latest');assert.equal(lines[0].status,500);assert.equal(lines[0].error[1].code,'ER_BAD_FIELD_ERROR');assert.ok(lines[0].error[0].frames.some(frame=>frame.file.includes('podcast-public-list-repository')));
  response=await fetch(`${base}/api/v1/auth/${secret}?access_token=${secret}`);assert.equal(response.status,404);assert.equal(lines.length,2);assert.equal(lines[1].event,'http.response_error');assert.equal(lines[1].path,'/api/v1/auth/:value');assert.equal(lines[1].status,404);
  response=await fetch(`${base}/api/v1/auth/login`,{method:'POST',headers:{'content-type':'application/json'},body:`{"password":"${secret}"`});assert.equal(response.status,400);assert.equal(lines.length,3);assert.equal(lines[2].status,400);assert.equal(lines[2].responseCode,'BAD_REQUEST');assert.ok(!JSON.stringify(lines).includes(secret));
 }finally{await new Promise(r=>server.close(r))}
});
test('a failing log sink does not alter an HTTP error response',async()=>{
 const app=createApp([],{podcastPublicMediaPool:{async query(){throw Error(secret)}},logSink(){throw Error('disk unavailable')}}),server=app.listen(0,'127.0.0.1');await once(server,'listening');try{const r=await fetch(`http://127.0.0.1:${server.address().port}/api/v1/podcasts/latest`);assert.equal(r.status,500);assert.equal((await r.json()).error.code,'INTERNAL_ERROR')}finally{await new Promise(r=>server.close(r))}
});
test('fatal exception and unhandled rejection are logged safely and terminate with failure',async()=>{
 for(const mode of ['exception','rejection']){
  const code=`import {installFatalErrorMonitor} from './dist/observability/error-logger.js';installFatalErrorMonitor();${mode==='exception'?`setImmediate(()=>{throw new Error('${secret}')})`:`Promise.reject(new Error('${secret}'))`}`;
  const child=spawn(process.execPath,['--input-type=module','-e',code],{cwd:process.cwd(),stdio:['ignore','pipe','pipe']});let stderr='';child.stderr.on('data',chunk=>stderr+=chunk);const [status]=await once(child,'exit');assert.equal(status,1);assert.ok(!stderr.includes(secret));const item=JSON.parse(stderr.trim());assert.equal(item.level,'fatal');assert.equal(item.origin,mode==='exception'?'uncaughtException':'unhandledRejection');
 }
});

test('recommended bootstrap records initialization failures without leaking configuration',async()=>{
 const child=spawn(process.execPath,['dist/bootstrap.js'],{cwd:process.cwd(),env:{PATH:process.env.PATH,NODE_ENV:'production',RATE_LIMIT_HMAC_SECRET:secret},stdio:['ignore','pipe','pipe']});let stderr='';child.stderr.on('data',chunk=>stderr+=chunk);const [code]=await once(child,'close');assert.equal(code,1);assert.ok(!stderr.includes(secret));const entries=stderr.trim().split('\n').map(line=>JSON.parse(line));assert.ok(entries.some(entry=>entry.event==='process.uncaught_exception'&&entry.level==='fatal'));
});
