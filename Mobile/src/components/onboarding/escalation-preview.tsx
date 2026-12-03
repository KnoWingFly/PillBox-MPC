import { Text, View } from 'react-native';

import { Strings } from '@/constants/strings';
import * as tokens from '@/theme/tokens';

import { Icon, type IconName } from '../pillbox/ui';
import { PreviewCard, PreviewFrame } from './preview-parts';

const S = Strings.onboarding.escalation;

/** Slide 2: alarm -> app reminder -> caregiver notification, three short rows. */
export function EscalationPreview() {
  return (
    <PreviewFrame>
      <PreviewCard className="gap-4 lg:gap-5 lg:p-6">
        <Step icon="notifications-outline" time={S.alarmTime} title={S.alarmTitle} />
        <Step icon="phone-portrait-outline" time={S.appTime} title={S.appTitle} />
        <Step icon="people-outline" time={S.caregiverTime} title={S.caregiverTitle} />
      </PreviewCard>
    </PreviewFrame>
  );
}

function Step({ icon, time, title }: { icon: IconName; time: string; title: string }) {
  return (
    <View className="flex-row items-center gap-3 lg:gap-4">
      <View className="h-9 w-9 items-center justify-center rounded-full bg-primary-light lg:h-12 lg:w-12">
        <Icon name={icon} size={20} color={tokens.colors.primary.dark} />
      </View>
      <View className="flex-1">
        <Text className="text-body-sm font-semibold text-ink lg:text-body">{title}</Text>
        <Text className="text-caption text-ink-muted lg:text-body-sm">{time}</Text>
      </View>
    </View>
  );
}
