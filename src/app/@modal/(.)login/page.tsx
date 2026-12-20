import { AuthModal } from '@/features/auth/components/AuthModal';
import { LoginForm } from '@/features/auth/components/LoginForm';

export default function LoginModalPage() {
  return (
    <AuthModal ariaLabel="ورود به حساب کاربری">
      <LoginForm />
    </AuthModal>
  );
}
