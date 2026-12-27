import Link from 'next/link';
import type {ReactNode} from 'react';

type Tab = {id:string; label:ReactNode} & ({href:string; onSelect?:never}|{href?:never; onSelect:()=>void});

/** Shared navigation for administrative content sections, including in-page views. */
export function AdminContentTabs({label, active, tabs}:{label:string; active:string; tabs:Tab[]}) {
  return <nav className="admin-content-tabs" aria-label={label}>{tabs.map(tab=>
    tab.href!==undefined
      ? <Link className="admin-content-tab ui-button-sheen" key={tab.id} href={tab.href} aria-current={active===tab.id?'page':undefined}>{tab.label}</Link>
      : <button className="admin-content-tab" key={tab.id} type="button" aria-pressed={active===tab.id} onClick={tab.onSelect}>{tab.label}</button>
  )}</nav>;
}
