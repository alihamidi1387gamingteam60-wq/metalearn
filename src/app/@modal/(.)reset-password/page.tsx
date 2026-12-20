import { Suspense } from 'react';
import { AuthModal } from '@/features/auth/components/AuthModal';
import { ResetPasswordForm } from '@/features/auth/components/ResetPasswordForm';

export default function ResetPasswordModalPage() {
  return (
    <AuthModal ariaLabel="بازنشانی رمز عبور">
      <Suspense fallback={null}>
        <ResetPasswordForm />
      </Suspense>
    </AuthModal>
  );
}
