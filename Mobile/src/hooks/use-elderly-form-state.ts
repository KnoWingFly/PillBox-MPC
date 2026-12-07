import { useCallback, useState } from 'react';

import type { ElderlyFormErrors, ElderlyFormField, ElderlyFormValues } from '@/lib/elderly-form';

/** Values and field errors of an elderly profile form; editing a field clears its error. */
export function useElderlyFormState(initial: ElderlyFormValues) {
  const [values, setValues] = useState<ElderlyFormValues>(initial);
  const [errors, setErrors] = useState<ElderlyFormErrors>({});

  const setField = useCallback(<K extends ElderlyFormField>(field: K, value: ElderlyFormValues[K]) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
  }, []);

  return { values, setValues, errors, setErrors, setField };
}
