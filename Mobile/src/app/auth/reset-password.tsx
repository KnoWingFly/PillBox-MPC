import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AuthAlert } from '@root/components/auth/auth-alert';
import AuthScreen from '@root/components/auth/auth-screen';
import FormField from '@root/components/auth/form-field';
import PasswordChecklist from '@root/components/auth/password-checklist';
import { Dialog, DialogHeader } from '@/components/pillbox/dialog';
import { Button } from '@/components/pillbox/ui';
import { Strings } from '@/constants/strings';
import { useAuth } from '@/hooks/use-auth';
import { useAuthSubmit } from '@/hooks/use-auth-submit';
import { emailProblem } from '@/lib/auth-form';
import { newPasswordProblem } from '@/lib/password-strength';

const OTP_PATTERN = /^\d{6}$/;
const goToSignIn = () => router.dismissTo('/auth/login');

type Errors = Partial<Record<'email' | 'otp' | 'newPassword' | 'confirmPassword', string>>;

export default function ResetPasswordScreen() {
  const { resetPassword } = useAuth();
  const params = useLocalSearchParams<{ email?: string; sent?: string }>();
  const { loading, formError, submit, toastNode } = useAuthSubmit();
  const [email, setEmail] = useState(params.email ?? '');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [done, setDone] = useState(false);
  const t = Strings.resetPassword;
  const V = Strings.validation;

  function validate(): Errors {
    const next: Errors = {};
    const emailIssue = emailProblem(email);
    if (emailIssue) next.email = emailIssue;
    if (!otp) next.otp = V.otpFormat;
    else if (!OTP_PATTERN.test(otp)) next.otp = V.otpFormat;
    const passwordIssue = newPasswordProblem(newPassword);
    if (passwordIssue) next.newPassword = passwordIssue;
    if (!confirmPassword) next.confirmPassword = V.passwordRequired;
    else if (newPassword !== confirmPassword) next.confirmPassword = V.passwordMismatch;
    return next;
  }

  function clear(key: keyof Errors) {
    setErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));
  }

  function onSubmit() {
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    void submit(async () => {
      await resetPassword(email.trim(), otp, newPassword);
      setDone(true);
    });
  }

  return (
    <AuthScreen title={t.title} subtitle={t.subtitle} overlay={toastNode}>
      {params.sent ? <AuthAlert tone="info" text={Strings.forgotPassword.sentMessage} /> : null}
      {formError ? <AuthAlert tone="error" text={formError} /> : null}

      <FormField
        label={Strings.auth.email}
        placeholder={Strings.auth.emailPlaceholder}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        value={email}
        onChangeText={(value) => {
          setEmail(value);
          clear('email');
        }}
        error={errors.email}
        editable={!loading}
      />
      <FormField
        label={t.otp}
        placeholder={t.otpPlaceholder}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        maxLength={6}
        value={otp}
        onChangeText={(value) => {
          setOtp(value.replace(/\D/g, ''));
          clear('otp');
        }}
        error={errors.otp}
        editable={!loading}
      />
      <FormField
        label={t.newPassword}
        placeholder={Strings.auth.passwordPlaceholder}
        secureToggle
        autoCapitalize="none"
        autoComplete="new-password"
        value={newPassword}
        onChangeText={(value) => {
          setNewPassword(value);
          clear('newPassword');
        }}
        error={errors.newPassword}
        editable={!loading}
        footer={<PasswordChecklist password={newPassword} />}
      />
      <FormField
        label={Strings.auth.confirmPassword}
        placeholder={Strings.auth.confirmPasswordPlaceholder}
        secureToggle
        autoCapitalize="none"
        autoComplete="new-password"
        value={confirmPassword}
        onChangeText={(value) => {
          setConfirmPassword(value);
          clear('confirmPassword');
        }}
        error={errors.confirmPassword}
        editable={!loading}
      />

      <Button label={t.submit} loadingLabel={t.submitting} onPress={onSubmit} loading={loading} />

      <View className="mt-6 items-center">
        <Pressable
          accessibilityRole="link"
          onPress={goToSignIn}
          disabled={loading}
          className="min-h-[44px] justify-center active:opacity-60">
          <Text className="text-body-sm font-semibold text-primary">{Strings.forgotPassword.backToSignIn}</Text>
        </Pressable>
      </View>

      <Dialog visible={done} onCancel={goToSignIn}>
        <DialogHeader icon="checkmark-circle-outline" tone="success" title={t.successTitle} message={t.successMessage} />
        <Button label={Strings.common.ok} variant="success" onPress={goToSignIn} />
      </Dialog>
    </AuthScreen>
  );
}
