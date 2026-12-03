// Confirmation for actions that cannot be undone (delete the account, delete an elderly profile):
// the caregiver types a known value again, so one stray tap never destroys anything.
import { useState, type ReactNode } from 'react';
import { Text } from 'react-native';

import { Strings } from '@/constants/strings';

import { TextField } from '../form/text-field';
import { Dialog, DialogActions, DialogHeader } from '../pillbox/dialog';

/** Case and surrounding spaces do not matter (emails and names are compared as people read them). */
const normalize = (value: string) => value.trim().toLocaleLowerCase();

/**
 * Mount it only while open: the typed text never outlives the dialog. `children` adds fields (e.g.
 * the password); `ready` false keeps the button disabled until they are filled in.
 */
export function ConfirmByTypingDialog({
  title,
  message,
  expected,
  inputLabel,
  placeholder,
  confirmLabel,
  busy,
  error,
  ready = true,
  keyboardType,
  children,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  /** What must be typed to enable the button. */
  expected: string;
  inputLabel: string;
  placeholder?: string;
  confirmLabel: string;
  busy: boolean;
  /** The last attempt failed (shown above the buttons); null otherwise. */
  error: string | null;
  ready?: boolean;
  keyboardType?: 'default' | 'email-address';
  children?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const [typed, setTyped] = useState('');
  const matches = normalize(typed) === normalize(expected);
  return (
    <Dialog visible busy={busy} onCancel={onCancel}>
      <DialogHeader icon="warning-outline" tone="danger" title={title} message={message} />
      <TextField
        label={inputLabel}
        value={typed}
        onChangeText={setTyped}
        placeholder={placeholder}
        autoCapitalize="none"
        keyboardType={keyboardType}
        editable={!busy}
      />
      {children}
      {error ? (
        <Text className="text-body-sm font-semibold text-missed-fg" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <DialogActions
        tone="danger"
        confirmLabel={confirmLabel}
        cancelLabel={Strings.common.cancel}
        busy={busy}
        confirmDisabled={!matches || !ready}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    </Dialog>
  );
}
