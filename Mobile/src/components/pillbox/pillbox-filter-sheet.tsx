// "Pilih Pillbox" sheet of the notification center. The feed always shows ONE pillbox (the active
// one, GET /notifications?device_id=), so picking a row switches the active pillbox through the
// dashboard's existing handler; there is no multi-select or "Semua Pillbox".
import { memo, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { Strings } from '@/constants/strings';
import * as tokens from '@/theme/tokens';
import type { Pillbox } from '@root/lib/devices';

import { BottomSheet } from '../ui/bottom-sheet';
import { RadioMark } from '../ui/option-sheet';
import { batteryText, isLowBattery, pillboxPresence } from './helpers';
import { Button, EmptyState, LoadErrorBox, StatusPill, TONE } from './ui';

const P = Strings.notifications.pillboxSheet;

const PillboxOption = memo(function PillboxOption({
  pillbox,
  selected,
  active,
  now,
  onPick,
}: {
  pillbox: Pillbox;
  selected: boolean;
  /** The pillbox the dashboard shows now. */
  active: boolean;
  now: number;
  onPick: (id: string) => void;
}) {
  const presence = pillboxPresence(pillbox, now);
  const battery = batteryText(pillbox.batteryPercent);
  const elderly = pillbox.elderlyName ?? Strings.shell.elderlyFallback;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={P.optionA11y(pillbox.name, elderly, presence.label, battery)}
      onPress={() => onPick(pillbox.id)}
      className={`gap-3 rounded-2xl border-2 p-4 active:opacity-80 ${selected ? 'border-primary bg-primary-light' : 'border-line bg-surface'}`}>
      <View className="flex-row items-start gap-3">
        <View className="mt-0.5">
          <RadioMark selected={selected} />
        </View>
        <View className="flex-1 gap-0.5">
          <Text className="text-body font-bold text-ink" numberOfLines={1}>
            {pillbox.name}
          </Text>
          <Text className="text-caption text-ink-muted" numberOfLines={1}>
            {Strings.notifications.joinParts([elderly, pillbox.code])}
          </Text>
        </View>
        {active && <StatusPill label={P.active} tone="primary" />}
      </View>
      <View className="flex-row flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-2">
        <View className="flex-row items-center gap-1.5">
          <View className={`h-2 w-2 rounded-full ${TONE[presence.tone].solid}`} />
          <Text className={`text-caption font-semibold ${TONE[presence.tone].fg}`}>{presence.label}</Text>
        </View>
        <Text
          className={`text-caption ${isLowBattery(pillbox.batteryPercent) ? 'font-semibold text-missed-fg' : 'text-ink-muted'}`}>
          {P.battery(battery)}
        </Text>
      </View>
    </Pressable>
  );
});

export function PillboxFilterSheet({
  pillboxes,
  activeId,
  loadError,
  now,
  onRetry,
  onApply,
  onClose,
}: {
  /** Visible pillboxes; null while the first load runs. */
  pillboxes: Pillbox[] | null;
  activeId: string | null;
  loadError: boolean;
  now: number;
  onRetry: () => void;
  onApply: (pillbox: Pillbox) => void;
  onClose: () => void;
}) {
  // Mounted per opening, so the draft starts at the active pillbox every time.
  const [draftId, setDraftId] = useState(activeId);
  const list = pillboxes ?? [];
  const draft = list.find((p) => p.id === draftId) ?? null;

  let body;
  if (pillboxes === null && !loadError) {
    body = (
      <View className="items-center py-8" accessibilityLabel={P.loading}>
        <ActivityIndicator color={tokens.colors.primary.DEFAULT} size="large" />
      </View>
    );
  } else if (loadError && list.length === 0) {
    body = <LoadErrorBox text={P.loadError} onRetry={onRetry} />;
  } else if (list.length === 0) {
    body = <EmptyState icon="cube-outline" title={P.empty.title} text={P.empty.text} />;
  } else {
    body = (
      <>
        <Text className="text-caption font-bold uppercase tracking-wide text-ink-muted">{P.section}</Text>
        {/* A handful of pillboxes per caregiver: a plain map, no virtualization. */}
        <View className="gap-3" accessibilityRole="radiogroup">
          {list.map((p) => (
            <PillboxOption key={p.id} pillbox={p} selected={p.id === draftId} active={p.id === activeId} now={now} onPick={setDraftId} />
          ))}
        </View>
      </>
    );
  }

  return (
    <BottomSheet
      visible
      title={P.title}
      subtitle={P.subtitle}
      onClose={onClose}
      footer={
        list.length > 0 ? (
          <>
            <Button
              label={P.apply}
              icon="checkmark"
              disabled={!draft || draft.id === activeId}
              onPress={() => {
                if (draft) onApply(draft);
              }}
            />
            <Button label={P.cancel} variant="ghost" size="sm" onPress={onClose} />
          </>
        ) : undefined
      }>
      {body}
    </BottomSheet>
  );
}
