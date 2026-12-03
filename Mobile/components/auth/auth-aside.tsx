import { Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/pillbox/ui';
import { BrandHeader } from '@/components/ui/brand-header';
import { Strings } from '@/constants/strings';
import * as tokens from '@/theme/tokens';

const S = Strings.auth.aside;

const FEATURES: { icon: IconName; label: string }[] = [
  { icon: 'calendar-outline', label: S.features.schedule },
  { icon: 'notifications-outline', label: S.features.reminders },
  { icon: 'stats-chart-outline', label: S.features.reports },
];

/**
 * Static brand panel beside the auth form on wide screens: logo at the top, then the headline,
 * three short product points and the encryption note, centered in the column. It stays mounted
 * while Masuk and Buat Akun swap in the form column.
 */
export default function AuthAside() {
  return (
    <View className="flex-1 bg-primary px-10 py-10 xl:px-14 2xl:px-16">
      <View className="w-full max-w-[520px] flex-1 self-center">
        <BrandHeader tone="inverse" />

        <View className="flex-1 justify-center gap-10 pb-12 pt-10">
          <View className="max-w-[430px] gap-3">
            <Text className="text-display font-bold tracking-tight text-white 2xl:text-hero" accessibilityRole="header">
              {S.title}
            </Text>
            <Text className="text-body text-primary-light">{S.body}</Text>
          </View>

          <View className="gap-5">
            {FEATURES.map((feature) => (
              <View key={feature.icon} className="flex-row items-center gap-3">
                <View className="h-10 w-10 items-center justify-center rounded-full bg-primary-dark">
                  <Icon name={feature.icon} size={20} color={tokens.colors.primary.light} />
                </View>
                <Text className="flex-1 text-body-sm text-primary-light">{feature.label}</Text>
              </View>
            ))}
          </View>

          <View className="flex-row items-center gap-2">
            <Icon name="lock-closed-outline" size={16} color={tokens.colors.primary.light} />
            <Text className="text-caption text-primary-light">{Strings.brand.securityNote}</Text>
          </View>
        </View>
      </View>
    </View>
  );
}
