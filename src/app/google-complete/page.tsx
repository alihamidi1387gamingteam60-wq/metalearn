import { AuthPageShell } from '@/features/auth/components/AuthSurface';
import { GoogleCompleteForm } from '@/features/auth/components/GoogleCompleteForm';

export default function GoogleCompletePage() {
  return <AuthPageShell><GoogleCompleteForm /></AuthPageShell>;
}
