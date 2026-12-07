// "Edit Profil" of the caregiver's own account (PUT /api/setting): name, phone and timezone. Only the
// fields that changed are sent.
import { useState } from 'react';
import { Text } from 'react-native';

import { AppConfig } from '@/config';
import { Strings } from '@/constants/strings';
import { errorMessage } from '@/lib/api/error-message';
import type { Setting, UpdateSettingInput } from '@/lib/api/setting';
import { normalizeIdPhone } from '@/lib/phone';
import { timezoneChoices, timezoneLabel } from '@root/lib/schedule-time';

import { SegmentedChoice } from '../form/segmented-choice';
import { TextField } from '../form/text-field';
import { Button } from '../pillbox/ui';
import { BottomSheet } from '../ui/bottom-sheet';

const A = Strings.account;

type Errors = { name?: string; phone?: string };

/** Mount it only while open: the fields start at the saved values each time. */
export function EditProfileSheet({
  setting,
  onSave,
  onClose,
}: {
  setting: Setting;
  /** Saves and resolves when done (the parent then closes the sheet); throws the server error. */
  onSave: (input: UpdateSettingInput) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(setting.full_name);
  const [phone, setPhone] = useState(setting.phone_number ?? '');
  const [timezone, setTimezone] = useState(setting.timezone);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const zoneOptions = timezoneChoices(setting.timezone).map((tz) => ({ value: tz, label: timezoneLabel(tz) }));

  /** The changed fields, or the field errors when something is not valid. */
  const collect = (): { input: UpdateSettingInput } | { errors: Errors } => {
    const found: Errors = {};
    const trimmed = name.trim();
    if (!trimmed) found.name = A.errors.nameRequired;
    else if (trimmed.length > AppConfig.accountNameMaxLength) found.name = A.errors.nameTooLong(AppConfig.accountNameMaxLength);
    const normalized = phone.trim() ? normalizeIdPhone(phone) : null;
    if (phone.trim() && !normalized) found.phone = A.errors.phoneInvalid;
    if (found.name || found.phone) return { errors: found };

    const input: UpdateSettingInput = {};
    if (trimmed !== setting.full_name) input.full_name = trimmed;
    if (normalized !== setting.phone_number) input.phone_number = normalized;
    if (timezone !== setting.timezone) input.timezone = timezone;
    return { input };
  };

  const submit = async () => {
    if (busy) return;
    const result = collect();
    if ('errors' in result) {
      setErrors(result.errors);
      return;
    }
    if (Object.keys(result.input).length === 0) {
      onClose(); // nothing changed
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      await onSave(result.input);
    } catch (err) {
      setFailure(errorMessage(err));
      setBusy(false);
    }
  };

  const close = () => {
    if (!busy) onClose();
  };

  return (
    <BottomSheet
      visible
      title={A.editTitle}
      subtitle={A.editSubtitle}
      onClose={close}
      footer={
        <>
          <Button label={Strings.common.save} icon="checkmark" loading={busy} onPress={() => void submit()} />
          <Button label={Strings.common.cancel} variant="ghost" size="sm" disabled={busy} onPress={close} />
        </>
      }>
      <TextField
        label={A.fullName}
        required
        value={name}
        onChangeText={(text) => {
          setName(text);
          if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
        }}
        placeholder={A.fullNamePlaceholder}
        autoCapitalize="words"
        autoComplete="name"
        maxLength={AppConfig.accountNameMaxLength}
        editable={!busy}
        error={errors.name}
      />
      <TextField
        label={A.phone}
        value={phone}
        onChangeText={(text) => {
          setPhone(text);
          if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
        }}
        placeholder={A.phonePlaceholder}
        keyboardType="phone-pad"
        textContentType="telephoneNumber"
        autoComplete="tel"
        editable={!busy}
        error={errors.phone}
      />
      <SegmentedChoice label={A.timezone} options={zoneOptions} value={timezone} disabled={busy} onChange={setTimezone} />
      <Text className="-mt-2 text-caption text-ink-muted">{A.timezoneHint}</Text>
      {failure ? (
        <Text className="text-body-sm font-semibold text-missed-fg" accessibilityRole="alert">
          {failure}
        </Text>
      ) : null}
    </BottomSheet>
  );
}
