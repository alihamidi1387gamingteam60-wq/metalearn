import type { Metadata } from 'next';
import { AuthModal } from '@/features/auth/components/AuthModal';
import { LoginForm } from '@/features/auth/components/LoginForm';

export const metadata: Metadata = {
  title: 'ورود به حساب کاربری | Ali Voryn'
};

export default function LoginModalPage() {
  return (
    <AuthModal ariaLabel="ورود به حساب کاربری">
      <LoginForm />
    </AuthModal>
  );
}
