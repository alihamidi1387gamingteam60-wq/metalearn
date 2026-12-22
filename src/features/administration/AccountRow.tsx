'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { DashboardIcon } from '@/features/dashboard/dashboard-icons';

type Action = { href: string; onSelect?: never } | { href?: never; onSelect: () => void };
/** Shared, keyboard-accessible account row. Optional actions remain independent of row selection. */
export function AccountRow({ name, subtitle, label, actions, actionsFirst = false, ...action }: Action & { name:string; subtitle:ReactNode; label:string; actions?:ReactNode; actionsFirst?:boolean }) {
  return <article className={`users-row${actionsFirst ? ' users-row--actions-first' : ''}`}>
    {action.href !== undefined
      ? <Link className="users-row__link" href={action.href} aria-label={label} />
      : <button type="button" className="users-row__link users-row__button" aria-label={label} onClick={action.onSelect} />}
    <div className="users-identity"><span className="users-avatar" aria-hidden="true"><DashboardIcon name="user" /></span><div className="users-identity__text"><strong dir="auto">{name}</strong>{subtitle}</div></div>
    {actions && <div className="users-actions">{actions}</div>}
  </article>;
}
