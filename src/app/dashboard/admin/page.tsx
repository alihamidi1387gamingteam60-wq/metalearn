import { redirect } from 'next/navigation';
/** Keep old links working without rendering the personal-dashboard layout. */
export default function LegacyAdminPage() { redirect('/admin'); }
