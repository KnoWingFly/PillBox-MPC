// The onboarding pages, in order. The illustration and the text are rendered separately so the
// same layout works as a single column on phones and as two columns on wide screens.
import type { ComponentType } from 'react';
import { Text, View } from 'react-native';

import { Icon } from '@/components/pillbox/ui';
import { Strings } from '@/constants/strings';
import * as tokens from '@/theme/tokens';

import { EscalationPreview } from './escalation-preview';
import { MonitoringPreview } from './monitoring-preview';
import { ReportPreview } from './report-preview';

const S = Strings.onboarding;

export type OnboardingContent = {
  key: string;
  Preview: ComponentType;
  kicker: string;
  title: string;
  body: string;
  points: readonly string[];
};

export const ONBOARDING_CONTENT: readonly OnboardingContent[] = [
  {
    key: 'monitoring',
    Preview: MonitoringPreview,
    kicker: S.monitoring.kicker,
    title: S.monitoring.title,
    body: S.monitoring.body,
    points: S.monitoring.points,
  },
  {
    key: 'escalation',
    Preview: EscalationPreview,
    kicker: S.escalation.kicker,
    title: S.escalation.title,
    body: S.escalation.body,
    points: S.escalation.points,
  },
  {
    key: 'report',
    Preview: ReportPreview,
    kicker: S.report.kicker,
    title: S.report.title,
    body: S.report.body,
    points: S.report.points,
  },
];

/** Text-only pages for the pager; the illustration follows the same index. */
export const ONBOARDING_TEXT_SLIDES = ONBOARDING_CONTENT.map(({ key, kicker, title, body, points }) => (
  <View key={key} className="flex-1 justify-start gap-4 px-6 pt-6 lg:justify-center lg:gap-5 lg:px-0 lg:pt-0">
    <Text className="text-caption font-semibold uppercase tracking-[1.5px] text-primary">{kicker}</Text>

    <View className="gap-2">
      <Text className="text-heading font-bold tracking-tight text-ink lg:text-display" accessibilityRole="header">
        {title}
      </Text>
      <Text className="text-body-sm text-ink-muted lg:text-body">{body}</Text>
    </View>

    <View className="hidden gap-2.5 lg:flex">
      {points.map((point) => (
        <View key={point} className="flex-row items-start gap-2.5">
          <View className="mt-0.5">
            <Icon name="checkmark-circle" size={19} color={tokens.colors.primary.DEFAULT} />
          </View>
          <Text className="flex-1 text-body-sm text-ink">{point}</Text>
        </View>
      ))}
    </View>
  </View>
));
