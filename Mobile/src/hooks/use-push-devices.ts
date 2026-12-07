// Phones that receive push notifications for this account (GET / DELETE /api/setting/push-tokens).
import { useCallback, useEffect, useRef, useState } from 'react';

import { settingApi, type PushTokenItem } from '@/lib/api/setting';
import { tokenStore } from '@/lib/api/token-store';

export function usePushDevices() {
  const [devices, setDevices] = useState<PushTokenItem[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  /** This phone's own registration (it is removed by signing out, not from the list). */
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = useCallback((): Promise<void> => {
    return Promise.all([settingApi.listPushTokens(), tokenStore.getPushTokenId()]).then(
      ([list, mine]) => {
        if (!mounted.current) return;
        setDevices(list);
        setCurrentId(mine);
        setLoadError(false);
      },
      () => {
        if (mounted.current) setLoadError(true);
      },
    );
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** Throws the server error; the row stays until the server agrees. */
  const remove = useCallback(async (id: string): Promise<void> => {
    setRemovingId(id);
    try {
      await settingApi.deletePushToken(id);
      if (mounted.current) setDevices((prev) => prev?.filter((d) => d.id !== id) ?? prev);
    } finally {
      if (mounted.current) setRemovingId(null);
    }
  }, []);

  return { devices, loadError, currentId, removingId, reload: load, remove };
}

export type PushDevices = ReturnType<typeof usePushDevices>;
