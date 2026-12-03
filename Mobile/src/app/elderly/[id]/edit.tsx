import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ElderlyIdentitySection } from '@/components/elderly/elderly-identity-section';
import { ListRow } from '@/components/pillbox/blocks';
import { makeToast, Toast, type ToastData } from '@/components/pillbox/toast';
import { Button, Card, EmptyState, LoadErrorBox } from '@/components/pillbox/ui';
import { BackHeader } from '@/components/ui/back-header';
import { ConfirmByTypingDialog } from '@/components/ui/confirm-by-typing-dialog';
import { Strings } from '@/constants/strings';
import { useEditElderly } from '@/hooks/use-edit-elderly';
import * as tokens from '@/theme/tokens';

const E = Strings.elderlyEdit;

/**
 * "Edit Profil Lansia": OWNER and ADMIN change the profile; the OWNER can also delete it, after
 * typing the elderly's name. A PEMANTAU only gets a link to the members screen.
 */
export default function EditElderlyScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const edit = useEditElderly(id);
  const [toast, setToast] = useState<ToastData | null>(null);
  // Saved or deleted: stay until the toast has been read, then go back. A ref keeps onToastDone
  // stable (Toast restarts its animation when onDone changes).
  const leavingRef = useRef(false);
  const [leaving, setLeaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const profile = edit.profile;

  const goBack = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  const onToastDone = useCallback(
    (toastId: number) => {
      setToast((current) => (current?.id === toastId ? null : current));
      if (leavingRef.current) goBack();
    },
    [goBack],
  );

  const leaveWith = (text: string) => {
    leavingRef.current = true;
    setLeaving(true);
    setToast(makeToast(text, 'success'));
  };

  const save = async () => {
    const result = await edit.save();
    if (!result) return;
    if (result.ok) leaveWith(E.saved);
    else setToast(makeToast(result.message, 'error'));
  };

  const remove = async () => {
    const name = profile?.full_name ?? '';
    setDeleteError(null);
    const result = await edit.remove();
    if (!result) return;
    if (result.ok) {
      setDeleteOpen(false);
      leaveWith(E.deleted(name));
    } else {
      setDeleteError(result.message);
    }
  };

  const openMembers = () => {
    if (!profile) return;
    router.push({ pathname: '/elderly/[id]/members', params: { id: profile.id, name: profile.full_name } });
  };

  let body;
  if (edit.gone) {
    body = (
      <View className="flex-1 justify-center gap-2 p-4">
        <EmptyState icon="person-remove-outline" title={E.goneTitle} text={E.goneText} />
        <Button label={Strings.common.back} onPress={goBack} />
      </View>
    );
  } else if (!profile && edit.loadError) {
    body = (
      <View className="p-4">
        <LoadErrorBox text={E.loadError} onRetry={() => void edit.reload()} />
      </View>
    );
  } else if (!profile) {
    body = (
      <View className="flex-1 items-center justify-center" accessibilityLabel={E.loading}>
        <ActivityIndicator color={tokens.colors.primary.DEFAULT} size="large" />
      </View>
    );
  } else {
    const isOwner = profile.my_role === 'OWNER';
    const readOnly = profile.my_role === 'PEMANTAU';
    const busy = edit.saving || edit.deleting || leaving;
    body = (
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
        <ScrollView
          contentContainerClassName="w-full max-w-[720px] gap-4 self-center px-4 pb-8 pt-4"
          keyboardShouldPersistTaps="handled">
          {readOnly ? (
            <EmptyState icon="eye-outline" title={E.readOnlyTitle} text={E.readOnlyText} />
          ) : (
            <>
              <Text className="text-body-sm text-ink-muted">{E.intro}</Text>
              <ElderlyIdentitySection values={edit.values} errors={edit.errors} onChange={edit.setField} required={false} />
            </>
          )}
          <Card>
            <ListRow icon="people-outline" title={E.members} subtitle={E.membersText} onPress={openMembers} />
          </Card>
          {!readOnly && (
            <Button label={E.save} icon="save-outline" onPress={() => void save()} loading={edit.saving} disabled={!edit.dirty || busy} />
          )}
          {isOwner && (
            <Card title={E.dangerTitle} subtitle={E.dangerText} icon="trash-outline" tone="missed">
              <Button
                label={E.delete}
                icon="trash-outline"
                variant="danger-soft"
                disabled={busy}
                onPress={() => {
                  setDeleteError(null);
                  setDeleteOpen(true);
                }}
              />
            </Card>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['top', 'left', 'right', 'bottom']}>
      <BackHeader title={E.title} onBack={goBack} />
      {body}
      {deleteOpen && profile && (
        <ConfirmByTypingDialog
          title={E.deleteTitle(profile.full_name)}
          message={E.deleteMessage}
          expected={profile.full_name}
          inputLabel={E.deleteTypeLabel(profile.full_name)}
          placeholder={E.deleteTypePlaceholder}
          confirmLabel={E.deleteConfirm}
          busy={edit.deleting}
          error={deleteError}
          onConfirm={() => void remove()}
          onCancel={() => setDeleteOpen(false)}
        />
      )}
      {toast && <Toast key={toast.id} toast={toast} onDone={onToastDone} />}
    </SafeAreaView>
  );
}
