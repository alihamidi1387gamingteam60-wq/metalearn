import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateArticleCreate,InvalidArticleInput} from '../dist/modules/cms/content/articles/validators/article-create-validator.js';
const base=()=>({title:'Test',description:'Description',slug:'my-article',tags:['سلام دنیا'],related:[],confirmation:'تایید نهایی',content:{type:'doc',content:[{type:'heading',attrs:{textAlign:null,level:1},content:[{type:'text',text:'Title'}]},{type:'paragraph',attrs:{textAlign:null},content:[{type:'text',marks:[{type:'textStyle',attrs:{color:'#ef4444'}},{type:'highlight',attrs:{color:'#fef08a'}}],text:'Test'}]}]}});
test('article validator checks editable Tiptap grammar, marks and exact scoped uploads',()=>{
 const data=base();data.content.content.push({type:'image',attrs:{src:'upload:0',alt:'description',title:null,width:null,height:null}});const validated=validateArticleCreate(data,1);assert.equal(validated.title,'Test');assert.deepEqual(validated.tags,['#سلام_دنیا']);
 for(const src of ['blob:random','https://example.org/a.png','upload:1','upload:-1']){const input=structuredClone(data);input.content.content[2].attrs.src=src;assert.throws(()=>validateArticleCreate(input,1),InvalidArticleInput)}
 const input=base();input.content.content[1].content[0].marks[0].attrs.color='red;display:none';assert.throws(()=>validateArticleCreate(input,0),InvalidArticleInput);
 const malformed=base();malformed.content.content=[{type:'tableCell'}];assert.throws(()=>validateArticleCreate(malformed,0),InvalidArticleInput);
 assert.throws(()=>validateArticleCreate(base(),1),InvalidArticleInput);assert.throws(()=>validateArticleCreate({...base(),slug:'BAD'},0),InvalidArticleInput);
});
test('incomplete drafts retain bounded valid editor data without requiring publication fields',()=>{
 const input=base();Object.assign(input,{title:'',description:'',slug:'',confirmation:'draft',tags:[],content:{type:'doc',content:[{type:'heading',attrs:{level:1}}]}});
 assert.equal(validateArticleCreate(input,0,true).slug,'');assert.throws(()=>validateArticleCreate(input,0),InvalidArticleInput);
 input.slug='UPPER';assert.throws(()=>validateArticleCreate(input,0,true),InvalidArticleInput);
});

test('article tags receive one leading marker and duplicates are detected after normalization',()=>{
 const input=base();input.tags=['tag','#existing'];assert.deepEqual(validateArticleCreate(input,0).tags,['#tag','#existing']);
 input.tags=['tag','#TAG'];assert.throws(()=>validateArticleCreate(input,0),InvalidArticleInput);
 input.tags=['#'];assert.throws(()=>validateArticleCreate(input,0),InvalidArticleInput);
 input.tags=['x'.repeat(79)];assert.equal(validateArticleCreate(input,0).tags[0].length,80);
 input.tags=['x'.repeat(80)];assert.throws(()=>validateArticleCreate(input,0),InvalidArticleInput);
});

test('published articles require at least one tag while drafts and existing legacy reviews remain valid',()=>{
 const input=base();input.tags=[];
 assert.throws(()=>validateArticleCreate(input,0),InvalidArticleInput);
 assert.deepEqual(validateArticleCreate({...input,confirmation:'draft'},0,true).tags,[]);
 assert.deepEqual(validateArticleCreate(input,0,false,true).tags,[]);
 input.tags=['###tag'];assert.deepEqual(validateArticleCreate(input,0).tags,['#tag']);
 input.tags=['###'];assert.throws(()=>validateArticleCreate(input,0),InvalidArticleInput);
 input.tags=['###tag','#TAG'];assert.throws(()=>validateArticleCreate(input,0),InvalidArticleInput);
});
