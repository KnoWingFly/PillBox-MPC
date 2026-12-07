import Constants from 'expo-constants';
import { useState, type ReactNode } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';

import { AppConfig } from '@/config';
import { Strings } from '@/constants/strings';
import { useAccountSetting } from '@/hooks/use-account-setting';
import { useAuth } from '@/hooks/use-auth';
import type { DashboardInsights } from '@/hooks/use-dashboard-insights';
import type { Pillbox } from '@root/lib/devices';
import type { ElderlyDetail } from '@root/lib/insights';
import { SLOT_IDS, type DeviceStatus } from '@root/lib/types';

import { AccountCard } from '../account/account-card';
import { AccountPrefsCard } from '../account/account-prefs-card';
import { DeleteAccountDialog } from '../account/delete-account-dialog';
import { EditProfileSheet } from '../account/edit-profile-sheet';
import { CaregiversSection } from '../members/caregivers-section';
import { ProfilesWithoutPillboxCard } from '../members/profiles-without-pillbox';
import { Avatar, ListRow, SectionTitle } from './blocks';
import { ageInYears, batteryText, deviceLook, type ToastTone } from './helpers';
import { NotificationPrefsCard } from './notification-prefs-card';
import { PillboxSettingsRows } from './pillbox-settings';
import { Button, ButtonRow, Card, Divider, ScreenHeader, StatusPill } from './ui';

const S = Strings.settings;

function ElderlyCard({
  elderly,
  pillbox,
  nowMs,
  onCall,
  onSwitch,
  onAdd,
  onEdit,
  footer,
}: {
  elderly: ElderlyDetail | null;
  pillbox: Pillbox | null;
  nowMs: number;
  onCall: () => void;
  onSwitch: () => void;
  onAdd?: () => void;
  /** OWNER / ADMIN, backend mode. */
  onEdit?: () => void;
  /** Lower part of the card, below a divider (the OWNER's caregivers). */
  footer?: ReactNode;
}) {
  const name = elderly?.fullName ?? pillbox?.elderlyName ?? null;
  const age = ageInYears(elderly?.birthDate ?? null, nowMs);
  return (
    <Card>
      {name ? (
        <View className="flex-row items-center gap-3">
          <Avatar name={name} size="lg" online={pillbox?.online ?? false} />
          <View className="flex-1 gap-0.5">
            <Text className="text-title font-bold text-ink">{name}</Text>
            {pillbox && <Text className="text-body-sm text-ink-muted">{S.dispenserLine(pillbox.name)}</Text>}
          </View>
          {age !== null && <StatusPill label={Strings.shell.ageYears(age)} tone="neutral" />}
        </View>
      ) : (
        <Text className="text-body text-ink-muted">{S.noElderly}</Text>
      )}
      {elderly?.contactPhone && (
        <ListRow icon="call-outline" tone="missed" title={S.callElder} subtitle={elderly.contactPhone} onPress={onCall} />
      )}
      <ButtonRow>
        {onEdit && <Button key="edit" label={S.editElderly} icon="create-outline" variant="secondary" size="sm" onPress={onEdit} />}
        <Button key="switch" label={S.switchProfile} icon="swap-horizontal" variant="secondary" size="sm" onPress={onSwitch} />
        {onAdd && <Button key="add" label={S.addElderly} icon="person-add-outline" variant="secondary" size="sm" onPress={onAdd} />}
      </ButtonRow>
      {footer}
    </Card>
  );
}

function DeviceCard({
  device,
  now,
  onOpen,
  onAdd,
  settings,
}: {
  device: DeviceStatus | null;
  now: number;
  onOpen: () => void;
  onAdd?: () => void;
  /** Volume, timezone and PIN rows of the active pillbox (each starts with a divider). */
  settings: ReactNode;
}) {
  const look = device ? deviceLook(device, now) : null;
  const open = device?.openSlots ?? [];
  return (
    <Card>
      {device && look && (
        <ListRow
          icon="cube"
          tone={look.tone}
          title={device.deviceName}
          subtitle={`${batteryText(device.batteryPercent)} · ${device.online ? device.wifiLabel : Strings.device.noNetwork}`}
          onPress={onOpen}
        />
      )}
      {device && <Divider />}
      {device && (
        <ListRow
          icon="scan-outline"
          tone={open.length ? 'late' : 'ontime'}
          title={S.compartments}
          subtitle={open.length ? S.compartmentsOpen(open.join(', ')) : S.compartmentsClosed(SLOT_IDS.length, SLOT_IDS.length)}
          subtitleClassName={open.length ? 'text-late-fg' : 'text-ontime-fg'}
          onPress={onOpen}
        />
      )}
      {device && settings}
      {device && onAdd && <Divider />}
      {onAdd && <ListRow icon="add-circle-outline" title={S.addDevice} subtitle={S.addDeviceText} onPress={onAdd} />}
    </Card>
  );
}

export function SettingsTab({
  now,
  pillboxNow,
  pillbox,
  elderly,
  device,
  insights,
  canEditDevice,
  onToast,
  onCallElder,
  onOpenDevice,
  onAddElderly,
  onAddDevice,
  onOpenMembers,
  onJoinWithCode,
  onOpenElderlyList,
  onEditElderly,
  onSignOut,
}: {
  now: number;
  pillboxNow: number;
  pillbox: Pillbox | null;
  elderly: ElderlyDetail | null;
  device: DeviceStatus | null;
  /** Clock, chime volume and notification preferences of the active pillbox, with their saves. */
  insights: DashboardInsights;
  /** OWNER / ADMIN of the active pillbox's elderly (always true in mock mode). */
  canEditDevice: boolean;
  onToast: (text: string, tone: ToastTone) => void;
  onCallElder: () => void;
  onOpenDevice: () => void;
  /** Omitted when profiles or pairing are unavailable (mock mode). */
  onAddElderly?: () => void;
  onAddDevice?: () => void;
  /** Omitted when the elderly profile is unknown or in mock mode. */
  onOpenMembers?: () => void;
  onJoinWithCode?: () => void;
  onOpenElderlyList?: () => void;
  /** Omitted unless the caregiver is OWNER / ADMIN of the active pillbox's elderly (backend mode). */
  onEditElderly?: () => void;
  onSignOut: () => void;
}) {
  const version = Constants.expoConfig?.version;
  const { user, signInMethod } = useAuth();
  const account = useAccountSetting();
  const setting = account.setting;
  const [profileOpen, setProfileOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const role = pillbox?.myRole ?? null;
  const elderlyId = pillbox?.elderlyId ?? elderly?.id ?? null;
  const elderlyName = elderly?.fullName ?? pillbox?.elderlyName ?? Strings.shell.elderlyFallback;

  const manageGoogle = () => {
    Linking.openURL(AppConfig.googleAccountUrl).catch(() => onToast(S.manageGoogleFailed, 'error'));
  };

  const saveProfile = async (input: Parameters<typeof account.save>[0]) => {
    await account.save(input);
    setProfileOpen(false);
    onToast(Strings.account.saved, 'success');
  };

  return (
    <ScrollView contentContainerClassName="gap-3 px-4 pb-8 pt-4">
      <ScreenHeader title={S.title} subtitle={S.subtitle} />
      <AccountCard
        name={user?.full_name ?? setting?.full_name ?? Strings.shell.caregiverFallback}
        email={user?.email ?? setting?.email ?? null}
        role={role}
        setting={setting}
        signInMethod={signInMethod}
        loadError={account.loadError}
        onRetry={() => void account.reload()}
        onEdit={() => setProfileOpen(true)}
        onManageGoogle={manageGoogle}
      />

      <SectionTitle icon="accessibility-outline" title={S.elderlyTitle} />
      <ElderlyCard
        elderly={elderly}
        pillbox={pillbox}
        nowMs={pillboxNow}
        onCall={onCallElder}
        onSwitch={onOpenDevice}
        onAdd={onAddElderly}
        onEdit={onEditElderly}
        footer={
          elderlyId && role === 'OWNER' && onOpenMembers ? (
            <CaregiversSection
              key={elderlyId}
              elderlyId={elderlyId}
              elderlyName={elderlyName}
              onToast={onToast}
              onOpenMembers={onOpenMembers}
            />
          ) : undefined
        }
      />
      {(onOpenMembers || onJoinWithCode || onOpenElderlyList) && (
        <Card>
          {/* No member count here: only the OWNER sees how many caregivers there are (card above). */}
          {onOpenMembers && <ListRow icon="people-outline" title={S.membersTitle} onPress={onOpenMembers} />}
          {onOpenElderlyList && (
            <ListRow icon="albums-outline" title={S.elderlyList} subtitle={S.elderlyListText} onPress={onOpenElderlyList} />
          )}
          {onJoinWithCode && (
            <ListRow icon="key-outline" tone="neutral" title={S.joinWithCode} subtitle={S.joinWithCodeText} onPress={onJoinWithCode} />
          )}
        </Card>
      )}
      <ProfilesWithoutPillboxCard refreshKey={pillbox?.id ?? null} />

      <SectionTitle icon="person-circle-outline" title={S.accountPrefsTitle} />
      <AccountPrefsCard onToast={onToast} />

      <SectionTitle
        icon="hardware-chip-outline"
        title={S.deviceTitle}
        right={device ? <StatusPill label={device.online ? Strings.shell.online : Strings.shell.offline} tone={device.online ? 'ontime' : 'missed'} /> : undefined}
      />
      <DeviceCard
        device={device}
        now={now}
        onOpen={onOpenDevice}
        onAdd={onAddDevice}
        settings={<PillboxSettingsRows insights={insights} canEdit={canEditDevice} isOwner={role === 'OWNER'} onToast={onToast} />}
      />

      <SectionTitle icon="notifications-outline" title={S.notifyTitle} right={<Text className="text-caption text-ink-muted">{S.notifyHint}</Text>} />
      <NotificationPrefsCard insights={insights} onToast={onToast} />

      <SectionTitle icon="help-circle-outline" title={S.aboutTitle} />
      <Card>
        <ListRow
          icon="information-circle-outline"
          tone="neutral"
          title={S.about}
          right={version ? <Text className="text-body-sm text-ink-muted">{S.version(version)}</Text> : undefined}
        />
      </Card>

      <View className="mt-2 gap-1">
        <Button label={S.signOut} icon="log-out-outline" variant="danger-soft" onPress={onSignOut} />
        {setting && (
          <Button label={S.deleteAccount} icon="trash-outline" variant="danger-ghost" size="sm" onPress={() => setDeleteOpen(true)} />
        )}
      </View>
      <View className="items-center gap-1 py-4">
        <Text className="text-body-sm font-bold text-ink">{S.footerTitle}</Text>
        <Text className="text-center text-caption text-ink-muted">{S.footerText}</Text>
      </View>

      {profileOpen && setting && <EditProfileSheet setting={setting} onSave={saveProfile} onClose={() => setProfileOpen(false)} />}
      {deleteOpen && setting && (
        <DeleteAccountDialog email={setting.email} needsPassword={setting.has_password} onCancel={() => setDeleteOpen(false)} />
      )}
    </ScrollView>
  );
}
