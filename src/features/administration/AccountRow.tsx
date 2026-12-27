'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { DashboardIcon, type DashboardIconName } from '@/features/dashboard/dashboard-icons';

/** Shared, keyboard-accessible account row. Optional actions remain independent of row selection. */
export function AccountRow({ name, subtitle, label, actions, href, onSelect, icon='user', visual }: { name:string; subtitle:ReactNode; label:string; actions?:ReactNode; href?:string; onSelect?:()=>void; icon?:DashboardIconName; visual?:ReactNode }) {
  return <article className="users-row">
    {href ? <Link className="users-row__link" prefetch={false} href={href} aria-label={label} /> : onSelect ? <button type="button" className="users-row__link" onClick={onSelect} aria-label={label} /> : null}
    <div className="users-identity"><span className="users-avatar" aria-hidden="true">{visual ?? <DashboardIcon name={icon} />}</span><div className="users-identity__text"><strong dir="auto">{name}</strong>{subtitle}</div></div>
    {actions && <div className="users-actions">{actions}</div>}
  </article>;
}
