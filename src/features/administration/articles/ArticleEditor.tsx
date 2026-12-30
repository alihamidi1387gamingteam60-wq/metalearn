'use client';

import {useEffect,useRef,useState,type ChangeEvent} from 'react';
import {EditorContent,useEditor} from '@tiptap/react';
import type {JSONContent} from '@tiptap/core';
import {useLocale} from '@/hooks/use-locale';
import {articleEditorExtensions} from './ArticleEditorExtensions';
import {ArticleEditorToolbar} from './ArticleEditorToolbar';
import {articleEditorSnapshot,hasArticleContent,type ArticleEditorSnapshot} from './article-editor-snapshot';
import './article-editor.css';

const MAX_IMAGE_BYTES=10*1024*1024,MAX_TOTAL_BYTES=40*1024*1024,MAX_IMAGES=20;
/** Editor images remain local until explicitly saved or submitted. */
export default function ArticleEditor({onSnapshotReady,onContentChange,onEdit,initialContent,initialFiles}:{onEdit?:()=>void;onContentChange?:(hasContent:boolean)=>void;onSnapshotReady?:(read:(()=>ArticleEditorSnapshot)|null)=>void;initialContent?:JSONContent;initialFiles?:ReadonlyMap<string,File>}={}) {
 const {language}=useLocale(),fa=language==='fa';
 const input=useRef<HTMLInputElement>(null),urls=useRef<string[]>([]),totalBytes=useRef(Array.from(initialFiles?.values()??[]).reduce((sum,file)=>sum+file.size,0)),files=useRef(new Map<string,File>(initialFiles));
 const [imageError,setImageError]=useState('');
 useEffect(()=>{const imageUrls=urls.current;return()=>{for(const url of imageUrls)URL.revokeObjectURL(url);imageUrls.length=0}},[]);
 const editor=useEditor({onUpdate:({editor})=>{onContentChange?.(hasArticleContent(editor.getJSON()));onEdit?.()},extensions:articleEditorExtensions,immediatelyRender:false,shouldRerenderOnTransaction:false,editorProps:{attributes:{dir:'rtl',class:'article-editor__content','aria-label':fa?'متن مقاله':'Article body',role:'textbox','aria-multiline':'true'}},content:initialContent??{type:'doc',content:[{type:'heading',attrs:{level:1}}]}});
 useEffect(()=>{if(!editor||!onSnapshotReady)return;onSnapshotReady(()=>articleEditorSnapshot(editor,files.current));onContentChange?.(hasArticleContent(editor.getJSON()));return()=>onSnapshotReady(null)},[editor,onSnapshotReady,onContentChange]);
 function selectImage(event:ChangeEvent<HTMLInputElement>) {
  const file=event.currentTarget.files?.[0];event.currentTarget.value='';if(!file||!editor)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)){setImageError(fa?'فقط تصویر JPG، PNG یا WebP انتخاب کن.':'Choose a JPG, PNG or WebP image.');return}
  if(file.size<1||file.size>MAX_IMAGE_BYTES){setImageError(fa?'حجم هر تصویر باید بیشتر از صفر و حداکثر ۱۰ مگابایت باشد.':'Each image must be non-empty and at most 10 MiB.');return}
  if(files.current.size>=MAX_IMAGES||totalBytes.current+file.size>MAX_TOTAL_BYTES){setImageError(fa?'در پیش‌نمایش حداکثر ۲۰ تصویر و مجموعاً ۴۰ مگابایت می‌توان انتخاب کرد.':'The preview supports at most 20 images and 40 MiB in total.');return}
  const url=URL.createObjectURL(file);
  if(!editor.chain().focus().setImage({src:url,alt:file.name}).run()){URL.revokeObjectURL(url);setImageError(fa?'در این محل نمی‌توان تصویر درج کرد؛ مکان دیگری را انتخاب کن.':'An image cannot be inserted here; select another position.');return}
  urls.current.push(url);files.current.set(url,file);totalBytes.current+=file.size;setImageError('');
 }
 return <section className="podcast-form-section article-editor"><div className="podcast-form-heading"><h3>{fa?'متن مقاله':'Article body'}</h3><p>{fa?'تغییرات ذخیره‌نشدهٔ متن و تصاویر با خروج از صفحه از دست می‌روند.':'Unsaved changes to text and images will be lost if you leave.'}</p></div>
  {editor?<div className="article-editor__frame"><ArticleEditorToolbar editor={editor} fa={fa} onImage={()=>input.current?.click()}/><EditorContent editor={editor}/></div>:<p role="status">{fa?'در حال آماده‌سازی ویرایشگر…':'Preparing editor…'}</p>}
  <input ref={input} className="article-editor__file" type="file" accept="image/jpeg,image/png,image/webp" aria-label={fa?'انتخاب تصویر متن مقاله':'Choose article body image'} onChange={selectImage}/>
  <p className="podcast-input-error" role="alert">{imageError}</p>
  <p className="podcast-upload-hint">{fa?'تصاویر هنگام ذخیرهٔ پیش‌نویس یا ثبت نهایی ارسال می‌شوند.':'Images are uploaded when you save a draft or submit.'}</p>
 </section>;
}
