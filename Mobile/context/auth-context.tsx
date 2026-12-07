import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { AppState, Platform } from 'react-native';

import { AppConfig } from '@/config';
import { COOKIE_SESSION_MARKER, UI_PREVIEW_USER } from '@/constants/auth';
import { Strings } from '@/constants/strings';
import { usePolling } from '@/hooks/use-polling';
import { authApi, deviceTimezone, type RegisterInput } from '@/lib/api/auth';
import { ApiError, onSessionExpired, type TokenResponse } from '@/lib/api/client';
import { settingApi, type DeleteAccountInput, type Setting } from '@/lib/api/setting';
import { SESSION_MAX_AGE_MS, tokenStore, type SignInMethod } from '@/lib/api/token-store';
import { getGoogleIdToken, googleSignOut } from '@/lib/google-signin';
import { perfLoginStep } from '@/lib/perf';
import { registerPushToken, unregisterPushToken } from '@/lib/push-token';
import { getSupabase } from '@root/utils/supabase';
import { resetPillboxSession } from '@root/lib/api';

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn';
export type AuthUser = { id: string; full_name: string; email?: string };

type AuthContextValue = {
  status: AuthStatus;
  user: AuthUser | null;
  /** How this session was started; null for sessions from before the app recorded it. */
  signInMethod: SignInMethod | null;
  /** Kept for existing callers. */
  isLoading: boolean;
  isLoggedIn: boolean;
  /** Why the user was sent back to the login screen (shown there once), or null. */
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  /** `remember` false: the session is kept in memory only and ends when the app is closed. */
  signIn: (email: string, password: string, remember: boolean) => Promise<void>;
  signUp: (input: Omit<RegisterInput, 'timezone'>) => Promise<void>;
  /** Resolves false when the user cancels the Google picker. */
  signInWithGoogle: (remember: boolean) => Promise<boolean>;
  completeGoogleSignIn: (code: string, remember: boolean) => Promise<void>;
  signOut: () => Promise<void>;
  forgotPassword: (email: string) => Promise<void>;
  resetPassword: (email: string, otpCode: string, newPassword: string) => Promise<void>;
  /** After the profile was saved (Pengaturan): the shell shows the new name at once. */
  applyProfile: (setting: Setting) => void;
  /**
   * DELETE /api/setting, then ends the session on this phone. Throws when the server refuses
   * (wrong password, still OWNER of an elderly profile), and the session stays.
   */
  deleteAccount: (body: DeleteAccountInput) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const NOTICE_SESSION_AGED_OUT = Strings.session.agedOut;
const NOTICE_SESSION_EXPIRED = Strings.session.expired;

function withGoogleSignInStage(err: unknown, stage: string): Error & { googleSignInStage: string } {
  const error = err instanceof Error ? err : new Error(String(err));
  const previousStage = (error as Error & { googleSignInStage?: unknown }).googleSignInStage;
  return Object.assign(error, { googleSignInStage: typeof previousStage === 'string' ? previousStage : stage });
}

/** The only answers that end a stored session. Offline, timeouts and 5xx keep it. */
const SESSION_REJECTED_CODES = new Set(['UNAUTHORIZED', 'REFRESH_TOKEN_INVALID']);

function sessionRejected(err: unknown): boolean {
  return err instanceof ApiError && SESSION_REJECTED_CODES.has(err.code);
}

async function sessionAgedOut(): Promise<boolean> {
  const loginAt = await tokenStore.getLoginAt();
  return loginAt !== null && Date.now() - loginAt > SESSION_MAX_AGE_MS;
}

export function useAuthContext(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuthContext must be used inside <AuthProvider>');
  return ctx;
}

export default function AuthProvider({ children }: PropsWithChildren) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [signInMethod, setSignInMethod] = useState<SignInMethod | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  // Read by the session-expired listener: a request still in flight after logout also gets a 401,
  // which must not show "Sesi berakhir" on the login screen.
  const statusRef = useRef<AuthStatus>('loading');
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const markSignedOut = useCallback(() => {
    resetPillboxSession();
    setUser(null);
    setSignInMethod(null);
    setStatus('signedOut');
  }, []);

  // Ends the session everywhere: push token first (needs the access token), then the server-side
  // refresh-token family, then local storage. Every step is best effort so offline logout works.
  const endSession = useCallback(
    async (notice: string | null) => {
      await unregisterPushToken();
      const refreshToken = await tokenStore.getRefreshToken();
      if (refreshToken) await authApi.logout(refreshToken).catch(() => undefined);
      await tokenStore.clear();
      await googleSignOut();
      setSessionNotice(notice);
      markSignedOut();
    },
    [markSignedOut],
  );

  /** Loads the caregiver profile; also registers this phone for push, which needs a live session. */
  const loadProfile = useCallback(async () => {
    const setting = await settingApi.get();
    setUser({ id: setting.id, full_name: setting.full_name, email: setting.email });
    void registerPushToken();
  }, []);

  // Restore on launch: a stored refresh token means "signed in"; the profile call also exercises
  // the refresh path. Only a rejected session (UNAUTHORIZED / REFRESH_TOKEN_INVALID) signs out:
  // offline, a timeout or a server error keeps the session and the profile is retried below.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Dev-only UI preview: no server, no stored session.
      if (AppConfig.uiPreview) {
        setUser({ ...UI_PREVIEW_USER });
        setStatus('signedIn');
        return;
      }
      perfLoginStep('session_restore_started');
      try {
        if (!(await tokenStore.getRefreshToken())) {
          perfLoginStep('session_restored', { result: 'no_session' });
          return markSignedOut();
        }
        // Checked before any network call, so it also applies to an offline start.
        if (await sessionAgedOut()) {
          perfLoginStep('session_restored', { result: 'aged_out' });
          if (!cancelled) await endSession(NOTICE_SESSION_AGED_OUT);
          return;
        }
        // Sessions stored before the 30-day cap existed have no login time: start counting now.
        if ((await tokenStore.getLoginAt()) === null) await tokenStore.markLoginNow();
        const method = await tokenStore.getSignInMethod();
        if (!cancelled) setSignInMethod(method);
        await loadProfile();
        if (cancelled) return;
        setStatus('signedIn');
        perfLoginStep('session_restored', { result: 'signed_in' });
      } catch (err) {
        if (cancelled) return;
        perfLoginStep('session_restored', { result: 'error', code: err instanceof ApiError ? err.code : 'UNKNOWN' });
        if (sessionRejected(err)) {
          await tokenStore.clear();
          setSessionNotice(NOTICE_SESSION_EXPIRED);
          markSignedOut();
        } else setStatus('signedIn'); // user stays null until the retry below succeeds
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [markSignedOut, endSession, loadProfile]);

  // Signed in without a profile (the server was unreachable at startup): retry on a timer and when
  // the app returns to the foreground. A rejected session is handled by onSessionExpired below.
  const retryProfile = useCallback(() => loadProfile().catch(() => undefined), [loadProfile]);
  usePolling(retryProfile, status === 'signedIn' && user === null ? AppConfig.sessionRetryMs : null);

  // Refresh token rejected mid-session (revoked, expired, reused): tokens are already cleared.
  useEffect(
    () =>
      onSessionExpired(() => {
        if (statusRef.current !== 'signedIn') return; // already signed out (or still restoring)
        setSessionNotice(NOTICE_SESSION_EXPIRED);
        markSignedOut();
      }),
    [markSignedOut],
  );

  // An app left running in the background can outlive the 30-day cap: re-check on resume.
  useEffect(() => {
    if (status !== 'signedIn') return;
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') return;
      void sessionAgedOut().then((aged) => {
        if (aged) return endSession(NOTICE_SESSION_AGED_OUT);
      });
    });
    return () => sub.remove();
  }, [status, endSession]);

  const startSession = useCallback(
    async (tokens: TokenResponse, nextUser: AuthUser, remember: boolean, method: SignInMethod) => {
      // Web: no refresh token in the body, it is in the HttpOnly cookie (src/constants/auth.ts).
      await tokenStore.startSession(tokens.access_token, tokens.refresh_token ?? COOKIE_SESSION_MARKER, remember, method);
      resetPillboxSession(); // never reuse the previous account's pillbox selection
      setSessionNotice(null);
      setUser(nextUser);
      setSignInMethod(method);
      setStatus('signedIn');
      void registerPushToken();
    },
    [],
  );

  const signIn = useCallback<AuthContextValue['signIn']>(
    async (email, password, remember) => {
      perfLoginStep('password_login_sent');
      const res = await authApi.login({ email, password, remember });
      perfLoginStep('password_login_returned');
      await startSession(res, { id: res.caregiver.id, full_name: res.caregiver.full_name, email }, remember, 'password');
    },
    [startSession],
  );

  // A new account is remembered: sign-up has no "Ingat saya" choice.
  const signUp = useCallback<AuthContextValue['signUp']>(
    async (input) => {
      const res = await authApi.register({ ...input, timezone: deviceTimezone() });
      await startSession(res, { id: res.caregiver.id, full_name: res.caregiver.full_name, email: input.email }, true, 'password');
    },
    [startSession],
  );

  const exchangeGoogleSession = useCallback(
    async (supabaseAccessToken: string, remember: boolean) => {
      let stage = 'pillcare_auth_api';
      try {
        const res = await authApi.google({ supabase_access_token: supabaseAccessToken, timezone: deviceTimezone(), remember });
        perfLoginStep('google_exchange_returned');
        stage = 'save_app_session';
        await startSession(res, res.caregiver, remember, 'google');
      } catch (err) {
        throw withGoogleSignInStage(err, stage);
      }
    },
    [startSession],
  );

  const completeGoogleSignIn = useCallback<AuthContextValue['completeGoogleSignIn']>(
    async (code, remember) => {
      const supabase = getSupabase();
      try {
        const { data, error } = await supabase.auth.exchangeCodeForSession(code);
        if (error || !data.session) throw new ApiError(401, 'GOOGLE_TOKEN_INVALID', error?.message ?? 'No session');
        perfLoginStep('supabase_session_ready');
        await exchangeGoogleSession(data.session.access_token, remember);
      } finally {
        await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
      }
    },
    [exchangeGoogleSession],
  );

  const signInWithGoogle = useCallback<AuthContextValue['signInWithGoogle']>(
    async (remember) => {
      perfLoginStep('google_sign_in_started');
      if (Platform.OS === 'web') {
        const callbackUrl = new URL('/auth/google-callback', window.location.origin);
        callbackUrl.searchParams.set('remember', String(remember));
        const { error } = await getSupabase().auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: callbackUrl.toString() },
        });
        if (error) throw error;
        return true;
      }

      let stage = 'native_google_sign_in';
      let supabase: ReturnType<typeof getSupabase> | null = null;
      try {
        const idToken = await getGoogleIdToken();
        if (!idToken) return false;
        perfLoginStep('google_sign_in_returned');

        stage = 'supabase_token_exchange';
        supabase = getSupabase();
        const { data, error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: idToken });
        if (error || !data.session) throw new ApiError(401, 'GOOGLE_TOKEN_INVALID', error?.message ?? 'No session');
        perfLoginStep('supabase_session_ready');

        stage = 'pillcare_auth_api';
        await exchangeGoogleSession(data.session.access_token, remember);
        return true;
      } catch (err) {
        throw withGoogleSignInStage(err, stage);
      } finally {
        if (supabase) await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
      }
    },
    [exchangeGoogleSession],
  );

  const signOut = useCallback(() => endSession(null), [endSession]);
  const clearSessionNotice = useCallback(() => setSessionNotice(null), []);

  const forgotPassword = useCallback(async (email: string) => {
    await authApi.forgotPassword(email);
  }, []);

  const resetPassword = useCallback(async (email: string, otpCode: string, newPassword: string) => {
    await authApi.resetPassword({ email, otp_code: otpCode, new_password: newPassword });
  }, []);

  const applyProfile = useCallback((setting: Setting) => {
    setUser({ id: setting.id, full_name: setting.full_name, email: setting.email });
  }, []);

  const deleteAccount = useCallback(
    async (body: DeleteAccountInput) => {
      await settingApi.deleteAccount(body);
      // Requests still in flight now fail with 401: that must not show "Sesi berakhir" instead.
      statusRef.current = 'signedOut';
      // The server deleted the sessions and push tokens with the account: only this phone's copy is left.
      await tokenStore.clear();
      await googleSignOut();
      setSessionNotice(Strings.session.accountDeleted);
      markSignedOut();
    },
    [markSignedOut],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      signInMethod,
      isLoading: status === 'loading',
      isLoggedIn: status === 'signedIn',
      sessionNotice,
      clearSessionNotice,
      signIn,
      signUp,
      signInWithGoogle,
      completeGoogleSignIn,
      signOut,
      forgotPassword,
      resetPassword,
      applyProfile,
      deleteAccount,
    }),
    [
      status,
      user,
      signInMethod,
      sessionNotice,
      clearSessionNotice,
      signIn,
      signUp,
      signInWithGoogle,
      completeGoogleSignIn,
      signOut,
      forgotPassword,
      resetPassword,
      applyProfile,
      deleteAccount,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
