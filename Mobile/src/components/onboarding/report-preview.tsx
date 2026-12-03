import { Text, View } from 'react-native';

import { Strings } from '@/constants/strings';

import { PreviewCard, PreviewFrame } from './preview-parts';

const S = Strings.onboarding.report;
// Relative bar heights for the last seven days (illustration only).
const BARS = [0.55, 0.8, 0.4, 0.9, 0.7, 0.85, 1];

/** Slide 3: one headline number and a small seven-day chart. */
export function ReportPreview() {
  return (
    <PreviewFrame>
      <PreviewCard className="gap-4 lg:gap-5 lg:p-6">
        <View className="gap-0.5">
          <Text className="text-body-sm font-bold text-ink lg:text-body">{S.cardTitle}</Text>
          <Text className="text-caption text-ink-muted lg:text-body-sm">{S.cardSubtitle}</Text>
        </View>

        <View className="flex-row items-end justify-between">
          <View>
            <Text className="text-display font-bold tracking-tight text-primary lg:text-hero">{S.rateValue}</Text>
            <Text className="text-caption text-ink-muted lg:text-body-sm">{S.rateLabel}</Text>
          </View>
          <View className="h-14 w-1/2 flex-row items-end gap-1.5 lg:h-24 lg:gap-2">
            {BARS.map((height, i) => (
              <View key={i} className="flex-1 overflow-hidden rounded-full bg-primary-light" style={{ height: '100%' }}>
                <View className="absolute bottom-0 w-full rounded-full bg-primary" style={{ height: `${height * 100}%` }} />
              </View>
            ))}
          </View>
        </View>
      </PreviewCard>
    </PreviewFrame>
  );
}
