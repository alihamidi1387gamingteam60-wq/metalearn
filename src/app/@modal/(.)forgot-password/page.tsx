import type { Metadata } from 'next';
import { GuestOnly } from '@/features/auth/components/GuestOnly';
import { AuthModal } from '@/features/auth/components/AuthModal';
import { ForgotPasswordForm } from '@/features/auth/components/ForgotPasswordForm';

export const metadata: Metadata = {
  title: 'بازیابی رمز عبور | Ali Voryn'
};

export default function ForgotPasswordModalPage() {
  return (
    <GuestOnly><AuthModal ariaLabel={{ fa: 'بازیابی رمز عبور', en: 'Recover password' }}>
      <ForgotPasswordForm />
    </AuthModal></GuestOnly>
  );
}
