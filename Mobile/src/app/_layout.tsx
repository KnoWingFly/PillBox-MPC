import Ionicons from '@expo/vector-icons/Ionicons';
import { router, SplashScreen, Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import AuthProvider from '@root/context/auth-context';
import { useEffect } from 'react';
import { AppLoading } from '@/components/ui/app-loading';
import { ErrorFallback } from '@/components/ui/error-fallback';
import { useAuth } from '@/hooks/use-auth';
import { watchPushNotifications } from '@/lib/push-token';
import '@root/global.css';
import { useOnboardingState } from '@/lib/onboarding';
import { perfLoginStep } from '@/lib/perf';

SplashScreen.preventAutoHideAsync();

// A render error anywhere below shows a retry screen instead of a blank app (Expo Router convention).
export const ErrorBoundary = ErrorFallback;
perfLoginStep('app_start');

// Load the icon font once, before any icon mounts. On web, expo-font stops waiting after 12 s
// (slow first load after `expo start -c`, or the tab in the background) and rejects with
// "12000ms timeout exceeded", although the browser still finishes loading the font. Each icon
// awaits that same load without a catch, so the rejection showed up as a red error. Started here,
// the @font-face rule exists before the icons mount, so they treat the font as loaded.
if (typeof window !== 'undefined') {
  Ionicons.loadFont().catch((err: unknown) => {
    if (__DEV__) console.info('[pillbox] icon font still loading:', err instanceof Error ? err.message : err);
  });
}

// Keeps the native splash visible until the stored session and the onboarding flag have been read.
function SplashScreenController() {
  const { status } = useAuth();
  const onboarding = useOnboardingState();
  if (status !== 'loading' && onboarding !== 'loading') SplashScreen.hide();
  return null;
}

function RootNavigator() {
  const { status } = useAuth();
  const onboarding = useOnboardingState();
  const signedIn = status === 'signedIn';

  // Foreground display, token rotation and taps on pushes, only while a caregiver is signed in.
  // A tap opens the Notifikasi tab of the pillbox the push is about (see PillboxGate params).
  useEffect(() => {
    if (!signedIn) return;
    return watchPushNotifications((data) =>
      router.navigate({
        pathname: '/',
        params: { tab: 'notifications', at: String(Date.now()), ...(data.device_id ? { device: data.device_id } : {}) },
      }),
    );
  }, [signedIn]);

  if (status === 'loading' || onboarding === 'loading') return <AppLoading />;
  // Signed out: onboarding until it was finished once on this phone, then Masuk. Onboarding stays
  // reachable afterwards (the debug button on Masuk opens it).
  const signedOutHome = onboarding === 'unseen' ? '/onboarding' : '/auth/login';

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={signedIn} redirectTo={signedOutHome}>
        <Stack.Screen name="index" />
        <Stack.Screen name="elderly/index" />
        <Stack.Screen name="elderly/new" />
        <Stack.Screen name="elderly/[id]/edit" />
        <Stack.Screen name="elderly/[id]/schedule" />
        <Stack.Screen name="elderly/[id]/members" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn} redirectTo="/">
        <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
        <Stack.Screen name="auth/login" options={{ animation: 'fade' }} />
        <Stack.Screen name="auth/register" options={{ animation: 'fade' }} />
        <Stack.Screen name="auth/google-callback" options={{ animation: 'fade' }} />
        <Stack.Screen name="auth/forgot-password" options={{ animation: 'fade' }} />
        <Stack.Screen name="auth/reset-password" options={{ animation: 'fade' }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    // Required by react-native-gesture-handler (swipe-to-delete on notifications).
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <SplashScreenController />
        <RootNavigator />
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
