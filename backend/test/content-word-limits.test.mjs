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
test('podcast description permits up to 1000 characters regardless of words',()=>{
 const podcast={title:'test',description:'الف',tags:['#tag'],related:[],confirmation:'تایید نهایی'};
 assert.equal(createPodcastSchema.validate(podcast).error,undefined);
 assert.equal(createPodcastSchema.validate({...podcast,description:'پ'.repeat(1000)}).error,undefined);
 assert.equal(createPodcastSchema.validate({...podcast,description:'😀'.repeat(500)}).error,undefined);
 assert.ok(createPodcastSchema.validate({...podcast,description:'پ'.repeat(1001)}).error);
 assert.ok(createPodcastSchema.validate({...podcast,description:'😀'.repeat(501)}).error);
});
