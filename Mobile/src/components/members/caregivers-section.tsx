// Lower part of the elderly card, for the OWNER only: the other caregivers as overlapping avatars
// (four, then "+N") and "Lihat pengasuh", which opens the caregivers sheet. Its "Kelola" opens the
// same member actions as the Anggota keluarga screen (change access, make owner, remove).
import { useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { Strings } from '@/constants/strings';
import { useMemberActions } from '@/hooks/use-member-actions';
import { useMembers } from '@/hooks/use-members';
import * as tokens from '@/theme/tokens';
import { canInvite } from '@root/lib/members';

import type { ToastTone } from '../pillbox/helpers';
import { ConfirmDialog } from '../pillbox/dialog';
import { Button, Divider } from '../pillbox/ui';
import { AvatarStack } from './avatar-stack';
import { CaregiversSheet } from './caregivers-sheet';
import { InviteDialog } from './invite-dialog';
import { MemberActionsDialog } from './member-actions-dialog';

const C = Strings.caregivers;
/** Names read out by the screen reader before "dan N lainnya". */
const SPOKEN_NAMES = 4;

/** The OWNER cannot leave a profile (they transfer it first), so leaving never happens from here. */
const ignoreLeft = () => undefined;

/** Mount with `key={elderlyId}`: the sheet and dialogs start closed for another elderly. */
export function CaregiversSection({
  elderlyId,
  elderlyName,
  onToast,
  onOpenMembers,
}: {
  elderlyId: string;
  elderlyName: string;
  onToast: (text: string, tone: ToastTone) => void;
  onOpenMembers: () => void;
}) {
  const { members, myRole, userId, loadError, reload } = useMembers(elderlyId);
  const actions = useMemberActions({ elderlyId, elderlyName, userId, reload, showToast: onToast, onLeft: ignoreLeft });
  const [open, setOpen] = useState(false);
  const [inviting, setInviting] = useState(false);

  const others = (members ?? []).filter((m) => m.caregiver_id !== userId);
  const people = others.map((m) => ({ id: m.caregiver_id, name: m.full_name }));
  const summary = C.summary(others.length);
  const names = others.slice(0, SPOKEN_NAMES).map((m) => m.full_name);
  if (others.length > SPOKEN_NAMES) names.push(C.moreA11y(others.length - SPOKEN_NAMES));

  let body;
  if (members === null && loadError) {
    body = <Text className="flex-1 text-body-sm text-missed-fg">{C.loadError}</Text>;
  } else if (members === null) {
    body = <ActivityIndicator color={tokens.colors.primary.DEFAULT} accessibilityLabel={C.loading} />;
  } else {
    body = (
      <View className="flex-1 flex-row items-center gap-3" accessible accessibilityLabel={C.summaryA11y(summary, names.join(', '))}>
        {people.length > 0 && <AvatarStack people={people} />}
        <Text className="flex-1 text-body-sm text-ink-muted">{summary}</Text>
      </View>
    );
  }

  return (
    <>
      <Divider />
      <View className="gap-2">
        <View className="flex-row items-center justify-between gap-3">
          <Text className="text-body font-bold text-ink" accessibilityRole="header">
            {C.sectionTitle}
          </Text>
          <Button label={C.viewAll} variant="ghost" size="sm" onPress={() => setOpen(true)} />
        </View>
        <View className="min-h-[40px] flex-row items-center">{body}</View>
      </View>

      <CaregiversSheet
        visible={open}
        elderlyName={elderlyName}
        members={members}
        userId={userId}
        loadError={loadError}
        canInvite={canInvite(myRole)}
        onRetry={() => void reload()}
        onManage={actions.select}
        onInvite={() => setInviting(true)}
        onOpenMembers={() => {
          setOpen(false);
          onOpenMembers();
        }}
        onClose={() => setOpen(false)}
      />
      <MemberActionsDialog
        member={actions.selected}
        busy={actions.busy}
        onChangeRole={(m, role) => void actions.changeRole(m, role)}
        onMakeOwner={actions.askMakeOwner}
        onRemove={actions.askRemove}
        onClose={() => actions.select(null)}
      />
      <InviteDialog
        visible={inviting}
        elderlyId={elderlyId}
        elderlyName={elderlyName}
        myRole={myRole}
        onCreated={() => void reload()}
        onClose={() => setInviting(false)}
      />
      <ConfirmDialog
        request={actions.confirm}
        busy={actions.busy}
        onConfirm={() => void actions.runConfirm()}
        onCancel={actions.closeConfirm}
      />
    </>
  );
}
