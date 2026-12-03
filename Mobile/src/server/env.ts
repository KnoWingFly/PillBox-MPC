// Server-only environment access. Values are read lazily so a missing variable
// only fails the endpoint that needs it, with a clear message in the server log.

// Each variable is read with a static `process.env.NAME` (expo/no-dynamic-env-var): the bundler only
// inlines static accesses, so a dynamic lookup can silently read nothing.
/** Same floor as the Backend (Backend/app/core/config.py JWT_SECRET_MIN_LENGTH). */
const JWT_SECRET_MIN_LENGTH = 32;

function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing required server env var: ${name}`);
  return value;
}

export const env = {
  get jwtAccessSecret(): string {
    const value = required('JWT_ACCESS_SECRET', process.env.JWT_ACCESS_SECRET);
    if (value.length < JWT_SECRET_MIN_LENGTH) {
      throw new Error(`JWT_ACCESS_SECRET must be at least ${JWT_SECRET_MIN_LENGTH} characters`);
    }
    return value;
  },
  /** Optional: separate pepper for OTP hashes. Unset -> derived from JWT_ACCESS_SECRET (see otp.ts). */
  get otpPepper(): string | undefined {
    return process.env.OTP_PEPPER || undefined;
  },
  // The project URL is public, so the server reuses the client variable instead of a second copy.
  get supabaseUrl(): string {
    return required('EXPO_PUBLIC_SUPABASE_URL', process.env.EXPO_PUBLIC_SUPABASE_URL);
  },
  /** New-style secret key (sb_secret_...). Needed only for Google sign-in and deleting Google-linked accounts. */
  get supabaseSecretKey(): string {
    return required('SUPABASE_SECRET_KEY', process.env.SUPABASE_SECRET_KEY);
  },
  get resendApiKey(): string | undefined {
    return process.env.RESEND_API_KEY || undefined;
  },
  /** Only needed when RESEND_API_KEY is set. */
  get emailFrom(): string {
    return required('EMAIL_FROM', process.env.EMAIL_FROM);
  },
  get isProduction(): boolean {
    return process.env.NODE_ENV === 'production';
  },
  /** Only an explicit NODE_ENV=development enables dev conveniences such as printing OTP codes. */
  get isDevelopment(): boolean {
    return process.env.NODE_ENV === 'development';
  },
};
