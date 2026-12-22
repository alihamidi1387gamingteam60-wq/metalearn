import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../dist/app.js';
import { createAuthorization } from '../dist/modules/authorization/middleware/authorization.js';
import { createAdministrationUsers } from '../dist/modules/administration/services/users-service.js';
const id='11111111-1111-4111-8111-111111111111';
test('user directory checks owner on every endpoint and validates parameters',async()=>{
  let roles=['user'];const calls=[];
  const authorization=createAuthorization(async token=>token==='valid'?{user:{id},sessionId:id,roles,expiresAt:new Date(Date.now()+60000)}:null,false);
  const administrationUsers={async list(q,c){calls.push([q,c]);return {items:[],nextCursor:null}},async detail(i){calls.push(i);return null}};
  const server=createApp([],{authorization,administrationUsers}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  try{const base=`http://127.0.0.1:${server.address().port}/api/v1/admin/users`;const headers={Cookie:'metalearn-access=valid'};
    assert.equal((await fetch(base)).status,401);assert.equal((await fetch(base,{headers})).status,403);roles=['admin'];assert.equal((await fetch(base,{headers})).status,403);roles=['owner'];
    assert.equal((await fetch(base+'?bad=x',{headers})).status,400);assert.equal((await fetch(base+'/bad',{headers})).status,400);
    assert.equal((await fetch(base+'?q=ali',{headers})).status,200);assert.deepEqual(calls[0],['ali',null]);assert.equal((await fetch(base+'/'+id,{headers})).status,404);
  }finally{await new Promise(r=>server.close(r))}
});
test('directory limits pages and binds search as values, not SQL',async()=>{
  let observed; const pool={async query(sql,args){observed={sql,args};return [Array.from({length:11},(_,i)=>({id:String(i),displayName:'User',status:'active',isOwner:0,isAdmin:0,isTeacher:i===0?1:0}))]}};
  const result=await createAdministrationUsers(pool).list('a%_',null);assert.equal(result.items.length,10);assert.equal(result.items[0].isTeacher,true);assert.equal(result.items[1].isTeacher,false);assert.match(observed.sql, /role_id='teacher'/);assert.equal(result.nextCursor,'9');assert.equal(observed.args[3],'a\\%\\_%');assert.ok(!observed.sql.includes('a%_'));
});
