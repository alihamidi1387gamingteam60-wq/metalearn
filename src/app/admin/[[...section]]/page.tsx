import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { AdminWorkspace } from '@/features/administration/AdminWorkspace';
import { AdminGate } from '@/features/administration/AdminGate';

export const metadata: Metadata = { title: 'پنل مدیریت | MetaLearn', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function AdminPage({ params }: { params: Promise<{ section?: string[] }> }) {
  const { section = [] } = await params;
  const validAccountDetail = section.length === 2 && ['users', 'admins', 'audit'].includes(section[0]) && /^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(section[1]);
  const podcastDetail = section.length===3 && section[0]==='podcasts' && section[1]==='detail' && /^[0-9a-f]{8}-[0-9a-f]{4}-[45][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(section[2]);
  const validPodcastSection = podcastDetail || section[0] === 'podcasts' && (section.length === 1 || (section.length === 2 && ['upload','queue','all','mine'].includes(section[1])));
  if ((!validAccountDetail && !validPodcastSection && section.length > 1) || (section.length && !['users', 'admins', 'candidates', 'audit', 'podcasts'].includes(section[0]))) notFound();
  const tab = (section[0] ?? 'users') as 'users' | 'admins' | 'candidates' | 'audit' | 'podcasts';
  const origin = new URL(process.env.BACKEND_INTERNAL_URL || 'http://127.0.0.1:4000');
  if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash) throw new Error('Invalid backend origin');
  const jar = await cookies();
  const cookie = ['metalearn-access', '__Host-metalearn-access'].flatMap(name => {
    const value = jar.get(name)?.value;
    return value ? [`${name}=${encodeURIComponent(value)}`] : [];
  }).join('; ');
  let status: number;
  let staffPermissions: string[] | null = null;
  try {
    const response = await fetch(new URL('/api/v1/access/catalog', origin), { headers: { cookie }, cache: 'no-store', signal: AbortSignal.timeout(5000), redirect: 'error' });
    status = [200, 401, 403].includes(response.status) ? response.status : 503;
    if (status === 403) {
      const staff = await fetch(new URL('/api/v1/access/me', origin), { headers: { cookie }, cache: 'no-store', signal: AbortSignal.timeout(5000), redirect: 'error' });
      if (staff.ok) {
        const body: unknown = await staff.json();
        const data = (body as {data?:{roles?:unknown;adminPermissions?:unknown}} | null)?.data;
        if (Array.isArray(data?.roles) && data.roles.includes('admin') && Array.isArray(data.adminPermissions) && data.adminPermissions.every(p => typeof p === 'string')) {
          staffPermissions=data.adminPermissions;
          status=200;
        }
      } else if (staff.status===401) status=401;
      else if (staff.status!==403) status=503;
    }
  } catch { status = 503; }
  if (status !== 200) return <AdminGate status={status} />;
  if (staffPermissions) {
    const podcastGrant = section[1] === 'queue' ? 'podcasts:approve' : 'podcasts:update';
    const allowed = (tab === 'podcasts' && (podcastDetail ? ['podcasts:update','podcasts:approve'].some(p=>staffPermissions.includes(p)) : staffPermissions.includes(podcastGrant))) || (tab === 'users' && (!section.length || staffPermissions.includes('users:read'))) || (tab === 'admins' && staffPermissions.includes('admins:read')) || (tab === 'audit' && staffPermissions.includes('access-audit:read'));
    if (!allowed) return <AdminGate status={403} />;
  }
  return <AdminWorkspace tab={tab} userId={validAccountDetail ? section[1] : undefined} podcastId={podcastDetail ? section[2] : undefined} podcastSection={tab === 'podcasts' ? (podcastDetail ? 'all' : (section[1] ?? 'all')) as 'mine'|'upload'|'queue'|'all' : undefined} staffPermissions={staffPermissions ?? undefined} />;
}
