// Who cares for the elderly, opened from "Lihat pengasuh" on the elderly card (OWNER only).
// Each other member has a "Kelola" shortcut to the same actions as the Anggota keluarga screen.
import { memo } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { Strings } from '@/constants/strings';
import * as tokens from '@/theme/tokens';
import type { Member } from '@root/lib/members';

import { Avatar } from '../pillbox/blocks';
import { Button, EmptyState, LoadErrorBox } from '../pillbox/ui';
import { BottomSheet } from '../ui/bottom-sheet';
import { RoleBadge } from './role-badge';

const C = Strings.caregivers;
const M = Strings.members;

const CaregiverRow = memo(function CaregiverRow({
  member,
  isMe,
  onManage,
}: {
  member: Member;
  isMe: boolean;
  /** Omitted for the owner (nobody manages the owner) and for the viewer. */
  onManage?: (member: Member) => void;
}) {
  const role = Strings.shell.roles[member.role];
  return (
    <View className="min-h-[64px] flex-row items-center gap-3 py-2">
      <Avatar name={member.full_name} />
      <View className="flex-1 gap-0.5">
        <Text className="text-body font-semibold text-ink" numberOfLines={1}>
          {member.full_name}
          {isMe ? <Text className="font-normal text-ink-muted">{` · ${M.you}`}</Text> : null}
        </Text>
        <Text className="text-body-sm text-ink-muted" numberOfLines={1}>
          {C.roleLine(role, member.relationship_label)}
        </Text>
      </View>
      {onManage ? (
        <Button
          label={C.manage}
          icon="settings-outline"
          size="sm"
          variant="secondary"
          accessibilityLabel={C.manageA11y(member.full_name)}
          onPress={() => onManage(member)}
        />
      ) : (
        <RoleBadge role={member.role} />
      )}
    </View>
  );
});

export function CaregiversSheet({
  visible,
  elderlyName,
  members,
  userId,
  loadError,
  canInvite,
  onRetry,
  onManage,
  onInvite,
  onOpenMembers,
  onClose,
}: {
  visible: boolean;
  elderlyName: string;
  /** Owner first; null until the first load finishes. */
  members: Member[] | null;
  userId: string | null;
  loadError: boolean;
  canInvite: boolean;
  onRetry: () => void;
  onManage: (member: Member) => void;
  onInvite: () => void;
  onOpenMembers: () => void;
  onClose: () => void;
}) {
  let body;
  if (members === null && !loadError) {
    body = (
      <View className="items-center py-8" accessibilityLabel={C.loading}>
        <ActivityIndicator color={tokens.colors.primary.DEFAULT} size="large" />
      </View>
    );
  } else if (members === null) {
    body = <LoadErrorBox text={C.loadError} onRetry={onRetry} />;
  } else if (members.length <= 1) {
    body = <EmptyState icon="people-outline" title={C.summary(0)} text={C.emptyText} />;
  } else {
    // At most AppConfig.maxCaregiversPerElderly rows: a plain map, no virtualization.
    body = (
      <View>
        {members.map((m) => (
          <CaregiverRow
            key={m.caregiver_id}
            member={m}
            isMe={m.caregiver_id === userId}
            onManage={m.role !== 'OWNER' && m.caregiver_id !== userId ? onManage : undefined}
          />
        ))}
      </View>
    );
  }

  return (
    <BottomSheet
      visible={visible}
      title={C.sheetTitle}
      subtitle={members ? C.sheetSubtitle(elderlyName, members.length) : elderlyName}
      onClose={onClose}
      footer={
        <>
          {canInvite && <Button label={C.invite} icon="person-add-outline" onPress={onInvite} />}
          <Button label={C.openMembers} variant="ghost" size="sm" onPress={onOpenMembers} />
        </>
      }>
      {body}
    </BottomSheet>
  );
}
