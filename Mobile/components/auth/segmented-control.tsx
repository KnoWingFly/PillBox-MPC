import { Pressable, Text, View } from 'react-native';

/**
 * Two-option switch used at the top of the auth form (Masuk / Buat akun). Native segmented-control
 * look: a quiet track with the selected option lifted in the brand color.
 */
export function SegmentedControl<T extends string>({ options, value, onChange, disabled }: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <View className="flex-row rounded-2xl border border-line bg-surface p-1" accessibilityRole="tablist">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active, disabled }}
            disabled={disabled}
            onPress={() => onChange(option.value)}
            className={`min-h-[44px] flex-1 items-center justify-center rounded-xl ${active ? 'bg-primary' : ''}`}>
            <Text className={`text-body-sm font-semibold ${active ? 'text-white' : 'text-ink-muted'}`}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
