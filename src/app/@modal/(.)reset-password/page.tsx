import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AuthModal } from '@/features/auth/components/AuthModal';
import { ResetPasswordForm } from '@/features/auth/components/ResetPasswordForm';

export const metadata: Metadata = {
  title: 'بازنشانی رمز عبور | Ali Voryn'
};

export default function ResetPasswordModalPage() {
  return (
    <AuthModal ariaLabel={{ fa: 'بازنشانی رمز عبور', en: 'Reset password' }}>
      <Suspense fallback={null}>
        <ResetPasswordForm />
      </Suspense>
    </AuthModal>
  );
}
