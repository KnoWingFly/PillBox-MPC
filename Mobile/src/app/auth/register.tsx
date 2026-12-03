import AuthFlow from '@root/components/auth/auth-flow';

// Buat Akun. Masuk lives at /auth/login but swaps in place inside the same flow.
export default function RegisterScreen() {
  return <AuthFlow initialMode="signup" />;
}
