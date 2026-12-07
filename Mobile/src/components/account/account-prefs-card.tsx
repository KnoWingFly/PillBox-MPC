// "Preferensi Akun": settings of the caregiver's account rather than of one elderly profile: the
// phones that receive pushes.
//
// The account also has a notification language (interface_language, PUT /api/setting), but it is
// not offered while the app itself is Indonesian only: English would only change the message of
// each notification, under an Indonesian title made by the app.
import { useState } from 'react';

import { Strings } from '@/constants/strings';
import { usePushDevices } from '@/hooks/use-push-devices';
import { failMessage } from '@/lib/api/error-message';
import type { PushTokenItem } from '@/lib/api/setting';

import { ListRow } from '../pillbox/blocks';
import type { ToastTone } from '../pillbox/helpers';
import { Card } from '../pillbox/ui';
import { PushDevicesSheet } from './push-devices-sheet';

const S = Strings.settings;
const A = Strings.account;

export function AccountPrefsCard({ onToast }: { onToast: (text: string, tone: ToastTone) => void }) {
  const push = usePushDevices();
  const [devicesOpen, setDevicesOpen] = useState(false);

  const removeDevice = async (device: PushTokenItem) => {
    try {
      await push.remove(device.id);
      onToast(A.deviceRemoved, 'success');
    } catch (err) {
      onToast(failMessage(A.deviceRemoveFailed, err), 'error');
    }
  };

  return (
    <Card>
      <ListRow
        icon="phone-portrait-outline"
        title={S.pushDevices}
        subtitle={push.devices ? S.pushDevicesCount(push.devices.length) : undefined}
        onPress={() => setDevicesOpen(true)}
      />

      {devicesOpen && (
        <PushDevicesSheet
          devices={push.devices}
          loadError={push.loadError}
          currentId={push.currentId}
          removingId={push.removingId}
          onRetry={() => void push.reload()}
          onRemove={(device) => void removeDevice(device)}
          onClose={() => setDevicesOpen(false)}
        />
      )}
    </Card>
  );
}
