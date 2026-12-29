'use client';

/** Shared list search presentation; querying and availability belong to each content page. */
export function AdminContentSearch({id,label,placeholder,value,onChange,disabled=false}:{id:string;label:string;placeholder:string;value:string;onChange:(value:string)=>void;disabled?:boolean}) {
  return <div className="admin-content-search"><input id={id} type="search" aria-label={label} maxLength={100} value={value} onChange={event=>onChange(event.target.value)} placeholder={placeholder} disabled={disabled} /></div>;
}
