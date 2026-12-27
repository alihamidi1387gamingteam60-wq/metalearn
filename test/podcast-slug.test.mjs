import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import ts from 'typescript';
const require=createRequire(import.meta.url);
function compile(path,mocks={}){const js=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText,mod={exports:{}};new Function('require','module','exports',js)(name=>name in mocks?mocks[name]:require(name),mod,mod.exports);return mod.exports}
test('canonical compact UUID slugs are reversible, stable and distinct',()=>{
 const {podcastSlug,podcastIdFromSlug,podcastHref}=compile('src/features/home-podcasts/podcast-display.ts');const seen=new Set();
 for(const id of ['ab636738-b717-48dc-8839-963f5421c741','aaaaaaaa-aaaa-5aaa-8aaa-aaaaaaaaaaaa',...Array.from({length:1000},()=>randomUUID())]){const slug=podcastSlug(id);assert.match(slug,/^[A-Za-z0-9_-]{22}$/);assert.equal(podcastIdFromSlug(slug),id);assert.equal(podcastSlug(id.toUpperCase()),slug);assert.equal(podcastHref(id),`/podcasts/${slug}`);assert.equal(seen.has(slug),false);seen.add(slug);assert.equal(podcastIdFromSlug(slug.slice(0,-1)+'B'),null)}
 for(const invalid of ['', '../x','x'.repeat(22),'a'.repeat(23),'invalid=', 'AAAAAAAAAAAAAAAAAAAAAA'])assert.equal(podcastIdFromSlug(invalid),null);assert.throws(()=>podcastSlug('invalid'));
});
test('current route validates compact slug and legacy numeric/UUID link redirects by identity',async()=>{
 const display=compile('src/features/home-podcasts/podcast-display.ts');const id='ab636738-b717-48dc-8839-963f5421c741';let redirected='';const notFound=()=>{throw Error('NOT_FOUND')};const metadata=compile('src/features/home-podcasts/podcast-metadata.ts',{'./podcast-display':display});const mocks={'@/features/home-podcasts/podcast-metadata':metadata,'next/navigation':{notFound,permanentRedirect:url=>{redirected=url;throw Error('REDIRECT')}},'@/features/home-podcasts/podcast-display':display,'@/features/home-podcasts/PublicPodcastDetail':{PublicPodcastDetail:()=>null}};
 const current=compile('src/app/podcasts/[slug]/page.tsx',mocks).default,legacy=compile('src/app/podcasts/[slug]/[id]/page.tsx',mocks).default;
 const result=await current({params:Promise.resolve({slug:display.podcastSlug(id)})});assert.equal(result.props.id,id);await assert.rejects(current({params:Promise.resolve({slug:'bad'})}),/NOT_FOUND/);await assert.rejects(legacy({params:Promise.resolve({slug:'4',id})}),/REDIRECT/);assert.equal(redirected,display.podcastHref(id));await assert.rejects(legacy({params:Promise.resolve({slug:'4',id:'bad'})}),/NOT_FOUND/);
});
