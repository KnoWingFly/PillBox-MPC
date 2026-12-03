import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/pillbox/ui';
import * as tokens from '@/theme/tokens';

export type AuthAlertTone = 'info' | 'success' | 'warning' | 'error';

const LOOK: Record<AuthAlertTone, { box: string; text: string; icon: IconName; color: string; role: 'alert' | 'none' }> = {
  info: { box: 'border-info-soft bg-info-soft', text: 'text-info-fg', icon: 'information-circle-outline', color: tokens.colors.info.fg, role: 'none' },
  success: { box: 'border-ontime-border bg-ontime-soft', text: 'text-ontime-fg', icon: 'checkmark-circle-outline', color: tokens.colors.ontime.fg, role: 'none' },
  warning: { box: 'border-late-border bg-late-soft', text: 'text-late-fg', icon: 'time-outline', color: tokens.colors.late.fg, role: 'alert' },
  error: { box: 'border-missed-border bg-missed-soft', text: 'text-missed-fg', icon: 'alert-circle-outline', color: tokens.colors.missed.fg, role: 'alert' },
};

/** Inline message for a form: session expiry, a failed request, or a confirmation. */
export function AuthAlert({ tone, text, children }: { tone: AuthAlertTone; text?: string; children?: ReactNode }) {
  const look = LOOK[tone];
  return (
    <View
      accessibilityRole={look.role}
      accessibilityLiveRegion={tone === 'error' ? 'polite' : 'none'}
      className={`mb-4 flex-row items-start gap-2 rounded-2xl border px-4 py-3 ${look.box}`}>
      <Icon name={look.icon} size={18} color={look.color} />
      <View className="flex-1">
        {text ? <Text className={`text-body-sm ${look.text}`}>{text}</Text> : null}
        {children}
      </View>
    </View>
  );
}

