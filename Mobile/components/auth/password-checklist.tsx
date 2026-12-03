import { Text, View } from 'react-native';

import { Icon } from '@/components/pillbox/ui';
import { AppConfig } from '@/config';
import { Strings } from '@/constants/strings';
import * as tokens from '@/theme/tokens';

const S = Strings.signUp;

/** Password requirements as a live checklist, clearer than a vague strength bar. */
export default function PasswordChecklist({ password }: { password: string }) {
  const checks = [
    { key: 'min', label: S.passwordCheckMin(AppConfig.passwordMinLength), ok: password.length >= AppConfig.passwordMinLength },
    { key: 'digit', label: S.passwordCheckDigit, ok: /\d/.test(password) },
  ];
  return (
    <View className="mt-1 gap-1.5" accessibilityLiveRegion="polite">
      {checks.map((check) => (
        <View key={check.key} className="flex-row items-center gap-2">
          <Icon
            name={check.ok ? 'checkmark-circle' : 'ellipse-outline'}
            size={16}
            color={check.ok ? tokens.colors.ontime.solid : tokens.colors.ink.subtle}
          />
          <Text className={`text-caption ${check.ok ? 'text-ontime-fg' : 'text-ink-muted'}`}>{check.label}</Text>
        </View>
      ))}
    </View>
  );
}
