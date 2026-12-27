import {DashboardIcon,type DashboardIconName} from '@/features/dashboard/dashboard-icons';

/** Shared empty state for administrative content lists. */
export function AdminContentEmpty({icon,title,description}:{icon:DashboardIconName;title:string;description:string}){
 return <div className="admin-content-empty"><span className="admin-content-empty__icon" aria-hidden="true"><DashboardIcon name={icon}/></span><strong>{title}</strong><p>{description}</p></div>;
}
