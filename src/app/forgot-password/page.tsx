import type { Metadata } from 'next';
import { AuthPageShell } from '@/features/auth/components/AuthSurface';
import { ForgotPasswordForm } from '@/features/auth/components/ForgotPasswordForm';

export const metadata: Metadata = {
  title: 'بازیابی رمز عبور | Ali Voryn'
};

export default function ForgotPasswordPage() {
  return (
    <AuthPageShell>
      <ForgotPasswordForm />
    </AuthPageShell>
  );
}
