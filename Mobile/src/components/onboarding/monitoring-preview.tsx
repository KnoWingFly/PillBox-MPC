import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { DEMO_SLOTS, type DemoSlotState } from '@/constants/onboarding';
import * as tokens from '@/theme/tokens';

import { Icon } from '../pillbox/ui';
import { PreviewCard, PreviewFrame } from './preview-parts';

/** Slide 1: a quiet 4 x 2 view of the pillbox tray. */
export function MonitoringPreview() {
  return (
    <PreviewFrame>
      <PreviewCard className="gap-y-2 lg:p-5">
        <View className="flex-row flex-wrap justify-between gap-y-2 lg:gap-y-3">
          {DEMO_SLOTS.map((slot) => (
            <DemoSlot key={slot.label} label={slot.label} state={slot.state} />
          ))}
        </View>
      </PreviewCard>
    </PreviewFrame>
  );
}

const DemoSlot = memo(function DemoSlot({ label, state }: { label: string; state: DemoSlotState }) {
  const active = state === 'active';
  const taken = state === 'taken';
  const face = active ? 'bg-primary' : taken ? 'bg-ontime-soft' : 'bg-canvas';
  const text = active ? 'text-white' : taken ? 'text-ontime-fg' : 'text-ink-muted';
  const icon = taken ? 'checkmark' : active ? 'medical' : 'ellipse-outline';
  const iconColor = active
    ? tokens.colors.surface.DEFAULT
    : taken
      ? tokens.colors.ontime.solid
      : tokens.colors.line.strong;

  return (
    <View style={styles.slot} className={`items-center justify-center gap-1 rounded-xl ${face}`}>
      <Text className={`text-body-sm font-semibold ${text}`}>{label}</Text>
      <Icon name={icon} size={15} color={iconColor} />
    </View>
  );
});

const styles = StyleSheet.create({
  slot: {
    width: '23%',
    aspectRatio: 1.25,
  },
});
