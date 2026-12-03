// Settings of the active pillbox in Pengaturan: chime volume and timezone (OWNER / ADMIN), and the PIN
// (OWNER). A row the caregiver may not change is not shown at all, its value neither.
import { useState } from 'react';

import { Strings } from '@/constants/strings';
import type { DashboardInsights } from '@/hooks/use-dashboard-insights';
import { CHIME_VOLUMES, type ChimeVolume } from '@root/lib/insights';
import { timezoneChoices, timezoneLabel } from '@root/lib/schedule-time';

import { OptionSheet } from '../ui/option-sheet';
import { ListRow } from './blocks';
import { ChangePinDialog } from './change-pin-dialog';
import type { ToastTone } from './helpers';
import { Divider } from './ui';

const S = Strings.settings;
const P = Strings.pillboxSettings;

const VOLUME_OPTIONS = CHIME_VOLUMES.map((value) => ({ value, label: P.volumes[value], description: P.volumeHints[value] }));

function timezoneOptions(current: string) {
  return timezoneChoices(current).map((tz) => ({
    value: tz,
    label: `${timezoneLabel(tz)} · ${tz}`,
    description: P.timezoneHints[tz],
  }));
}

/** Rows for the pillbox card; each starts with a divider, so they follow the rows above them. Nothing for a PEMANTAU. */
export function PillboxSettingsRows({
  insights,
  canEdit,
  isOwner,
  onToast,
}: {
  insights: Pick<DashboardInsights, 'clock' | 'setChimeVolume' | 'setTimezone' | 'changePin'>;
  /** OWNER / ADMIN: volume and timezone. */
  canEdit: boolean;
  /** OWNER: the PIN. */
  isOwner: boolean;
  onToast: (text: string, tone: ToastTone) => void;
}) {
  const { clock } = insights;
  const [open, setOpen] = useState<'volume' | 'timezone' | 'pin' | null>(null);
  const [saving, setSaving] = useState(false);

  /** Runs one of the clock card's optimistic saves, then closes the sheet or reports the failure. */
  const save = async (request: () => Promise<boolean>, saved: string, failed: string) => {
    setSaving(true);
    const ok = await request();
    setSaving(false);
    if (ok) {
      setOpen(null);
      onToast(saved, 'success');
    } else {
      onToast(failed, 'error');
    }
  };

  const changePin = async (currentPin: string, newPin: string) => {
    await insights.changePin(currentPin, newPin);
    setOpen(null);
    onToast(P.pinChanged, 'success');
  };

  if (!canEdit && !isOwner) return null;

  return (
    <>
      {canEdit && (
        <>
          <Divider />
          <ListRow
            icon="volume-high-outline"
            title={S.volume}
            subtitle={clock ? P.volumes[clock.chimeVolume] : undefined}
            onPress={clock ? () => setOpen('volume') : undefined}
          />
          <Divider />
          <ListRow
            icon="globe-outline"
            title={S.timezone}
            subtitle={clock ? S.timezoneLine(timezoneLabel(clock.timezone), clock.autoSyncTimezone) : undefined}
            onPress={clock ? () => setOpen('timezone') : undefined}
          />
        </>
      )}
      {isOwner && (
        <>
          <Divider />
          <ListRow icon="key-outline" title={S.changePin} subtitle={S.changePinText} onPress={() => setOpen('pin')} />
        </>
      )}

      {open === 'volume' && canEdit && clock && (
        <OptionSheet
          title={P.volumeTitle}
          subtitle={P.volumeSubtitle}
          options={VOLUME_OPTIONS}
          value={clock.chimeVolume}
          busy={saving}
          onSave={(level: ChimeVolume) =>
            void save(() => insights.setChimeVolume(level), P.volumeSaved(P.volumes[level]), P.volumeFailed)
          }
          onClose={() => setOpen(null)}
        />
      )}
      {open === 'timezone' && canEdit && clock && (
        <OptionSheet
          title={P.timezoneTitle}
          subtitle={P.timezoneSubtitle}
          options={timezoneOptions(clock.timezone)}
          value={clock.timezone}
          busy={saving}
          onSave={(tz) => void save(() => insights.setTimezone(tz), P.timezoneSaved(timezoneLabel(tz)), P.timezoneFailed)}
          onClose={() => setOpen(null)}
        />
      )}
      {open === 'pin' && isOwner && <ChangePinDialog onSubmit={changePin} onCancel={() => setOpen(null)} />}
    </>
  );
}
