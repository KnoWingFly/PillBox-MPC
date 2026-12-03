import { ActivityIndicator, Text, View } from 'react-native';

import { Strings } from '@/constants/strings';
import type { Setting } from '@/lib/api/setting';
import type { SignInMethod } from '@/lib/api/token-store';
import * as tokens from '@/theme/tokens';
import type { PillboxRole } from '@root/lib/devices';

import { Avatar } from '../pillbox/blocks';
import { Button, ButtonRow, Card, LoadErrorBox } from '../pillbox/ui';

const S = Strings.settings;

/**
 * "Kelola Akun Google" belongs to a session started with Google, not to every account linked to
 * Google (signing in with Google once links it to an email account too). A session from before the
 * app recorded how it started counts as one only when the account has no password.
 */
function startedWithGoogle(method: SignInMethod | null, setting: Setting): boolean {
  if (method) return method === 'google';
  return setting.google_linked && !setting.has_password;
}

/**
 * The signed-in caregiver: name, role on the active pillbox's elderly (it follows the pillbox
 * picked on the dashboard) and email. "Edit Profil" for everyone, plus "Kelola Akun Google" after
 * a Google sign-in (password, photo and security live at Google).
 */
export function AccountCard({
  name,
  email,
  role,
  setting,
  signInMethod,
  loadError,
  onRetry,
  onEdit,
  onManageGoogle,
}: {
  name: string;
  email: string | null;
  role: PillboxRole | null;
  /** null until GET /api/setting answers (the name and email above come from the session). */
  setting: Setting | null;
  signInMethod: SignInMethod | null;
  loadError: boolean;
  onRetry: () => void;
  onEdit: () => void;
  onManageGoogle: () => void;
}) {
  return (
    <Card>
      <View className="flex-row items-center gap-3">
        <Avatar name={name} size="lg" />
        <View className="flex-1 gap-0.5">
          <Text className="text-title font-bold text-ink" numberOfLines={1}>
            {name}
          </Text>
          {role && <Text className="text-body-sm font-semibold text-primary">{Strings.shell.roles[role]}</Text>}
          {email && (
            <Text className="text-body-sm text-ink-muted" numberOfLines={1}>
              {email}
            </Text>
          )}
        </View>
      </View>
      {setting ? (
        <ButtonRow>
          <Button key="edit" label={S.editProfile} icon="create-outline" variant="secondary" size="sm" onPress={onEdit} />
          {startedWithGoogle(signInMethod, setting) && (
            <Button key="google" label={S.manageGoogle} icon="logo-google" variant="secondary" size="sm" onPress={onManageGoogle} />
          )}
        </ButtonRow>
      ) : loadError ? (
        <LoadErrorBox text={S.accountLoadError} onRetry={onRetry} />
      ) : (
        <ActivityIndicator color={tokens.colors.primary.DEFAULT} accessibilityLabel={S.accountLoading} />
      )}
    </Card>
  );
}
