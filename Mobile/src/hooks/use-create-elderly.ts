import { useCallback, useRef, useState } from 'react';

import { Strings } from '@/constants/strings';
import { useElderlyFormState } from '@/hooks/use-elderly-form-state';
import {
  EMPTY_ELDERLY_FORM,
  serverFormErrors,
  toElderlyIn,
  validateElderlyForm,
  type ElderlySaveMode,
} from '@/lib/elderly-form';
import { createElderly, type ElderlyCreated } from '@root/lib/elderly';

export type SaveResult =
  | { ok: true; elderly: ElderlyCreated }
  /** `message` is for a toast; field problems are already in `errors`. */
  | { ok: false; message: string };

/** Form state and submit for "Tambah Profil Lansia". One request at a time (double taps are ignored). */
export function useCreateElderly() {
  const { values, errors, setErrors, setField } = useElderlyFormState(EMPTY_ELDERLY_FORM);
  const [submitting, setSubmitting] = useState<ElderlySaveMode | null>(null);
  // A ref, not state: two taps in the same frame both see the old state.
  const inFlight = useRef(false);

  const save = useCallback(
    async (mode: ElderlySaveMode): Promise<SaveResult | null> => {
      if (inFlight.current) return null;
      const found = validateElderlyForm(values, mode);
      setErrors(found);
      if (Object.keys(found).length) return { ok: false, message: Strings.elderlyForm.fixErrors };

      inFlight.current = true;
      setSubmitting(mode);
      try {
        return { ok: true, elderly: await createElderly(toElderlyIn(values)) };
      } catch (err) {
        const mapped = serverFormErrors(err);
        if (Object.keys(mapped).length) {
          setErrors(mapped);
          return { ok: false, message: Strings.elderlyForm.fixErrors };
        }
        return { ok: false, message: Strings.elderlyForm.saveFailed };
      } finally {
        inFlight.current = false;
        setSubmitting(null);
      }
    },
    [values, setErrors],
  );

  return { values, errors, setField, save, submitting };
}
