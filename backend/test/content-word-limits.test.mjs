import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateArticleCreate} from '../dist/modules/cms/content/articles/validators/article-create-validator.js';
import {createPodcastSchema} from '../dist/modules/cms/content/podcasts/validators/podcast-create-validators.js';
const article={title:'پ'.repeat(100),description:'پ'.repeat(500),slug:'a'.repeat(100),tags:['#tag'],related:[],confirmation:'تایید نهایی',content:{type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Body'}]}]}};
test('article title, description and slug enforce character boundaries without breaking legacy review',()=>{
 assert.doesNotThrow(()=>validateArticleCreate(article,0));
 for(const field of ['title','description','slug'])assert.throws(()=>validateArticleCreate({...article,[field]:article[field]+'a'},0));
 assert.throws(()=>validateArticleCreate({...article,title:'پ'.repeat(101),confirmation:'draft'},0,true));
 assert.throws(()=>validateArticleCreate({...article,title:'😀'.repeat(51)},0));
 assert.doesNotThrow(()=>validateArticleCreate({...article,title:'پ'.repeat(200),description:'پ'.repeat(600),slug:'a'.repeat(200)},0,false,true));
});
test('podcast description permits up to 1000 characters regardless of words',()=>{
 const podcast={title:'test',description:'الف',tags:['#tag'],related:[],confirmation:'تایید نهایی'};
 assert.equal(createPodcastSchema.validate(podcast).error,undefined);
 assert.equal(createPodcastSchema.validate({...podcast,description:'پ'.repeat(1000)}).error,undefined);
 assert.equal(createPodcastSchema.validate({...podcast,description:'😀'.repeat(500)}).error,undefined);
 assert.ok(createPodcastSchema.validate({...podcast,description:'پ'.repeat(1001)}).error);
 assert.ok(createPodcastSchema.validate({...podcast,description:'😀'.repeat(501)}).error);
});
