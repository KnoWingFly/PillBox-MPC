import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import Animated, { Easing, FadeInLeft, FadeInRight } from 'react-native-reanimated';

import { AuthAlert } from './auth-alert';
import AuthScreen from './auth-screen';
import CheckboxRow from './checkbox-row';
import FormField from './form-field';
import GoogleSignInButton from './google-sign-in-button';
import LegalLine from './legal-line';
import PasswordChecklist from './password-checklist';
import { SegmentedControl } from './segmented-control';
import { FieldError } from '@/components/form/field-shell';
import { Button } from '@/components/pillbox/ui';
import { DividerLabel } from '@/components/ui/divider-label';
import { AppConfig } from '@/config';
import { Strings } from '@/constants/strings';
import { useAuth } from '@/hooks/use-auth';
import { useAuthSubmit } from '@/hooks/use-auth-submit';
import {
  EMPTY_SIGN_UP,
  hasErrors,
  toRegisterInput,
  validateSignInFields,
  validateSignUpFields,
  type SignInErrors,
  type SignUpErrors,
  type SignUpValues,
} from '@/lib/auth-form';
import { resetOnboarding } from '@/lib/onboarding';

export type AuthMode = 'signin' | 'signup';

const SIGN_IN = Strings.signIn;
const SIGN_UP = Strings.signUp;
const CONSENT = {
  prefix: SIGN_UP.consentPrefix,
  terms: SIGN_UP.terms,
  join: SIGN_UP.consentJoin,
  privacy: SIGN_UP.privacy,
  suffix: SIGN_UP.consentSuffix,
};

// The new form slides in from the side of the tab that was chosen, so the direction matches the tap.
const EASE = Easing.out(Easing.cubic);
const ENTER_FROM_RIGHT = FadeInRight.duration(220).easing(EASE);
const ENTER_FROM_LEFT = FadeInLeft.duration(220).easing(EASE);

/**
 * Masuk and Buat Akun share one screen and one route tree. Switching between them only updates the
 * `mode` param, so the frame and the brand panel stay mounted and the change fades instead of
 * loading a new page. `/auth/login` and `/auth/register` still work as entry points.
 */
export default function AuthFlow({ initialMode }: { initialMode: AuthMode }) {
  const params = useLocalSearchParams<{ mode?: string | string[] }>();
  const requested = Array.isArray(params.mode) ? params.mode[0] : params.mode;
  const mode: AuthMode = requested === 'signup' || requested === 'signin' ? requested : initialMode;

  const { signIn, signUp, sessionNotice } = useAuth();
  const { loading, formError, setFormError, submit, showToast, toastNode } = useAuthSubmit();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [signInErrors, setSignInErrors] = useState<SignInErrors>({});

  const [values, setValues] = useState<SignUpValues>(EMPTY_SIGN_UP);
  const [signUpErrors, setSignUpErrors] = useState<SignUpErrors>({});
  // 1 = entering from the right (Buat akun), -1 = entering from the left (Masuk).
  const [direction, setDirection] = useState<1 | -1>(1);

  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const fullNameRef = useRef<ComponentRef<typeof TextInput>>(null);
  const emailRef = useRef<ComponentRef<typeof TextInput>>(null);
  const phoneRef = useRef<ComponentRef<typeof TextInput>>(null);
  const newPasswordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmRef = useRef<ComponentRef<typeof TextInput>>(null);

  function switchMode(next: AuthMode) {
    if (next === mode) return;
    setDirection(next === 'signup' ? 1 : -1);
    setFormError(null);
    setSignInErrors({});
    setSignUpErrors({});
    // Same route, one param: no navigation, no remount, no loading screen.
    router.setParams({ mode: next });
  }

  function onSignIn() {
    const next = validateSignInFields({ email, password });
    setSignInErrors(next);
    if (hasErrors(next)) return;
    void submit(() => signIn(email.trim(), password, remember));
  }

  const set = <K extends keyof SignUpValues>(key: K) => (value: SignUpValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    if (signUpErrors[key]) setSignUpErrors((current) => ({ ...current, [key]: undefined }));
    if (formError) setFormError(null);
  };

  function focusFirstError(next: SignUpErrors) {
    if (next.fullName) fullNameRef.current?.focus();
    else if (next.email) emailRef.current?.focus();
    else if (next.phone) phoneRef.current?.focus();
    else if (next.password) newPasswordRef.current?.focus();
    else if (next.confirmPassword) confirmRef.current?.focus();
  }

  // Keep a taken email attached to the email field instead of a generic form error.
  const onServerError = (err: unknown) => {
    if ((err as { code?: string } | null)?.code === 'EMAIL_ALREADY_REGISTERED') {
      setSignUpErrors((current) => ({ ...current, email: Strings.apiErrors.EMAIL_ALREADY_REGISTERED }));
      emailRef.current?.focus();
      return true;
    }
    return false;
  };

  function onSignUp() {
    const next = validateSignUpFields(values);
    setSignUpErrors(next);
    if (hasErrors(next)) {
      focusFirstError(next);
      return;
    }
    void submit(() => signUp(toRegisterInput(values)), onServerError);
  }

  const signInView = (
    <>
      {sessionNotice ? <AuthAlert tone="warning" text={sessionNotice} /> : null}
      {formError ? <AuthAlert tone="error" text={formError} /> : null}

      <FormField
        label={SIGN_IN.email}
        placeholder={SIGN_IN.emailPlaceholder}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        returnKeyType="next"
        value={email}
        onChangeText={(value) => {
          setEmail(value);
          if (signInErrors.email) setSignInErrors((current) => ({ ...current, email: undefined }));
          if (formError) setFormError(null);
        }}
        onSubmitEditing={() => passwordRef.current?.focus()}
        error={signInErrors.email}
        editable={!loading}
      />
      <FormField
        label={SIGN_IN.password}
        inputRef={passwordRef}
        placeholder={SIGN_IN.passwordPlaceholder}
        secureToggle
        autoCapitalize="none"
        autoComplete="current-password"
        returnKeyType="go"
        value={password}
        onChangeText={(value) => {
          setPassword(value);
          if (signInErrors.password) setSignInErrors((current) => ({ ...current, password: undefined }));
          if (formError) setFormError(null);
        }}
        onSubmitEditing={onSignIn}
        error={signInErrors.password}
        editable={!loading}
      />

      <View className="mb-4 flex-row items-center justify-between gap-2">
        <CheckboxRow
          checked={remember}
          onToggle={() => setRemember((value) => !value)}
          disabled={loading}
          label={<Text className="text-body-sm text-ink">{Strings.auth.rememberMe}</Text>}
          accessibilityLabel={Strings.auth.rememberMe}
          accessibilityHint={Strings.auth.rememberMeHint}
        />
        <Pressable
          accessibilityRole="link"
          disabled={loading}
          onPress={() => router.push('/auth/forgot-password')}
          className="min-h-[44px] justify-center active:opacity-75">
          <Text className="text-body-sm font-semibold text-primary">{SIGN_IN.forgotPassword}</Text>
        </Pressable>
      </View>

      <View className="gap-4">
        <Button label={SIGN_IN.submit} loadingLabel={SIGN_IN.submitting} onPress={onSignIn} loading={loading} />
        <DividerLabel label={SIGN_IN.divider} />
        <GoogleSignInButton onError={(message) => showToast(message, 'error')} disabled={loading} remember={remember} />
        {AppConfig.showDebugTools && (
          <Button
            label={SIGN_IN.debugOnboarding}
            icon="bug-outline"
            variant="secondary"
            size="sm"
            onPress={() => {
              resetOnboarding();
              router.replace('/onboarding');
            }}
          />
        )}
      </View>
    </>
  );

  const signUpView = (
    <>
      {formError ? <AuthAlert tone="error" text={formError} /> : null}

      <FormField
        label={SIGN_UP.fullName}
        inputRef={fullNameRef}
        placeholder={SIGN_UP.fullNamePlaceholder}
        autoCapitalize="words"
        autoComplete="name"
        returnKeyType="next"
        value={values.fullName}
        onChangeText={set('fullName')}
        onSubmitEditing={() => emailRef.current?.focus()}
        error={signUpErrors.fullName}
        editable={!loading}
      />
      <FormField
        label={SIGN_UP.email}
        inputRef={emailRef}
        placeholder={SIGN_UP.emailPlaceholder}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        returnKeyType="next"
        value={values.email}
        onChangeText={set('email')}
        onSubmitEditing={() => phoneRef.current?.focus()}
        error={signUpErrors.email}
        editable={!loading}
      />
      <FormField
        label={SIGN_UP.phone}
        inputRef={phoneRef}
        hint={SIGN_UP.phoneHint}
        prefix={`+${AppConfig.phoneCountryCode}`}
        placeholder={SIGN_UP.phonePlaceholder}
        keyboardType="phone-pad"
        autoComplete="tel-national"
        returnKeyType="next"
        value={values.phone}
        onChangeText={set('phone')}
        onSubmitEditing={() => newPasswordRef.current?.focus()}
        error={signUpErrors.phone}
        editable={!loading}
      />

      <FormField
        label={SIGN_UP.password}
        inputRef={newPasswordRef}
        placeholder={SIGN_UP.passwordPlaceholder(AppConfig.passwordMinLength)}
        secureToggle
        autoCapitalize="none"
        autoComplete="new-password"
        maxLength={AppConfig.passwordMaxLength}
        returnKeyType="next"
        value={values.password}
        onChangeText={set('password')}
        onSubmitEditing={() => confirmRef.current?.focus()}
        error={signUpErrors.password}
        editable={!loading}
        footer={values.password ? <PasswordChecklist password={values.password} /> : null}
      />
      <FormField
        label={SIGN_UP.confirmPassword}
        inputRef={confirmRef}
        placeholder={SIGN_UP.confirmPasswordPlaceholder}
        secureToggle
        autoCapitalize="none"
        autoComplete="new-password"
        maxLength={AppConfig.passwordMaxLength}
        returnKeyType="done"
        value={values.confirmPassword}
        onChangeText={set('confirmPassword')}
        onSubmitEditing={onSignUp}
        error={signUpErrors.confirmPassword}
        editable={!loading}
      />

      <View className="mb-5 gap-2">
        <CheckboxRow
          checked={values.consent}
          onToggle={() => set('consent')(!values.consent)}
          disabled={loading}
          label={<LegalLine parts={CONSENT} />}
          accessibilityLabel={SIGN_UP.consentA11y}
        />
        {signUpErrors.consent ? <FieldError text={signUpErrors.consent} /> : null}
      </View>

      <View className="gap-4">
        <Button label={SIGN_UP.submit} loadingLabel={SIGN_UP.submitting} onPress={onSignUp} loading={loading} />
        <DividerLabel label={SIGN_UP.divider} />
        <GoogleSignInButton onError={(message) => showToast(message, 'error')} disabled={loading} label={SIGN_UP.google} />
      </View>
    </>
  );

  return (
    <AuthScreen
      title={mode === 'signin' ? SIGN_IN.title : SIGN_UP.title}
      subtitle={mode === 'signin' ? SIGN_IN.subtitle : SIGN_UP.subtitle}
      overlay={toastNode}
      scrollKey={mode}
      footer={
        mode === 'signin' ? (
          <LegalLine
            centered
            parts={{
              prefix: SIGN_IN.legalPrefix,
              terms: SIGN_IN.terms,
              join: SIGN_IN.legalJoin,
              privacy: SIGN_IN.privacy,
              suffix: SIGN_IN.legalSuffix,
            }}
          />
        ) : null
      }>
      <View className="mb-5">
        <SegmentedControl
          options={[
            { value: 'signin', label: SIGN_IN.tab },
            { value: 'signup', label: SIGN_UP.tab },
          ]}
          value={mode}
          onChange={switchMode}
          disabled={loading}
        />
      </View>
      <Animated.View key={mode} entering={direction === 1 ? ENTER_FROM_RIGHT : ENTER_FROM_LEFT}>
        {mode === 'signin' ? signInView : signUpView}
      </Animated.View>
    </AuthScreen>
  );
}
