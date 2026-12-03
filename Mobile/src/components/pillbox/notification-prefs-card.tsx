// "Notifikasi & Peringatan Dosis" in Pengaturan: what this caregiver is told about the active
// elderly (GET / PUT /elderly/{id}/notification-preferences). Every change shows at once and is
// saved behind the screen (useDashboardInsights.savePreferences); a failed save puts it back.
//
// The preferences also hold a WhatsApp channel and number, but the backend only stores them and
// sends nothing over WhatsApp yet, so they are not offered: a caregiver would rely on alerts that
// never arrive.
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { Strings } from '@/constants/strings';
import type { DashboardInsights } from '@/hooks/use-dashboard-insights';
import * as tokens from '@/theme/tokens';
import { OFFLINE_ALERT_MINUTES, type PreferenceToggle } from '@root/lib/insights';

import { OptionSheet } from '../ui/option-sheet';
import { ListRow, SwitchRow } from './blocks';
import type { ToastTone } from './helpers';
import { Card, Divider, LoadErrorBox } from './ui';

const S = Strings.settings;
const P = Strings.pillboxSettings;
const PREFERENCE_KEYS: PreferenceToggle[] = ['notify_on_missed', 'notify_on_taken', 'notify_on_device_offline', 'notify_on_low_battery'];
/** The backend refuses to turn missed-dose alerts off (MISSED_NOTIFICATION_CANNOT_BE_DISABLED). */
const ALWAYS_ON: PreferenceToggle = 'notify_on_missed';

function offlineOptions(current: number) {
  const minutes: number[] = [...OFFLINE_ALERT_MINUTES];
  if (!minutes.includes(current)) minutes.push(current);
  return minutes.sort((a, b) => a - b).map((value) => ({ value, label: S.minutes(value) }));
}

export function NotificationPrefsCard({
  insights,
  onToast,
}: {
  insights: Pick<DashboardInsights, 'prefs' | 'prefsError' | 'togglePreference' | 'savePreferences' | 'refreshPrefs'>;
  onToast: (text: string, tone: ToastTone) => void;
}) {
  const { prefs, prefsError } = insights;
  const [offlineOpen, setOfflineOpen] = useState(false);

  const report = (saved: boolean) => {
    if (!saved) onToast(S.prefsFailed, 'error');
  };

  if (prefs === null) {
    return (
      <Card>
        {prefsError ? (
          <LoadErrorBox text={S.prefsLoadError} onRetry={insights.refreshPrefs} />
        ) : (
          <ActivityIndicator color={tokens.colors.primary.DEFAULT} accessibilityLabel={S.prefsLoading} />
        )}
      </Card>
    );
  }

  return (
    <Card>
      <SwitchRow
        title={S.pushChannel.title}
        text={S.pushChannel.text}
        value={prefs.channels.push}
        onChange={(push) =>
          void insights.savePreferences((current) => ({ ...current, channels: { ...current.channels, push } })).then(report)
        }
      />
      <Divider />
      {PREFERENCE_KEYS.map((key) => (
        <SwitchRow
          key={key}
          title={S.prefs[key].title}
          text={key === ALWAYS_ON ? S.missedAlwaysOn : S.prefs[key].text}
          value={prefs[key]}
          disabled={key === ALWAYS_ON}
          onChange={(value) => void insights.togglePreference(key, value).then(report)}
        />
      ))}
      {prefs.notify_on_device_offline && (
        <ListRow
          icon="time-outline"
          title={S.offlineAfter}
          subtitle={S.minutes(prefs.device_offline_after_minutes)}
          onPress={() => setOfflineOpen(true)}
        />
      )}

      {offlineOpen && (
        <OptionSheet
          title={P.offlineTitle}
          subtitle={P.offlineSubtitle}
          options={offlineOptions(prefs.device_offline_after_minutes)}
          value={prefs.device_offline_after_minutes}
          onSave={(minutes) => {
            setOfflineOpen(false);
            void insights.savePreferences((current) => ({ ...current, device_offline_after_minutes: minutes })).then(report);
          }}
          onClose={() => setOfflineOpen(false)}
        />
      )}
    </Card>
  );
}
