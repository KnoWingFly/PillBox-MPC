// "Hapus Akun": the caregiver types their email again. An account with a password also re-enters it
// (the auth server requires it); a Google-only account sends the confirm word instead.
import { useState } from 'react';

import { Strings } from '@/constants/strings';
import { useAuth } from '@/hooks/use-auth';
import { errorMessage } from '@/lib/api/error-message';
import { DELETE_ACCOUNT_CONFIRM } from '@/lib/api/setting';

import { TextField } from '../form/text-field';
import { ConfirmByTypingDialog } from '../ui/confirm-by-typing-dialog';

const A = Strings.account;

/** Mount it only while open. On success the session ends and the app returns to Masuk. */
export function DeleteAccountDialog({
  email,
  needsPassword,
  onCancel,
}: {
  email: string;
  needsPassword: boolean;
  onCancel: () => void;
}) {
  const { deleteAccount } = useAuth();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await deleteAccount(needsPassword ? { password } : { confirm: DELETE_ACCOUNT_CONFIRM });
      // Signed out: this whole screen unmounts, so no state is touched after this point.
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <ConfirmByTypingDialog
      title={A.deleteTitle}
      message={A.deleteMessage}
      expected={email}
      inputLabel={A.deleteTypeLabel(email)}
      placeholder={A.deleteTypePlaceholder}
      keyboardType="email-address"
      confirmLabel={A.deleteConfirm}
      busy={busy}
      error={error}
      ready={!needsPassword || password.length > 0}
      onConfirm={() => void confirm()}
      onCancel={onCancel}>
      {needsPassword && (
        <TextField
          label={A.deletePassword}
          value={password}
          onChangeText={setPassword}
          placeholder={A.deletePasswordPlaceholder}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
          editable={!busy}
        />
      )}
    </ConfirmByTypingDialog>
  );
}
