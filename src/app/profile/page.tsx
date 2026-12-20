import type { Metadata } from 'next';
import { AuthPageShell } from '@/features/auth/components/AuthSurface';
import { ProfileEmailCard } from '@/features/auth/components/ProfileEmailCard';

export const metadata: Metadata = {
  title: 'حساب کاربری | Ali Voryn'
};

export default function ProfilePage() {
  return (
    <AuthPageShell>
      <ProfileEmailCard />
    </AuthPageShell>
  );
}
