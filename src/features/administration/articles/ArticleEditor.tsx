'use client';

import {useEffect,useRef,useState,type ChangeEvent} from 'react';
import {EditorContent,useEditor} from '@tiptap/react';
import {useLocale} from '@/hooks/use-locale';
import {articleEditorExtensions} from './ArticleEditorExtensions';
import {ArticleEditorToolbar} from './ArticleEditorToolbar';
import './article-editor.css';

const MAX_IMAGE_BYTES=10*1024*1024,MAX_TOTAL_BYTES=40*1024*1024,MAX_IMAGES=20;
/** Experimental local editor. No blob URL or document is ever sent to the server. */
export default function ArticleEditor() {
 const {language}=useLocale(),fa=language==='fa';
 const input=useRef<HTMLInputElement>(null),urls=useRef<string[]>([]),totalBytes=useRef(0);
 const [imageError,setImageError]=useState('');
 useEffect(()=>{const imageUrls=urls.current;return()=>{for(const url of imageUrls)URL.revokeObjectURL(url);imageUrls.length=0}},[]);
 const editor=useEditor({extensions:articleEditorExtensions,immediatelyRender:false,shouldRerenderOnTransaction:false,editorProps:{attributes:{dir:'rtl',class:'article-editor__content','aria-label':fa?'متن مقاله':'Article body',role:'textbox','aria-multiline':'true'}},content:{type:'doc',content:[{type:'heading',attrs:{level:1}}]}});
 function selectImage(event:ChangeEvent<HTMLInputElement>) {
  const file=event.currentTarget.files?.[0];event.currentTarget.value='';if(!file||!editor)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)){setImageError(fa?'فقط تصویر JPG، PNG یا WebP انتخاب کن.':'Choose a JPG, PNG or WebP image.');return}
  if(file.size<1||file.size>MAX_IMAGE_BYTES){setImageError(fa?'حجم هر تصویر باید بیشتر از صفر و حداکثر ۱۰ مگابایت باشد.':'Each image must be non-empty and at most 10 MiB.');return}
  if(urls.current.length>=MAX_IMAGES||totalBytes.current+file.size>MAX_TOTAL_BYTES){setImageError(fa?'در پیش‌نمایش حداکثر ۲۰ تصویر و مجموعاً ۴۰ مگابایت می‌توان انتخاب کرد.':'The preview supports at most 20 images and 40 MiB in total.');return}
  const url=URL.createObjectURL(file);
  if(!editor.chain().focus().setImage({src:url,alt:file.name}).run()){URL.revokeObjectURL(url);setImageError(fa?'در این محل نمی‌توان تصویر درج کرد؛ مکان دیگری را انتخاب کن.':'An image cannot be inserted here; select another position.');return}
  urls.current.push(url);totalBytes.current+=file.size;setImageError('');
 }
 return <section className="podcast-form-section article-editor"><div className="podcast-form-heading"><h3>{fa?'متن مقاله':'Article body'}</h3><p>{fa?'این ادیتور آزمایشی است؛ متن و تصاویر ذخیره نمی‌شوند و با خروج از صفحه از دست می‌روند.':'This editor is experimental; text and images are not saved and will be lost when you leave.'}</p></div>
  {editor?<div className="article-editor__frame"><ArticleEditorToolbar editor={editor} fa={fa} onImage={()=>input.current?.click()}/><EditorContent editor={editor}/></div>:<p role="status">{fa?'در حال آماده‌سازی ویرایشگر…':'Preparing editor…'}</p>}
  <input ref={input} className="article-editor__file" type="file" accept="image/jpeg,image/png,image/webp" aria-label={fa?'انتخاب تصویر متن مقاله':'Choose article body image'} onChange={selectImage}/>
  <p className="podcast-input-error" role="alert">{imageError}</p>
  <p className="podcast-upload-hint">{fa?'تصاویر فقط در این مرورگر پیش‌نمایش می‌شوند و آپلود یا ذخیره نمی‌شوند.':'Images are local previews only; they are not uploaded or saved.'}</p>
 </section>;
}
