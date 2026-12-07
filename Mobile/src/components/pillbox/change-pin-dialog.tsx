// "Ganti PIN pillbox" (OWNER): the current PIN, then the new one twice. The PINs never outlive the
// dialog: it is mounted only while open.
import { useState } from 'react';
import { Text } from 'react-native';

import { Strings } from '@/constants/strings';
import { errorMessage } from '@/lib/api/error-message';
import { DEVICE_PIN_LENGTH, DEVICE_PIN_PATTERN } from '@root/lib/devices';

import { TextField } from '../form/text-field';
import { Dialog, DialogActions, DialogHeader } from './dialog';

const P = Strings.pillboxSettings;

const digitsOnly = (value: string) => value.replace(/\D/g, '').slice(0, DEVICE_PIN_LENGTH);

function PinField({
  label,
  value,
  onChange,
  editable,
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  editable: boolean;
  error?: string | null;
}) {
  return (
    <TextField
      label={label}
      value={value}
      onChangeText={(text) => onChange(digitsOnly(text))}
      placeholder={P.pinPlaceholder}
      keyboardType="number-pad"
      secureTextEntry
      maxLength={DEVICE_PIN_LENGTH}
      editable={editable}
      error={error}
    />
  );
}

export function ChangePinDialog({
  onSubmit,
  onCancel,
}: {
  /** Resolves when the PIN was changed (the parent then closes the dialog); throws the server error. */
  onSubmit: (currentPin: string, newPin: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mismatch = repeat.length === DEVICE_PIN_LENGTH && repeat !== next;
  const valid = DEVICE_PIN_PATTERN.test(current) && DEVICE_PIN_PATTERN.test(next) && repeat === next;

  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit(current, next);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Dialog visible busy={busy} onCancel={onCancel}>
      <DialogHeader icon="key-outline" tone="warning" title={P.pinTitle} message={P.pinMessage} />
      <PinField label={P.pinCurrent} value={current} onChange={setCurrent} editable={!busy} />
      <PinField label={P.pinNew} value={next} onChange={setNext} editable={!busy} />
      <PinField label={P.pinRepeat} value={repeat} onChange={setRepeat} editable={!busy} error={mismatch ? P.pinMismatch : null} />
      {error ? (
        <Text className="text-body-sm font-semibold text-missed-fg" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <DialogActions
        tone="warning"
        confirmLabel={P.pinSave}
        cancelLabel={Strings.common.cancel}
        busy={busy}
        confirmDisabled={!valid}
        onConfirm={() => void submit()}
        onCancel={onCancel}
      />
    </Dialog>
  );
}
