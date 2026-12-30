import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';

const require=createRequire(import.meta.url);
function compile(path,mocks){const js=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;const mod={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),mod,mod.exports);return mod.exports}

test('article shell uses shared UI for all sections and does not invent content or actions',()=>{
 const mocks={'../admin-api':{adminGet:async()=>({total:0})},'./ArticleDrafts':{ArticleDrafts:()=>null},'next/link':{__esModule:true,default:({children,...props})=>React.createElement('a',props,children)},'@/hooks/use-locale':{useLocale:()=>({language:'fa'})},'@/features/dashboard/dashboard-icons':{DashboardIcon:()=>null},'./article-create.css':{},'./ArticleCreateForm':{ArticleCreateForm:()=>React.createElement('div',null,'بخش ثبت مقاله هنوز متصل نشده است')},'./PublishedArticlesList':{PublishedArticlesList:()=>React.createElement('div',null,'فهرست منتشرشده')}};
 for(const name of ['AdminContentEmpty','AdminContentHeader','AdminContentTabs','AdminContentSearch','AdminQueueBadge']) mocks[`../${name}`]=compile(`src/features/administration/${name}.tsx`,mocks);
 const {ArticlesPage}=compile('src/features/administration/articles/ArticlesPage.tsx',mocks);
 for(const section of ['all','mine','upload','queue']){
  const html=renderToStaticMarkup(React.createElement(ArticlesPage,{section}));
  assert.match(html,/مدیریت مقاله‌ها/); if(section==='upload')assert.match(html,/هنوز متصل نشده است/);else assert.match(html,/فهرست منتشرشده/);assert.match(html,/admin-content-hero/); assert.match(html,/admin-content-tabs/);
  assert.equal((html.match(/class="admin-content-tab /g)||[]).length,4);
  const href=section==='all'?'/admin/articles':`/admin/articles/${section}`;
  assert.ok(html.includes(`href="${href}" aria-current="page"`));
  assert.doesNotMatch(html,/users-row|users-action|<dialog/);
  assert.doesNotMatch(html,/id="article-search"/);
 }
});

test('article shell gates sections by grants and rejects anonymous users',async()=>{
 let mode='owner'; const originalFetch=globalThis.fetch;
 const mocks={'next/headers':{cookies:async()=>({get:()=>undefined})},'next/navigation':{notFound:()=>{throw new Error('NOT_FOUND')}},'@/features/administration/AdminWorkspace':{AdminWorkspace:()=>null},'@/features/administration/AdminGate':{AdminGate:()=>null}};
 const {default:Page}=compile('src/app/admin/[[...section]]/page.tsx',mocks);
 globalThis.fetch=async url=>{
  if(String(url).endsWith('/api/v1/access/catalog'))return {status:mode==='owner'?200:mode==='anonymous'?401:403};
  return {ok:true,status:200,json:async()=>({data:{roles:['admin'],adminPermissions:['articles:update','articles:approve']}})};
 };
 try{
  const open=section=>Page({params:Promise.resolve({section}),searchParams:Promise.resolve({})});
  for(const section of [['articles'],['articles','mine'],['articles','upload'],['articles','queue']]){
   mode='owner';let page=await open(section);assert.equal(page.type,mocks['@/features/administration/AdminWorkspace'].AdminWorkspace);assert.equal(page.props.articleSection,section[1]??'all');
   mode='staff';page=await open(section);assert.equal(page.type,mocks['@/features/administration/AdminWorkspace'].AdminWorkspace);
   mode='anonymous';page=await open(section);assert.equal(page.props.status,401);
  }
  await assert.rejects(open(['articles','unknown']),/NOT_FOUND/);
 }finally{globalThis.fetch=originalFetch}
});

test('article tabs match podcast-style permissions',()=>{
 const mocks={'../admin-api':{adminGet:async()=>({total:0})},'./ArticleDrafts':{ArticleDrafts:()=>null},'next/link':{__esModule:true,default:({children,...props})=>React.createElement('a',props,children)},'@/hooks/use-locale':{useLocale:()=>({language:'fa'})},'@/features/dashboard/dashboard-icons':{DashboardIcon:()=>null},'./article-create.css':{},'./ArticleCreateForm':{ArticleCreateForm:()=>React.createElement('div',null,'بخش ثبت مقاله هنوز متصل نشده است')},'./PublishedArticlesList':{PublishedArticlesList:()=>React.createElement('div',null,'فهرست منتشرشده')}};
 for(const name of ['AdminContentEmpty','AdminContentHeader','AdminContentTabs','AdminContentSearch','AdminQueueBadge']) mocks[`../${name}`]=compile(`src/features/administration/${name}.tsx`,mocks);
 const {ArticlesPage}=compile('src/features/administration/articles/ArticlesPage.tsx',mocks);
 const render=permissions=>renderToStaticMarkup(React.createElement(ArticlesPage,{section:'mine',staffPermissions:permissions}));
 let html=render([]);assert.doesNotMatch(html,/href="\/admin\/articles/);assert.doesNotMatch(html,/href="\/admin\/articles\/queue"/);assert.doesNotMatch(html,/href="\/admin\/articles\/upload"/);
 html=render(['articles:approve']);assert.match(html,/href="\/admin\/articles\/queue"/);assert.doesNotMatch(html,/href="\/admin\/articles\/upload"/);
 html=render(['articles:update']);assert.match(html,/href="\/admin\/articles\/upload"/);assert.match(html,/href="\/admin\/articles"/);assert.doesNotMatch(html,/href="\/admin\/articles\/queue"/);
 html=render(['articles:edit-others']);assert.match(html,/href="\/admin\/articles"/);assert.doesNotMatch(html,/href="\/admin\/articles\/upload"/);
});

test('article server gate checks each section independently',async()=>{
 let permissions=[];const oldFetch=globalThis.fetch;
 const mocks={'next/headers':{cookies:async()=>({get:()=>undefined})},'next/navigation':{notFound:()=>{throw new Error('NOT_FOUND')}},'@/features/administration/AdminWorkspace':{AdminWorkspace:()=>null},'@/features/administration/AdminGate':{AdminGate:()=>null}};
 const {default:Page}=compile('src/app/admin/[[...section]]/page.tsx',mocks);
 globalThis.fetch=async url=>String(url).endsWith('/api/v1/access/catalog')?{status:403}:{ok:true,status:200,json:async()=>({data:{roles:['admin'],adminPermissions:permissions}})};
 try {
  for(const [grants,expected] of [[[],[false,false,false,false]],[['articles:approve'],[false,true,false,true]],[['articles:update'],[true,true,true,false]],[['articles:edit-others'],[true,true,false,false]],[['articles:delete'],[true,true,false,false]],[['articles:read'],[false,false,false,false]],[['comments:articles:moderate'],[false,false,false,false]]]){
   permissions=grants;
   for(const [index,section] of [['articles'],['articles','mine'],['articles','upload'],['articles','queue']].entries()){
    const result=await Page({params:Promise.resolve({section}),searchParams:Promise.resolve({})});
    assert.equal(result.type,expected[index]?mocks['@/features/administration/AdminWorkspace'].AdminWorkspace:mocks['@/features/administration/AdminGate'].AdminGate);
   }
   for(const [section,search] of [[['articles','detail','11111111-1111-4111-8111-111111111111'],{}],[['articles','edit','11111111-1111-4111-8111-111111111111'],{}],[['articles','detail','11111111-1111-4111-8111-111111111111'],{from:'my-queue'}],[['articles','detail','11111111-1111-4111-8111-111111111111'],{from:'queue'}]]) {
    const result=await Page({params:Promise.resolve({section}),searchParams:Promise.resolve(search)});
    const permitted=grants.some(x=>['articles:update','articles:approve','articles:edit-others','articles:delete'].includes(x)) && (search.from!=='queue'||grants.includes('articles:approve'));
    assert.equal(result.type,permitted?mocks['@/features/administration/AdminWorkspace'].AdminWorkspace:mocks['@/features/administration/AdminGate'].AdminGate);
   }
  }
 } finally {globalThis.fetch=oldFetch}
});
