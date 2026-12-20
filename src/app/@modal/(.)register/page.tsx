import { AuthModal } from '@/features/auth/components/AuthModal';
import { RegisterForm } from '@/features/auth/components/RegisterForm';

export default function RegisterModalPage() {
  return (
    <AuthModal ariaLabel="ساخت حساب کاربری">
      <RegisterForm />
    </AuthModal>
  );
}
