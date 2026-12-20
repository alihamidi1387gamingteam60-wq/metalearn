import { Suspense } from 'react';
import { AuthModal } from '@/features/auth/components/AuthModal';
import { VerifyEmailView } from '@/features/auth/components/VerifyEmailView';

export default function VerifyEmailModalPage() {
  return (
    <AuthModal ariaLabel="تایید ایمیل">
      <Suspense fallback={null}>
        <VerifyEmailView />
      </Suspense>
    </AuthModal>
  );
}
