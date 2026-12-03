// "Edit Profil Lansia": loads one profile, edits it (PUT, OWNER / ADMIN) or deletes it (OWNER).
import { useCallback, useEffect, useRef, useState } from 'react';

import { Strings } from '@/constants/strings';
import { useElderlyFormState } from '@/hooks/use-elderly-form-state';
import { errorMessage } from '@/lib/api/error-message';
import {
  EMPTY_ELDERLY_FORM,
  formValuesFromProfile,
  sameFormValues,
  serverFormErrors,
  toElderlyUpdate,
  validateElderlyForm,
} from '@/lib/elderly-form';
import { BackendError } from '@root/lib/api';
import { deleteElderly, getElderlyProfile, updateElderly, type ElderlyProfile } from '@root/lib/elderly';

const S = Strings.elderlyEdit;

/** Outcome of a save or delete; `message` is for a toast (field problems are already in `errors`). */
export type EditResult = { ok: true } | { ok: false; message: string };

/** Edits only need the name; birth date, gender and phone are checked when filled in. */
const EDIT_MODE = 'draft';

export function useEditElderly(elderlyId: string) {
  const { values, setValues, errors, setErrors, setField } = useElderlyFormState(EMPTY_ELDERLY_FORM);
  const [profile, setProfile] = useState<ElderlyProfile | null>(null);
  const [loadError, setLoadError] = useState(false);
  /** 404: the profile was deleted, or the caller is not a member (anymore). */
  const [gone, setGone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // A ref, not state: two taps in the same frame both see the old state.
  const inFlight = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = useCallback((): Promise<void> => {
    return getElderlyProfile(elderlyId).then(
      (loaded) => {
        if (!mounted.current) return;
        setProfile(loaded);
        setValues(formValuesFromProfile(loaded));
        setLoadError(false);
      },
      (err: unknown) => {
        if (!mounted.current) return;
        if (err instanceof BackendError && err.status === 404) setGone(true);
        else setLoadError(true);
      },
    );
  }, [elderlyId, setValues]);

  useEffect(() => {
    void load();
  }, [load]);

  const dirty = profile !== null && !sameFormValues(values, formValuesFromProfile(profile));

  const save = useCallback(async (): Promise<EditResult | null> => {
    if (!profile || inFlight.current) return null;
    const found = validateElderlyForm(values, EDIT_MODE);
    setErrors(found);
    if (Object.keys(found).length) return { ok: false, message: Strings.elderlyForm.fixErrors };

    inFlight.current = true;
    setSaving(true);
    try {
      const saved = await updateElderly(elderlyId, toElderlyUpdate(values, profile));
      if (mounted.current) {
        setProfile(saved);
        setValues(formValuesFromProfile(saved));
      }
      return { ok: true };
    } catch (err) {
      const mapped = serverFormErrors(err);
      if (Object.keys(mapped).length) {
        setErrors(mapped);
        return { ok: false, message: Strings.elderlyForm.fixErrors };
      }
      return { ok: false, message: errorMessage(err, { NETWORK_ERROR: S.saveFailed }) };
    } finally {
      inFlight.current = false;
      if (mounted.current) setSaving(false);
    }
  }, [elderlyId, profile, values, setErrors, setValues]);

  const remove = useCallback(async (): Promise<EditResult | null> => {
    if (inFlight.current) return null;
    inFlight.current = true;
    setDeleting(true);
    try {
      await deleteElderly(elderlyId);
      return { ok: true };
    } catch (err) {
      return { ok: false, message: errorMessage(err) };
    } finally {
      inFlight.current = false;
      if (mounted.current) setDeleting(false);
    }
  }, [elderlyId]);

  return { profile, loadError, gone, reload: load, values, errors, setField, dirty, save, saving, remove, deleting };
}
