import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AuthAlert } from '@root/components/auth/auth-alert';
import AuthScreen from '@root/components/auth/auth-screen';
import FormField from '@root/components/auth/form-field';
import { Button } from '@/components/pillbox/ui';
import { Strings } from '@/constants/strings';
import { useAuth } from '@/hooks/use-auth';
import { useAuthSubmit } from '@/hooks/use-auth-submit';
import { emailProblem } from '@/lib/auth-form';

export default function ForgotPasswordScreen() {
  const { forgotPassword } = useAuth();
  const { loading, formError, submit, toastNode } = useAuthSubmit();
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const t = Strings.forgotPassword;

  function onSubmit() {
    const problem = emailProblem(email);
    setFieldError(problem);
    if (problem) return;
    const trimmed = email.trim();
    void submit(async () => {
      await forgotPassword(trimmed);
      router.push({ pathname: '/auth/reset-password', params: { email: trimmed, sent: '1' } });
    });
  }

  return (
    <AuthScreen title={t.title} subtitle={t.subtitle} overlay={toastNode}>
      {formError ? <AuthAlert tone="error" text={formError} /> : null}

      <FormField
        label={Strings.auth.email}
        placeholder={Strings.auth.emailPlaceholder}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        returnKeyType="send"
        value={email}
        onChangeText={(value) => {
          setEmail(value);
          if (fieldError) setFieldError(null);
        }}
        onSubmitEditing={onSubmit}
        error={fieldError}
        editable={!loading}
      />

      <Button label={t.submit} loadingLabel={t.submitting} onPress={onSubmit} loading={loading} />

      <View className="mt-6 items-center">
        <Pressable
          accessibilityRole="link"
          onPress={() => router.back()}
          disabled={loading}
          className="min-h-[44px] justify-center active:opacity-60">
          <Text className="text-body-sm font-semibold text-primary">{t.backToSignIn}</Text>
        </Pressable>
      </View>
    </AuthScreen>
  );
}
