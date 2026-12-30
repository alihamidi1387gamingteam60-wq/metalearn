'use client';
import {useMemo} from 'react';
import type {JSONContent} from '@tiptap/core';
import {EditorContent,useEditor} from '@tiptap/react';
import {articleEditorExtensions} from './ArticleEditorExtensions';
import './article-editor.css';
const media=/^article-media:([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i;
function transform(node:JSONContent,published:boolean):JSONContent {
 const copy={...node};if(node.type==='image'){const value=typeof node.attrs?.src==='string'?media.exec(node.attrs.src):null;copy.attrs={...node.attrs,src:value?`/api/v1/${published?'articles':'admin/articles'}/media/${value[1]}`:''}}
 if(node.content)copy.content=node.content.map(child=>transform(child,published));return copy;
}
export default function ArticleReviewBody({content,published=false}:{content:JSONContent;published?:boolean}) {
 const document=useMemo(()=>transform(content,published),[content,published]);
 const editor=useEditor({extensions:articleEditorExtensions,content:document,editable:false,immediatelyRender:false,editorProps:{attributes:{dir:'rtl',class:'article-editor__content'}}});
 return editor?<EditorContent editor={editor}/>:<p role="status">…</p>;
}
