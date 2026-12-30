import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createArticleCreateService} from '../dist/modules/cms/content/articles/services/article-create-service.js';
import {createArticleDeleteService} from '../dist/modules/cms/content/articles/services/article-delete-service.js';
import {createArticleLookupService} from '../dist/modules/cms/content/articles/services/article-lookup-service.js';
import {createArticleMediaService} from '../dist/modules/cms/content/articles/services/article-media-service.js';
const actor={userId:'11111111-1111-4111-8111-111111111111',sessionId:'22222222-2222-4222-8222-222222222222'},id='33333333-3333-4333-8333-333333333333';
const grantCheck=/access_grant\.permission IN \('articles:update','articles:approve','articles:edit-others','articles:delete'\)/;
test('all private article boundaries revalidate a current content grant after revocation',async()=>{
 const statements=[];const conn={async beginTransaction(){},async rollback(){},async commit(){},release(){},async execute(sql){statements.push(sql);if(sql.startsWith('SELECT user_id FROM platform_owner'))return [[{id:'owner'}]];if(sql.includes('FROM users u JOIN auth_sessions')){assert.match(sql,grantCheck);return [[]]}throw Error('Data query after access denied')}};
 const pool={async getConnection(){return conn},async execute(sql){statements.push(sql);if(sql.includes('FROM article_media')){assert.match(sql,grantCheck);return [[]]}assert.match(sql,/g\.permission IN \('articles:update','articles:edit-others','articles:approve','articles:delete'\)/);assert.doesNotMatch(sql,/FROM articles a WHERE a\.author_id=u\.id/);return [[]]}};
 const lookup=createArticleLookupService(pool);
 for(const task of [()=>lookup.list(actor,'mine','',null),()=>lookup.ownQueue(actor,null),()=>lookup.drafts(actor,null),()=>lookup.draft(actor,id),()=>lookup.edit(actor,id),()=>lookup.detail(actor,id,'published'),()=>lookup.related(actor,'',null),()=>lookup.slugAvailable(actor,'test')])await assert.rejects(task());
 const writer=createArticleCreateService(pool,Buffer.alloc(32));assert.equal(await writer.allow(actor),'forbidden');
 await assert.rejects(writer.submit(actor,{title:'',description:'',slug:'',tags:[],related:[],confirmation:'draft',content:{type:'doc',content:[{type:'paragraph'}]}},null,[],{draft:true}),{code:'FORBIDDEN'});
 await assert.rejects(createArticleDeleteService(pool).remove(actor,id,id,null,'Title'),{code:'FORBIDDEN'});
 assert.equal(await createArticleMediaService(pool).working(actor,id),null);
 assert.ok(statements.length>=13);
});
