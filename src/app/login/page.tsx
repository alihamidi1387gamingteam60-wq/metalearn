import type { Metadata } from 'next';
import { GuestOnly } from '@/features/auth/components/GuestOnly';
import { AuthPageShell } from '@/features/auth/components/AuthSurface';
import { LoginForm } from '@/features/auth/components/LoginForm';

export const metadata: Metadata = {
  title: 'ورود به حساب کاربری | Ali Voryn'
};

export default function LoginPage() {
  return (
    <GuestOnly><AuthPageShell>
      <LoginForm />
    </AuthPageShell></GuestOnly>
  );
}
