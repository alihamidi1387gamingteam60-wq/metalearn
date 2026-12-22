import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { AdminWorkspace } from '@/features/administration/AdminWorkspace';
import { AdminGate } from '@/features/administration/AdminGate';

export const metadata: Metadata = { title: 'پنل مدیریت | MetaLearn', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function AdminPage({ params }: { params: Promise<{ section?: string[] }> }) {
  const { section = [] } = await params;
  if (section.length > 1 || (section.length && !['users', 'admins', 'candidates', 'audit'].includes(section[0]))) notFound();
  const tab = (section[0] ?? 'users') as 'users' | 'admins' | 'candidates' | 'audit';
  const origin = new URL(process.env.BACKEND_INTERNAL_URL || 'http://127.0.0.1:4000');
  if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash) throw new Error('Invalid backend origin');
  const jar = await cookies();
  const cookie = ['metalearn-access', '__Host-metalearn-access'].flatMap(name => {
    const value = jar.get(name)?.value;
    return value ? [`${name}=${encodeURIComponent(value)}`] : [];
  }).join('; ');
  let status: number;
  try {
    const response = await fetch(new URL('/api/v1/access/catalog', origin), { headers: { cookie }, cache: 'no-store', signal: AbortSignal.timeout(5000), redirect: 'error' });
    status = [200, 401, 403].includes(response.status) ? response.status : 503;
  } catch { status = 503; }
  if (status !== 200) return <AdminGate status={status} />;
  return <AdminWorkspace tab={tab} />;
}
