// Pure validation for the Masuk and Buat Akun forms. The auth server re-checks everything
// (src/server/schemas.ts); this only catches mistakes before the request.
import { Strings } from '@/constants/strings';
import type { RegisterInput } from '@/lib/api/auth';
import { newPasswordProblem } from '@/lib/password-strength';
import { normalizeIdNationalPhone } from '@/lib/phone';

const V = Strings.validation;
// Deliberately simple: the server owns the real rule, this only catches obvious typos.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type SignInValues = { email: string; password: string };

export type SignUpValues = {
  fullName: string;
  email: string;
  /** National part only; the "+62" prefix is shown outside the input. */
  phone: string;
  password: string;
  confirmPassword: string;
  consent: boolean;
};

export type SignInErrors = Partial<Record<keyof SignInValues, string>>;
export type SignUpErrors = Partial<Record<keyof SignUpValues, string>>;

export const EMPTY_SIGN_UP: SignUpValues = {
  fullName: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
  consent: false,
};

export function validateSignInFields(values: SignInValues): SignInErrors {
  const errors: SignInErrors = {};
  const email = emailProblem(values.email);
  if (email) errors.email = email;
  if (!values.password) errors.password = V.passwordRequired;
  return errors;
}

/** Email-only check for the forgot-password form. */
export function emailProblem(raw: string): string | null {
  const email = raw.trim();
  if (!email) return V.emailRequired;
  if (!EMAIL_PATTERN.test(email)) return V.emailInvalid;
  return null;
}

export function validateSignUpFields(values: SignUpValues): SignUpErrors {
  const errors: SignUpErrors = {};
  if (!values.fullName.trim()) errors.fullName = V.nameRequired;

  const email = emailProblem(values.email);
  if (email) errors.email = email;

  if (!values.phone.trim()) errors.phone = V.phoneRequired;
  else if (!normalizeIdNationalPhone(values.phone)) errors.phone = V.whatsappFormat;

  const passwordProblem = newPasswordProblem(values.password);
  if (passwordProblem) errors.password = passwordProblem;

  if (!values.confirmPassword) errors.confirmPassword = V.passwordRequired;
  else if (values.password !== values.confirmPassword) errors.confirmPassword = V.passwordMismatch;

  if (!values.consent) errors.consent = V.consentRequired;
  return errors;
}

export function hasErrors(errors: object): boolean {
  return Object.keys(errors).length > 0;
}

/** Request body (without timezone, which the auth context adds) for a form that passed validation. */
export function toRegisterInput(values: SignUpValues): Omit<RegisterInput, 'timezone'> {
  return {
    full_name: values.fullName.trim(),
    email: values.email.trim(),
    phone_number: normalizeIdNationalPhone(values.phone) ?? values.phone.trim(),
    password: values.password,
  };
}
