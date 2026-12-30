import Joi from 'joi';
import {countWords} from '../../shared/word-count.js';
import {ensureTagPrefix} from '../../shared/tag-normalization.js';
import {getSchema,Mark} from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import {TableKit} from '@tiptap/extension-table';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import TextAlign from '@tiptap/extension-text-align';
import Image from '@tiptap/extension-image';
import {isArticleSlug} from '../services/article-lookup-service.js';

export class InvalidArticleInput extends Error {}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const color=/^#[0-9a-f]{6}$/i;
const schema=getSchema([StarterKit,TableKit,TaskList,TaskItem.configure({nested:true}),TextAlign.configure({types:['heading','paragraph']}),Image,
 Mark.create({name:'textStyle',addAttributes(){return {color:{default:null}}}}),Mark.create({name:'highlight',addAttributes(){return {color:{default:null}}}})]);
const tag=Joi.string().max(80).custom((input:string,helpers)=>{const text=ensureTagPrefix(input.normalize('NFKC').trim().replace(/\s/gu,'_'));return !text||!text.slice(1).trim()||text.length>80||/[\u0000-\u001f\u007f]/u.test(text)?helpers.error('any.invalid'):text});
const legacyTag=Joi.string().max(80).custom((input:string,helpers)=>{const text=input.normalize('NFKC').trim().replace(/\s/gu,'_');return !text||text.length>80||/[\u0000-\u001f\u007f]/u.test(text)?helpers.error('any.invalid'):text});
const withinWords=(max:number)=>(value:string,helpers:Joi.CustomHelpers)=>countWords(value)<=max?value:helpers.error('any.invalid');
const metadata=Joi.object({title:Joi.string().trim().min(1).max(2000).custom(withinWords(100)).required(),description:Joi.string().trim().min(1).max(10000).custom(withinWords(500)).required(),
 slug:Joi.string().custom((value,helpers)=>isArticleSlug(value)?value:helpers.error('any.invalid')).required(),
 tags:Joi.array().items(tag).min(1).max(30).unique((a:string,b:string)=>a.toLowerCase()===b.toLowerCase()).required(),
 related:Joi.array().items(Joi.string().pattern(uuid)).max(4).unique((a:string,b:string)=>a.toLowerCase()===b.toLowerCase()).required(),
 confirmation:Joi.string().valid('تایید نهایی','ارسال برای بررسی').required(),content:Joi.object().required()}).unknown(false);
export type ArticleCreateData={title:string;description:string;slug:string;tags:string[];related:string[];confirmation:string;content:Record<string,unknown>};
const object=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const only=(o:Record<string,unknown>,keys:readonly string[])=>Object.keys(o).every(key=>keys.includes(key));
const nullableString=(v:unknown,max:number)=>v===null||(typeof v==='string'&&v.length<=max&&!/[\u0000-\u001f\u007f]/u.test(v));
const allowedAlign=(v:unknown)=>v===null||v==='left'||v==='right'||v==='center';
function attributes(type:string,raw:unknown,isMark:boolean,imageCount:number,seen:Set<number>):void {
 if(raw===undefined)return;
 if(!object(raw))throw new InvalidArticleInput();
 const keys=isMark?schema.marks[type]?.spec.attrs??{}:schema.nodes[type]?.spec.attrs??{};if(!keys||!only(raw,Object.keys(keys)))throw new InvalidArticleInput();
 for(const [key,value] of Object.entries(raw)) {
  let ok=false;
  if(key==='textAlign'||key==='align')ok=allowedAlign(value);
  else if(key==='level')ok=Number.isInteger(value)&&Number(value)>=1&&Number(value)<=6;
  else if(key==='start')ok=Number.isInteger(value)&&Number(value)>=1&&Number(value)<=100000;
  else if(key==='type'&&type==='orderedList')ok=value===null||(typeof value==='string'&&['1','a','A','i','I'].includes(value));
  else if(key==='language')ok=value===null||(typeof value==='string'&&/^(plaintext|javascript|typescript|python|css|xml|json|bash|sql)$/.test(value));
  else if(key==='checked')ok=typeof value==='boolean';
  else if(key==='colspan'||key==='rowspan')ok=Number.isInteger(value)&&Number(value)>=1&&Number(value)<=20;
  else if(key==='colwidth')ok=value===null||(Array.isArray(value)&&value.length<=20&&value.every(x=>Number.isInteger(x)&&x>=1&&x<=2000));
  else if(key==='color')ok=value===null||(typeof value==='string'&&color.test(value));
  else if(key==='src'&&type==='image'){const match=typeof value==='string'?/^upload:(0|[1-9]\d?)$/.exec(value):null;const index=match?Number(match[1]):-1;ok=index>=0&&index<imageCount;if(ok)seen.add(index)}
  else if((key==='alt'||key==='title')&&type==='image')ok=nullableString(value,500);
  else if((key==='width'||key==='height')&&type==='image')ok=value===null;
  else if(type==='link'&&key==='href'){try{ok=typeof value==='string'&&value.length<=2048&&!/[\u0000-\u001f\u007f]/u.test(value)&&['https:','http:','mailto:'].includes(new URL(value).protocol)}catch{ok=false}}
  else if(type==='link'&&key==='target')ok=value===null||value==='_blank';
  else if(type==='link'&&key==='rel')ok=value===null||value==='noopener noreferrer nofollow';
  else if(type==='link'&&key==='class')ok=value===null;
  else if(type==='link'&&key==='title')ok=nullableString(value,500);
  if(!ok)throw new InvalidArticleInput();
 }
 if(type==='image'&&!('src' in raw))throw new InvalidArticleInput();
 if(type==='link'&&!('href' in raw))throw new InvalidArticleInput();
}
/** Validate shape, resource limits, safe attributes, then the ProseMirror content grammar. */
export function validateArticleCreate(input:unknown,imageCount:number,draft=false,legacyTags=false):ArticleCreateData {
 if(!Number.isInteger(imageCount)||imageCount<0||imageCount>20)throw new InvalidArticleInput();
 const fields=draft?metadata.keys({title:Joi.string().trim().max(2000).allow('').custom(withinWords(100)).required(),description:Joi.string().trim().max(10000).allow('').custom(withinWords(500)).required(),slug:Joi.string().allow('').custom((value,helpers)=>!value||isArticleSlug(value)?value:helpers.error('any.invalid')).required(),confirmation:Joi.string().valid('draft').required(),tags:Joi.array().items(tag).max(30).unique((a:string,b:string)=>a.toLowerCase()===b.toLowerCase()).required()}):metadata;
 const validationSchema=legacyTags?fields.keys({title:Joi.string().trim().min(1).max(2000).required(),description:Joi.string().trim().min(1).max(10000).required(),tags:Joi.array().items(legacyTag).max(30).unique((a:string,b:string)=>a.toLowerCase()===b.toLowerCase()).required()}):fields;
 const checked=validationSchema.validate(input,{abortEarly:true,convert:true});if(checked.error)throw new InvalidArticleInput();
 const data=checked.value as ArticleCreateData,seen=new Set<number>();let count=0,textSize=0,meaningful=false;
 function visit(value:unknown,depth:number):void {
  if(depth>24||++count>10000||!object(value)||!only(value,['type','attrs','content','text','marks'])||typeof value.type!=='string'||!schema.nodes[value.type])throw new InvalidArticleInput();
  const type=value.type;attributes(type,value.attrs,false,imageCount,seen);
  if(type==='image'){meaningful=true;if(!object(value.attrs)||typeof value.attrs.src!=='string')throw new InvalidArticleInput()}
  if(type==='text'){if(typeof value.text!=='string'||value.text.length<1)throw new InvalidArticleInput();textSize+=value.text.length;if(value.text.trim())meaningful=true}
  else if(value.text!==undefined)throw new InvalidArticleInput();
  if(textSize>500000)throw new InvalidArticleInput();
  if(value.marks!==undefined){if(!Array.isArray(value.marks)||value.marks.length>10)throw new InvalidArticleInput();const types=new Set<string>();for(const mark of value.marks){if(!object(mark)||!only(mark,['type','attrs'])||typeof mark.type!=='string'||!schema.marks[mark.type]||types.has(mark.type))throw new InvalidArticleInput();types.add(mark.type);if(mark.type==='link'&&!object(mark.attrs))throw new InvalidArticleInput();attributes(mark.type,mark.attrs,true,imageCount,seen)}}
  if(value.content!==undefined){if(!Array.isArray(value.content)||value.content.length>10000)throw new InvalidArticleInput();for(const child of value.content)visit(child,depth+1)}
 }
 visit(data.content,0);if(data.content.type!=='doc'||(!draft&&!meaningful)||seen.size!==imageCount)throw new InvalidArticleInput();
 try{schema.nodeFromJSON(data.content).check()}catch{throw new InvalidArticleInput()}
 return data;
}
