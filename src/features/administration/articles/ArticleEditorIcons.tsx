import type {ReactNode} from 'react';

type Name='paragraph'|'bold'|'italic'|'underline'|'strike'|'h2'|'h3'|'bullet'|'ordered'|'tasks'|'quote'|'code'|'table'|'right'|'center'|'left'|'undo'|'redo'|'image'|'row-add'|'col-add'|'row-delete'|'col-delete'|'table-delete';
const paths:Record<Name,ReactNode>={
 paragraph:<path d="M14 20V4h-3a4 4 0 0 0 0 8h3M18 4v16M14 4h6"/>,
 bold:<path d="M7 4h5a4 4 0 0 1 0 8H7zm0 8h6a4 4 0 0 1 0 8H7z"/>,
 italic:<><path d="M10 4h9M5 20h9M15 4 9 20"/></>,underline:<><path d="M6 4v7a6 6 0 0 0 12 0V4M5 21h14"/></>,
 strike:<><path d="M4 12h16M17 6c-1.1-1.4-2.8-2-5-2-3 0-5 1.5-5 3.6 0 1.8 1.6 2.7 5 3.4m4.8 4.2c0 2.1-1.8 4-5.2 4-2.3 0-4.3-.8-5.5-2.1"/></>,
 h2:<><path d="M3 5v14M13 5v14M3 12h10"/><path d="M17 11a2.2 2.2 0 0 1 4.4.4c0 1.6-1.4 2.5-4.4 5.6h4.5"/></>,
 h3:<><path d="M3 5v14M13 5v14M3 12h10"/><path d="M17 11h4l-2 2.7c1.6 0 2.5.8 2.5 1.8 0 1.4-1.1 2.1-2.5 2.1-.9 0-1.6-.2-2-.6"/></>,
 bullet:<><path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4.5" cy="6" r=".9"/><circle cx="4.5" cy="12" r=".9"/><circle cx="4.5" cy="18" r=".9"/></>,
 ordered:<><path d="M10 6h11M10 12h11M10 18h11M3 5l1-1v4M3 12a1.5 1.5 0 1 1 3 0c0 1-1 1.5-3 3h3M3 18h3l-1.5 1.5c2 0 2 2.5-.5 2.5"/></>,
 tasks:<><path d="m3 5 1 1 2-2M9 5h12M3 12l1 1 2-2M9 12h12M3 19l1 1 2-2M9 19h12"/></>,
 quote:<path d="M10 6H5v7h4c0 3-1 4.5-4 5m14-12h-5v7h4c0 3-1 4.5-4 5"/>,
 code:<><path d="m8 7-5 5 5 5m8-10 5 5-5 5M14 4l-4 16"/></>,
 table:<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16M15 4v16"/></>,
 right:<path d="M4 5h16M8 9h12M4 13h16M8 17h12M4 21h16"/>,center:<path d="M4 5h16M7 9h10M4 13h16M7 17h10M4 21h16"/>,left:<path d="M4 5h16M4 9h12M4 13h16M4 17h12M4 21h16"/>,
 undo:<path d="M9 7 5 11l4 4M5 11h9a5 5 0 0 1 5 5v2"/>,redo:<path d="m15 7 4 4-4 4m4-4h-9a5 5 0 0 0-5 5v2"/>,
 image:<><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m4 18 5-5 3 3 3-4 5 6"/></>,
 'row-add':<><path d="M3 6h18M3 11h18M3 16h10M16 17h6M19 14v6"/></>,
 'col-add':<><path d="M5 3v18M10 3v18M15 3v10M17 16v6M14 19h6"/></>,
 'row-delete':<><path d="M3 6h18M3 11h18M3 16h10M16 16l5 5m0-5-5 5"/></>,
 'col-delete':<><path d="M5 3v18M10 3v18M15 3v10M16 16l5 5m0-5-5 5"/></>,
 'table-delete':<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16M15 4v16M7 7l10 10M17 7 7 17"/></>
};
export function ArticleEditorIcon({name}:{name:Name}) {return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{paths[name]}</svg>}
export type ArticleEditorIconName=Name;
