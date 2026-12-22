import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AuthModal } from '@/features/auth/components/AuthModal';
import { VerifyEmailView } from '@/features/auth/components/VerifyEmailView';

export const metadata: Metadata = {
  title: 'تایید ایمیل | Ali Voryn'
};

export default function VerifyEmailModalPage() {
  return (
    <AuthModal ariaLabel={{ fa: 'تایید ایمیل', en: 'Verify email' }}>
      <Suspense fallback={null}>
        <VerifyEmailView />
      </Suspense>
    </AuthModal>
  );
}
