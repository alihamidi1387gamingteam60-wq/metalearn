import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateArticleCreate} from '../dist/modules/cms/content/articles/validators/article-create-validator.js';
import {createPodcastSchema} from '../dist/modules/cms/content/podcasts/validators/podcast-create-validators.js';
const words=n=>Array(n).fill('واژه').join(' ');
const article={title:words(100),description:words(500),slug:'article',tags:['#tag'],related:[],confirmation:'تایید نهایی',content:{type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Body'}]}]}};
test('article title and description enforce word boundaries for submissions and drafts',()=>{
 assert.doesNotThrow(()=>validateArticleCreate(article,0));
 assert.throws(()=>validateArticleCreate({...article,title:words(101)},0));
 assert.throws(()=>validateArticleCreate({...article,description:words(501)},0));
 assert.throws(()=>validateArticleCreate({...article,title:words(101),confirmation:'draft'},0,true));
 assert.doesNotThrow(()=>validateArticleCreate({...article,title:'کلمه\u200cها\n word'},0));
});
test('podcast description enforces 1000 words and a technical character cap',()=>{
 const podcast={title:'test',description:words(1000),tags:['#tag'],related:[],confirmation:'تایید نهایی'};
 assert.equal(createPodcastSchema.validate(podcast).error,undefined);
 assert.ok(createPodcastSchema.validate({...podcast,description:words(1001)}).error);
 assert.ok(createPodcastSchema.validate({...podcast,description:'a'.repeat(10001)}).error);
});
