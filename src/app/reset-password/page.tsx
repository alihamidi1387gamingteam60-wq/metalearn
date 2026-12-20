import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AuthPageShell } from '@/features/auth/components/AuthSurface';
import { ResetPasswordForm } from '@/features/auth/components/ResetPasswordForm';

export const metadata: Metadata = {
  title: 'بازنشانی رمز عبور | Ali Voryn'
};

export default function ResetPasswordPage() {
  return (
    <AuthPageShell>
      <Suspense fallback={null}>
        <ResetPasswordForm />
      </Suspense>
    </AuthPageShell>
  );
}
