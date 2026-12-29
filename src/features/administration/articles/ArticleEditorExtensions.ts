import StarterKit from '@tiptap/starter-kit';
import {TableKit} from '@tiptap/extension-table';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import Placeholder from '@tiptap/extension-placeholder';
import TextAlign from '@tiptap/extension-text-align';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import Image from '@tiptap/extension-image';
import Highlight from '@tiptap/extension-highlight';
import {TextStyle,Color} from '@tiptap/extension-text-style';
import {createLowlight} from 'lowlight';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import python from 'highlight.js/lib/languages/python';
import css from 'highlight.js/lib/languages/css';
import xml from 'highlight.js/lib/languages/xml';
import json from 'highlight.js/lib/languages/json';
import bash from 'highlight.js/lib/languages/bash';
import sql from 'highlight.js/lib/languages/sql';

const lowlight=createLowlight({javascript,typescript,python,css,xml,json,bash,sql});
/** External pasted images are intentionally not imported into this local-only prototype. */
const LocalImage=Image.extend({parseHTML(){return [{tag:'img[src^="blob:"]'}]},addInputRules(){return []}});
export const articleEditorExtensions=[
 StarterKit.configure({codeBlock:false,link:{openOnClick:false,autolink:false}}),
 CodeBlockLowlight.configure({lowlight,defaultLanguage:'plaintext',enableTabIndentation:true}),
 TableKit.configure({table:{resizable:true}}),TextAlign.configure({types:['heading','paragraph']}),
 TaskList,TaskItem.configure({nested:true}), TextStyle,Color,Highlight.configure({multicolor:true}),
 LocalImage.configure({allowBase64:false,resize:false}),
 Placeholder.configure({placeholder:'نوشتن مقاله را از اینجا شروع کن…'})
];
