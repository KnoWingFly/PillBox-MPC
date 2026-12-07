// A bottom sheet that picks one value from a short list (notification language, chime volume,
// timezone, offline threshold) and saves it with one button.
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Strings } from '@/constants/strings';
import * as tokens from '@/theme/tokens';

import { Button, Icon } from '../pillbox/ui';
import { BottomSheet } from './bottom-sheet';

const CHECK_ICON_SIZE = 16;

export type SheetOption<T extends string | number> = { value: T; label: string; description?: string };

/** The round radio mark of a selectable card. */
export function RadioMark({ selected }: { selected: boolean }) {
  return (
    <View
      className={`h-7 w-7 items-center justify-center rounded-full ${
        selected ? 'bg-primary' : 'border-2 border-line-strong bg-surface'
      }`}>
      {selected && <Icon name="checkmark" size={CHECK_ICON_SIZE} color={tokens.colors.surface.DEFAULT} />}
    </View>
  );
}

function OptionRow<T extends string | number>({
  option,
  selected,
  disabled,
  onPick,
}: {
  option: SheetOption<T>;
  selected: boolean;
  disabled: boolean;
  onPick: (value: T) => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      accessibilityLabel={option.description ? `${option.label}. ${option.description}` : option.label}
      disabled={disabled}
      onPress={() => onPick(option.value)}
      className={`min-h-[56px] flex-row items-center gap-3 rounded-2xl border-2 p-4 active:opacity-80 ${
        selected ? 'border-primary bg-primary-light' : 'border-line bg-surface'
      }`}>
      <RadioMark selected={selected} />
      <View className="flex-1 gap-0.5">
        <Text className="text-body font-bold text-ink">{option.label}</Text>
        {option.description ? <Text className="text-body-sm text-ink-muted">{option.description}</Text> : null}
      </View>
    </Pressable>
  );
}

/**
 * Mount it only while open: the draft starts at `value` each time. "Simpan" is enabled once another
 * option is picked; `onSave` runs the request and the parent closes the sheet when it is done.
 */
export function OptionSheet<T extends string | number>({
  title,
  subtitle,
  options,
  value,
  busy = false,
  onSave,
  onClose,
}: {
  title: string;
  subtitle?: string;
  options: readonly SheetOption<T>[];
  value: T;
  busy?: boolean;
  onSave: (value: T) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<T>(value);
  const close = () => {
    if (!busy) onClose();
  };
  return (
    <BottomSheet
      visible
      title={title}
      subtitle={subtitle}
      onClose={close}
      footer={
        <>
          <Button
            label={Strings.common.save}
            icon="checkmark"
            loading={busy}
            disabled={draft === value}
            onPress={() => onSave(draft)}
          />
          <Button label={Strings.common.cancel} variant="ghost" size="sm" disabled={busy} onPress={close} />
        </>
      }>
      <View className="gap-3" accessibilityRole="radiogroup" accessibilityLabel={title}>
        {options.map((option) => (
          <OptionRow
            key={String(option.value)}
            option={option}
            selected={option.value === draft}
            disabled={busy}
            onPick={setDraft}
          />
        ))}
      </View>
    </BottomSheet>
  );
}
