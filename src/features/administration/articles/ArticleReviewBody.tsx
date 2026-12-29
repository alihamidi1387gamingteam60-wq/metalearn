'use client';
import {useMemo} from 'react';
import type {JSONContent} from '@tiptap/core';
import {EditorContent,useEditor} from '@tiptap/react';
import {articleEditorExtensions} from './ArticleEditorExtensions';
import './article-editor.css';
const media=/^article-media:([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i;
function transform(node:JSONContent):JSONContent {
 const copy={...node};if(node.type==='image'){const value=typeof node.attrs?.src==='string'?media.exec(node.attrs.src):null;copy.attrs={...node.attrs,src:value?`/api/v1/admin/articles/media/${value[1]}`:''}}
 if(node.content)copy.content=node.content.map(transform);return copy;
}
export default function ArticleReviewBody({content}:{content:JSONContent}) {
 const document=useMemo(()=>transform(content),[content]);
 const editor=useEditor({extensions:articleEditorExtensions,content:document,editable:false,immediatelyRender:false,editorProps:{attributes:{dir:'rtl',class:'article-editor__content'}}});
 return editor?<EditorContent editor={editor}/>:<p role="status">…</p>;
}
