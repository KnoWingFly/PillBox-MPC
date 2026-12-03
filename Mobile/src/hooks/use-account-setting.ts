// The caregiver's own account (auth server GET / PUT /api/setting): name, phone, timezone, how they
// sign in (Google, password) and the notification language.
import { useCallback, useEffect, useRef, useState } from 'react';

import { useAuth } from '@/hooks/use-auth';
import { settingApi, type Setting, type UpdateSettingInput } from '@/lib/api/setting';

export function useAccountSetting() {
  const { applyProfile } = useAuth();
  const [setting, setSetting] = useState<Setting | null>(null);
  const [loadError, setLoadError] = useState(false);
  const generation = useRef(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = useCallback((): Promise<void> => {
    const mine = ++generation.current;
    const current = () => mounted.current && mine === generation.current;
    return settingApi.get().then(
      (value) => {
        if (!current()) return;
        setSetting(value);
        setLoadError(false);
      },
      () => {
        if (current()) setLoadError(true);
      },
    );
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** Saves the changed fields; throws the server error. The shell's name follows at once. */
  const save = useCallback(
    async (input: UpdateSettingInput): Promise<Setting> => {
      const saved = await settingApi.update(input);
      generation.current += 1; // an older load still in flight must not put the old values back
      if (mounted.current) setSetting(saved);
      applyProfile(saved);
      return saved;
    },
    [applyProfile],
  );

  return { setting, loadError, reload: load, save };
}

export type AccountSetting = ReturnType<typeof useAccountSetting>;
