'use client';

import {EditorContent,useEditor,useEditorState,type Editor} from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {TableKit} from '@tiptap/extension-table';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import Placeholder from '@tiptap/extension-placeholder';
import TextAlign from '@tiptap/extension-text-align';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import {createLowlight} from 'lowlight';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import python from 'highlight.js/lib/languages/python';
import css from 'highlight.js/lib/languages/css';
import xml from 'highlight.js/lib/languages/xml';
import json from 'highlight.js/lib/languages/json';
import bash from 'highlight.js/lib/languages/bash';
import sql from 'highlight.js/lib/languages/sql';
import {useLocale} from '@/hooks/use-locale';
import './article-editor.css';

const lowlight=createLowlight({javascript,typescript,python,css,xml,json,bash,sql});
const extensions=[
 StarterKit.configure({codeBlock:false,link:{openOnClick:false,autolink:false}}),
 CodeBlockLowlight.configure({lowlight,defaultLanguage:'plaintext',enableTabIndentation:true}),
 TableKit.configure({table:{resizable:true}}),
 TextAlign.configure({types:['heading','paragraph']}),
 TaskList,TaskItem.configure({nested:true}),
 Placeholder.configure({placeholder:'نوشتن مقاله را از اینجا شروع کن…'})
];
const languages=[['plaintext','متن ساده'],['javascript','JavaScript'],['typescript','TypeScript'],['python','Python'],['css','CSS'],['xml','HTML / XML'],['json','JSON'],['bash','Bash'],['sql','SQL']];

function Toolbar({editor,fa}:{editor:Editor;fa:boolean}) {
 const selected=useEditorState({editor,selector:({editor:e})=>({
  bold:e.isActive('bold'),italic:e.isActive('italic'),strike:e.isActive('strike'),underline:e.isActive('underline'),
  h2:e.isActive('heading',{level:2}),h3:e.isActive('heading',{level:3}),bullet:e.isActive('bulletList'),ordered:e.isActive('orderedList'),tasks:e.isActive('taskList'),quote:e.isActive('blockquote'),code:e.isActive('codeBlock'),table:e.isActive('table'),
  language:String(e.getAttributes('codeBlock').language||'plaintext'),undo:e.can().chain().focus().undo().run(),redo:e.can().chain().focus().redo().run()
 })});
 const buttons:{label:string;en:string;pressed?:boolean;disabled?:boolean;run:()=>void}[]=[
  {label:'درشت',en:'Bold',pressed:selected.bold,run:()=>editor.chain().focus().toggleBold().run()},
  {label:'مورب',en:'Italic',pressed:selected.italic,run:()=>editor.chain().focus().toggleItalic().run()},
  {label:'زیرخط',en:'Underline',pressed:selected.underline,run:()=>editor.chain().focus().toggleUnderline().run()},
  {label:'خط‌خورده',en:'Strike',pressed:selected.strike,run:()=>editor.chain().focus().toggleStrike().run()},
  {label:'تیتر ۲',en:'Heading 2',pressed:selected.h2,run:()=>editor.chain().focus().toggleHeading({level:2}).run()},
  {label:'تیتر ۳',en:'Heading 3',pressed:selected.h3,run:()=>editor.chain().focus().toggleHeading({level:3}).run()},
  {label:'فهرست',en:'Bullet list',pressed:selected.bullet,run:()=>editor.chain().focus().toggleBulletList().run()},
  {label:'شماره‌دار',en:'Numbered list',pressed:selected.ordered,run:()=>editor.chain().focus().toggleOrderedList().run()},
  {label:'چک‌لیست',en:'Task list',pressed:selected.tasks,run:()=>editor.chain().focus().toggleTaskList().run()},
  {label:'نقل‌قول',en:'Quote',pressed:selected.quote,run:()=>editor.chain().focus().toggleBlockquote().run()},
  {label:'کد',en:'Code block',pressed:selected.code,run:()=>editor.chain().focus().toggleCodeBlock().run()},
  {label:'جدول',en:'Insert table',disabled:selected.table,run:()=>editor.chain().focus().insertTable({rows:3,cols:3,withHeaderRow:true}).run()},
  {label:'راست‌چین',en:'Align right',run:()=>editor.chain().focus().setTextAlign('right').run()},
  {label:'وسط‌چین',en:'Align center',run:()=>editor.chain().focus().setTextAlign('center').run()},
  {label:'چپ‌چین',en:'Align left',run:()=>editor.chain().focus().setTextAlign('left').run()},
  {label:'بازگشت',en:'Undo',disabled:!selected.undo,run:()=>editor.chain().focus().undo().run()},
  {label:'تکرار',en:'Redo',disabled:!selected.redo,run:()=>editor.chain().focus().redo().run()}
 ];
 return <div className="article-editor__toolbar" role="toolbar" aria-label={fa?'ابزارهای ویرایش مقاله':'Article editing tools'}>
  {buttons.map(item=><button key={item.en} type="button" title={fa?item.label:item.en} aria-pressed={item.pressed} disabled={item.disabled} onMouseDown={event=>event.preventDefault()} onClick={item.run}>{fa?item.label:item.en}</button>)}
  {selected.code&&<label className="article-editor__language">{fa?'زبان کد':'Code language'}<select aria-label={fa?'زبان کد':'Code language'} value={selected.language} onChange={event=>editor.chain().focus().updateAttributes('codeBlock',{language:event.target.value}).run()}>{languages.map(([id,label])=><option key={id} value={id}>{id==='plaintext'&&!fa?'Plain text':label}</option>)}</select></label>}
  {selected.table&&<div className="article-editor__table-tools" aria-label={fa?'ابزار جدول':'Table tools'}><button type="button" onClick={()=>editor.chain().focus().addRowAfter().run()}>{fa?'افزودن سطر':'Add row'}</button><button type="button" onClick={()=>editor.chain().focus().addColumnAfter().run()}>{fa?'افزودن ستون':'Add column'}</button><button type="button" onClick={()=>editor.chain().focus().deleteRow().run()}>{fa?'حذف سطر':'Delete row'}</button><button type="button" onClick={()=>editor.chain().focus().deleteColumn().run()}>{fa?'حذف ستون':'Delete column'}</button><button type="button" onClick={()=>editor.chain().focus().deleteTable().run()}>{fa?'حذف جدول':'Delete table'}</button></div>}
 </div>;
}

/** Experimental unsaved editor only. Never use getHTML as trusted public content. */
export default function ArticleEditor() {
 const {language}=useLocale(),fa=language==='fa';
 const editor=useEditor({extensions,immediatelyRender:false,shouldRerenderOnTransaction:false,editorProps:{attributes:{dir:'rtl',class:'article-editor__content','aria-label':fa?'متن مقاله':'Article body',role:'textbox','aria-multiline':'true'}},content:{type:'doc',content:[{type:'paragraph'}]}});
 return <section className="podcast-form-section article-editor"><div className="podcast-form-heading"><h3>{fa?'متن مقاله':'Article body'}</h3><p>{fa?'این ادیتور فعلاً آزمایشی است؛ متن ذخیره نمی‌شود و با خروج از صفحه از دست می‌رود.':'This editor is experimental; your text is not saved and will be lost when you leave.'}</p></div>
  {editor?<><Toolbar editor={editor} fa={fa}/><EditorContent editor={editor}/></>:<p role="status">{fa?'در حال آماده‌سازی ویرایشگر…':'Preparing editor…'}</p>}
  <p className="podcast-upload-hint">{fa?'آپلود و تغییر اندازه تصویر داخل متن، و ذخیره امن هنوز متصل نشده‌اند.':'Inline image upload and resizing and secure saving are not connected yet.'}</p>
 </section>;
}
