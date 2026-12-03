import AuthFlow from '@root/components/auth/auth-flow';

// Masuk. Buat Akun lives at /auth/register but swaps in place inside the same flow.
export default function LoginScreen() {
  return <AuthFlow initialMode="signin" />;
}
