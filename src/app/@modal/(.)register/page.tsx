import type { Metadata } from 'next';
import { GuestOnly } from '@/features/auth/components/GuestOnly';
import { AuthModal } from '@/features/auth/components/AuthModal';
import { RegisterForm } from '@/features/auth/components/RegisterForm';

export const metadata: Metadata = {
  title: 'ساخت حساب کاربری | Ali Voryn'
};

export default function RegisterModalPage() {
  return (
    <GuestOnly><AuthModal ariaLabel={{ fa: 'ساخت حساب کاربری', en: 'Create account' }}>
      <RegisterForm />
    </AuthModal></GuestOnly>
  );
}
