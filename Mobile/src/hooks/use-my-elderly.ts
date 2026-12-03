// Every elderly profile the caregiver belongs to (GET /elderly), with or without a pillbox. Kept fresh
// by the backend's "roles" push, edits made in this app, and a slow poll for a closed socket.
import { useCallback, useEffect, useRef, useState } from 'react';

import { AppConfig } from '@/config';
import { usePolling } from '@/hooks/use-polling';
import { subscribeToRoleChanges, USE_MOCK } from '@root/lib/api';
import { listMyElderly, subscribeToElderlyChanges, type ElderlySummary } from '@root/lib/elderly';

/** `refreshKey`: reload when it changes (e.g. the active pillbox, after a pairing). */
export function useMyElderly(refreshKey?: string | null) {
  // Mock mode has no profiles (they live on the backend only): an empty list, no requests.
  const [profiles, setProfiles] = useState<ElderlySummary[] | null>(() => (USE_MOCK ? [] : null));
  const [loadError, setLoadError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // Only the newest request may apply its result (a push can overlap a pull to refresh).
  const generation = useRef(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = useCallback((): Promise<void> => {
    if (USE_MOCK) return Promise.resolve();
    const mine = ++generation.current;
    const current = () => mounted.current && mine === generation.current;
    return listMyElderly().then(
      (list) => {
        if (!current()) return;
        setProfiles(list);
        setLoadError(false);
      },
      () => {
        // Keep what was shown; the next push, poll or pull to refresh retries.
        if (current()) setLoadError(true);
      },
    );
  }, []);

  /** Pull to refresh: shows the spinner until the list is back. */
  const reload = useCallback(async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      if (mounted.current) setRefreshing(false);
    }
  }, [load]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  useEffect(() => subscribeToRoleChanges(() => void load()), [load]);
  useEffect(() => subscribeToElderlyChanges(() => void load()), [load]);
  usePolling(load, USE_MOCK ? null : AppConfig.deviceListRefreshMs);

  return { profiles, loadError, refreshing, reload };
}
