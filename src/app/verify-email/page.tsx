import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AuthPageShell } from '@/features/auth/components/AuthSurface';
import { VerifyEmailView } from '@/features/auth/components/VerifyEmailView';

export const metadata: Metadata = {
  title: 'تایید ایمیل | Ali Voryn'
};

export default function VerifyEmailPage() {
  return (
    <AuthPageShell>
      <Suspense fallback={null}>
        <VerifyEmailView />
      </Suspense>
    </AuthPageShell>
  );
}
