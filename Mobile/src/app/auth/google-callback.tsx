import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { AuthAlert } from '@root/components/auth/auth-alert';
import AuthScreen from '@root/components/auth/auth-screen';
import { Button } from '@/components/pillbox/ui';
import { Strings } from '@/constants/strings';
import { useAuth } from '@/hooks/use-auth';
import { errorMessage } from '@/lib/api/error-message';

export default function GoogleCallbackScreen() {
  const { completeGoogleSignIn } = useAuth();
  const { code, error, remember } = useLocalSearchParams<{ code?: string; error?: string; remember?: string }>();
  const [failure, setFailure] = useState<string | null>(() =>
    error || !code ? Strings.auth.googleCallbackError : null,
  );
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (error || !code) return;
    void completeGoogleSignIn(code, remember !== 'false').catch((err: unknown) => setFailure(errorMessage(err)));
  }, [code, completeGoogleSignIn, error, remember]);

  return (
    <AuthScreen
      title={Strings.auth.googleCallbackTitle}
      subtitle={failure ? Strings.auth.googleCallbackError : Strings.auth.googleCallbackSubtitle}>
      {failure ? (
        <View className="gap-4">
          <AuthAlert tone="error" text={failure} />
          <Button label={Strings.auth.googleCallbackBack} onPress={() => router.replace('/auth/login')} />
        </View>
      ) : null}
    </AuthScreen>
  );
}
