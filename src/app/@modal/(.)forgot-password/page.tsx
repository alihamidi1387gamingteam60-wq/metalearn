import { AuthModal } from '@/features/auth/components/AuthModal';
import { ForgotPasswordForm } from '@/features/auth/components/ForgotPasswordForm';

export default function ForgotPasswordModalPage() {
  return (
    <AuthModal ariaLabel="بازیابی رمز عبور">
      <ForgotPasswordForm />
    </AuthModal>
  );
}
