import type { Metadata } from 'next';
import { AuthModal } from '@/features/auth/components/AuthModal';
import { ForgotPasswordForm } from '@/features/auth/components/ForgotPasswordForm';

export const metadata: Metadata = {
  title: 'بازیابی رمز عبور | Ali Voryn'
};

export default function ForgotPasswordModalPage() {
  return (
    <AuthModal ariaLabel="بازیابی رمز عبور">
      <ForgotPasswordForm />
    </AuthModal>
  );
}
