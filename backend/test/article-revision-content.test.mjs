import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseArticleRevisionContent,serializeArticleEditContent} from '../dist/modules/cms/content/articles/services/article-revision-content.js';

test('legacy article documents remain readable and proposed slugs round-trip independently',()=>{
 const content={type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'سلام'}]}]};
 assert.deepEqual(parseArticleRevisionContent(JSON.stringify(content)),{content,proposedSlug:null});
 assert.deepEqual(parseArticleRevisionContent(serializeArticleEditContent(content,'new-slug')),{content,proposedSlug:'new-slug'});
 assert.deepEqual(parseArticleRevisionContent(serializeArticleEditContent(content,'')),{content,proposedSlug:''});
});
test('revision envelopes reject malformed, unsupported, oversized and unsafe metadata',()=>{
 const doc={type:'doc'};
 for(const raw of ['null','[]','{}','invalid',JSON.stringify({format:'article-edit',version:2,slug:'valid',content:doc}),JSON.stringify({format:'article-edit',version:1,slug:'INVALID',content:doc}),JSON.stringify({format:'article-edit',version:1,slug:'valid',content:doc,extra:1}),' '.repeat(1024*1024+1)])assert.throws(()=>parseArticleRevisionContent(raw));
 for(const slug of ['../bad','invalid--slug','INVALID','a'.repeat(101)])assert.throws(()=>serializeArticleEditContent(doc,slug));
 assert.throws(()=>serializeArticleEditContent({type:'paragraph'},'valid'));
});
