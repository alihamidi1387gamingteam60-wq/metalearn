import {DashboardIcon,type DashboardIconName} from '@/features/dashboard/dashboard-icons';

type Props={icon:DashboardIconName;title:string;description:string;count:number|null;countLabel:string;fa:boolean};
/** Shared title and total for administrative content pages. */
export function AdminContentHeader({icon,title,description,count,countLabel,fa}:Props){
 return <header className="admin-content-hero"><span className="users-header__icon" aria-hidden="true"><DashboardIcon name={icon}/></span><div><h1>{title}</h1><p>{description}</p></div><div className="users-header__count admin-content-hero__count" aria-live="polite"><strong>{count!==null&&Number.isSafeInteger(count)&&count>=0?new Intl.NumberFormat(fa?'fa-IR':'en-US').format(count):'—'}</strong><span>{countLabel}</span></div></header>;
}
