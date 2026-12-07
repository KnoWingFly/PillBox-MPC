// "Perangkat penerima notifikasi": phones registered for push on this account. Removing an old phone
// stops its pushes; this phone is removed by signing out, so it has no remove button.
import { memo } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { Strings } from '@/constants/strings';
import type { PushTokenItem } from '@/lib/api/setting';
import * as tokens from '@/theme/tokens';
import { dayOf } from '@root/lib/calendar-days';

import { formatDayLong } from '../pillbox/helpers';
import { Button, EmptyState, IconBadge, LoadErrorBox, StatusPill } from '../pillbox/ui';
import { BottomSheet } from '../ui/bottom-sheet';

const A = Strings.account;

function pushDeviceName(device: PushTokenItem): string {
  return device.device_label || A.platforms[device.platform];
}

const DeviceRow = memo(function DeviceRow({
  device,
  current,
  removing,
  onRemove,
}: {
  device: PushTokenItem;
  current: boolean;
  removing: boolean;
  onRemove: (device: PushTokenItem) => void;
}) {
  const name = pushDeviceName(device);
  return (
    <View className="min-h-[64px] flex-row items-center gap-3 py-2">
      <IconBadge icon={device.platform === 'IOS' ? 'logo-apple' : 'logo-android'} tone="primary" size="sm" />
      <View className="flex-1 gap-0.5">
        <Text className="text-body font-semibold text-ink" numberOfLines={1}>
          {name}
        </Text>
        <Text className="text-body-sm text-ink-muted">{A.deviceAdded(formatDayLong(dayOf(Date.parse(device.created_at))))}</Text>
      </View>
      {current ? (
        <StatusPill label={A.thisDevice} tone="ontime" />
      ) : (
        <Button
          label={A.removeDevice}
          variant="danger-soft"
          size="sm"
          loading={removing}
          accessibilityLabel={A.removeDeviceA11y(name)}
          onPress={() => onRemove(device)}
        />
      )}
    </View>
  );
});

export function PushDevicesSheet({
  devices,
  loadError,
  currentId,
  removingId,
  onRetry,
  onRemove,
  onClose,
}: {
  /** null until the first load finishes. */
  devices: PushTokenItem[] | null;
  loadError: boolean;
  currentId: string | null;
  removingId: string | null;
  onRetry: () => void;
  onRemove: (device: PushTokenItem) => void;
  onClose: () => void;
}) {
  let body;
  if (devices === null && !loadError) {
    body = (
      <View className="items-center py-8" accessibilityLabel={A.devicesLoading}>
        <ActivityIndicator color={tokens.colors.primary.DEFAULT} size="large" />
      </View>
    );
  } else if (devices === null) {
    body = <LoadErrorBox text={A.devicesLoadError} onRetry={onRetry} />;
  } else if (devices.length === 0) {
    body = <EmptyState icon="phone-portrait-outline" title={A.devicesEmpty.title} text={A.devicesEmpty.text} />;
  } else {
    // A handful of phones per account: a plain map, no virtualization.
    body = (
      <View>
        {devices.map((d) => (
          <DeviceRow key={d.id} device={d} current={d.id === currentId} removing={d.id === removingId} onRemove={onRemove} />
        ))}
      </View>
    );
  }
  return (
    <BottomSheet visible title={A.devicesTitle} subtitle={A.devicesSubtitle} onClose={onClose}>
      {body}
    </BottomSheet>
  );
}
