import { Pressable, View } from 'react-native';

import { Strings } from '@/constants/strings';

/**
 * Full-width segmented progress, one thin bar per step. Tapping a segment jumps to that step,
 * which is the only page control with a mouse on web.
 */
export function StepProgress({ count, index, onSelect }: {
  count: number;
  index: number;
  onSelect?: (index: number) => void;
}) {
  return (
    <View className="flex-row gap-1.5" accessibilityRole="tablist">
      {Array.from({ length: count }, (_, i) => (
        <Pressable
          key={i}
          accessibilityRole="tab"
          accessibilityLabel={Strings.onboarding.pageA11y(i + 1, count)}
          accessibilityState={{ selected: i === index }}
          disabled={!onSelect}
          onPress={() => onSelect?.(i)}
          hitSlop={8}
          className="h-8 flex-1 justify-center">
          <View className={`h-1.5 rounded-full ${i <= index ? 'bg-primary' : 'bg-line'}`} />
        </Pressable>
      ))}
    </View>
  );
}
