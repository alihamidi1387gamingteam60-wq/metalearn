import type { Metadata } from 'next';
import { AuthPageShell } from '@/features/auth/components/AuthSurface';
import { RegisterForm } from '@/features/auth/components/RegisterForm';

export const metadata: Metadata = {
  title: 'ساخت حساب کاربری | Ali Voryn'
};

export default function RegisterPage() {
  return (
    <AuthPageShell>
      <RegisterForm />
    </AuthPageShell>
  );
}
