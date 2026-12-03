import { useCallback, useEffect, useRef, useState } from 'react';

import { subscribeToElderlyChanges } from '@root/lib/elderly';
import {
  calibrateDeviceClock,
  changeDevicePin,
  getDeviceClock,
  getElderlyDetail,
  getNotificationPreferences,
  getTodayDoses,
  getWeekMissed,
  saveNotificationPreferences,
  setAutoSyncTimezone,
  setChimeVolume as saveChimeVolume,
  setDeviceTimezone,
  type ChimeVolume,
  type DeviceClock,
  type ElderlyDetail,
  type NotificationPreferences,
  type PreferenceToggle,
  type TodayDose,
  type WeekMissed,
} from '@root/lib/insights';
import { scheduleTimezone } from '@root/lib/schedule-time';

type Loader = 'doses' | 'week' | 'elderly' | 'clock' | 'prefs';

/**
 * Data the redesigned tabs show besides status and schedules: today's doses, the weekly missed
 * chart, the elderly profile, the pillbox clock and notification preferences. The dashboard is
 * remounted per pillbox, so this hook belongs to one pillbox. `dayMs` is "now" on the pillbox clock.
 *
 * Every load has a generation number: an answer that arrives after a newer request for the same
 * data started (or after unmount) is dropped, so a slow old response never overwrites a newer one.
 */
export function useDashboardInsights(dayMs: number, enabled: boolean) {
  const [todayDoses, setTodayDoses] = useState<TodayDose[] | null>(null);
  const [dosesError, setDosesError] = useState(false);
  const [week, setWeek] = useState<WeekMissed | null>(null);
  const [weekError, setWeekError] = useState(false);
  const [elderly, setElderly] = useState<ElderlyDetail | null>(null);
  const [clock, setClock] = useState<DeviceClock | null>(null);
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [prefsError, setPrefsError] = useState(false);
  // Notification preferences change on screen at once and are saved behind it (savePreferences).
  // `prefsShown` is what the switches show, `prefsSaved` the server's last answer, `prefsFlush` the
  // save loop while it runs.
  const prefsShown = useRef<NotificationPreferences | null>(null);
  const prefsSaved = useRef<NotificationPreferences | null>(null);
  const prefsFlush = useRef<Promise<boolean> | null>(null);
  // Read inside callbacks without re-creating them each tick of the pillbox clock.
  const dayRef = useRef(dayMs);
  useEffect(() => {
    dayRef.current = dayMs;
  }, [dayMs]);

  const generations = useRef<Record<Loader, number>>({ doses: 0, week: 0, elderly: 0, clock: 0, prefs: 0 });
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  /** Runs `load`; `apply` only if this is still the newest request of its kind. */
  const track = useCallback(<T,>(kind: Loader, load: () => Promise<T>, apply: (value: T) => void, fail: () => void) => {
    const generation = ++generations.current[kind];
    const current = () => mounted.current && generation === generations.current[kind];
    load().then(
      (value) => {
        if (current()) apply(value);
      },
      () => {
        if (current()) fail();
      },
    );
  }, []);

  // Timezone the shown doses were computed in; the clock load may learn a different one.
  const dosesTz = useRef<string | null>(null);

  const refreshDoses = useCallback(() => {
    dosesTz.current = scheduleTimezone();
    track(
      'doses',
      () => getTodayDoses(dayRef.current),
      (doses) => {
        setTodayDoses(doses);
        setDosesError(false);
      },
      () => setDosesError(true),
    );
    track(
      'week',
      () => getWeekMissed(dayRef.current),
      (value) => {
        setWeek(value);
        setWeekError(false);
      },
      () => setWeekError(true),
    );
  }, [track]);

  const refreshClock = useCallback(() => {
    track(
      'clock',
      getDeviceClock,
      (value) => {
        setClock(value);
        // The pillbox is not in the timezone the doses were computed in: compute them again.
        if (dosesTz.current !== null && dosesTz.current !== scheduleTimezone()) refreshDoses();
      },
      () => undefined,
    );
  }, [track, refreshDoses]);

  const showPrefs = useCallback((value: NotificationPreferences) => {
    prefsShown.current = value;
    if (mounted.current) setPrefs(value);
  }, []);

  const refreshPrefs = useCallback(() => {
    track(
      'prefs',
      getNotificationPreferences,
      (value) => {
        prefsSaved.current = value;
        setPrefsError(false);
        // A save is running: the switches hold changes this answer does not know about yet.
        if (!prefsFlush.current) showPrefs(value);
      },
      () => setPrefsError(true),
    );
  }, [track, showPrefs]);

  const refreshElderly = useCallback(() => {
    track('elderly', getElderlyDetail, setElderly, () => undefined);
  }, [track]);

  const refreshAll = useCallback(() => {
    refreshDoses();
    refreshClock();
    refreshElderly();
    refreshPrefs();
  }, [refreshDoses, refreshClock, refreshElderly, refreshPrefs]);

  useEffect(() => {
    if (enabled) refreshAll();
  }, [enabled, refreshAll]);

  // The profile was edited on its own screen ("Edit Profil Lansia"): show the new name, age, phone.
  useEffect(() => {
    if (!enabled) return;
    return subscribeToElderlyChanges(refreshElderly);
  }, [enabled, refreshElderly]);

  /**
   * Sends what the switches show until the server has it. The PUT replaces the whole object, so two
   * requests never overlap: changes made while one runs go out together in the next, and only the
   * newest state is sent.
   */
  const flushPrefs = async (): Promise<boolean> => {
    for (;;) {
      const wanted = prefsShown.current;
      if (!wanted) return false;
      try {
        const saved = await saveNotificationPreferences(wanted);
        prefsSaved.current = saved;
        if (prefsShown.current === wanted) {
          showPrefs(saved);
          return true;
        }
      } catch {
        if (prefsShown.current === wanted) {
          // Nothing newer to send: back to what the server has.
          if (prefsSaved.current) showPrefs(prefsSaved.current);
          return false;
        }
      }
      // Changed again while the request ran: the next one carries this change too.
    }
  };

  /**
   * Shows the changed preferences at once and saves them behind the screen; nothing is locked
   * meanwhile. Resolves false when saving failed: the switches are back at the saved values then.
   */
  const savePreferences = (change: (current: NotificationPreferences) => NotificationPreferences): Promise<boolean> => {
    const current = prefsShown.current;
    if (!current) return Promise.resolve(false);
    generations.current.prefs += 1; // a load still in flight must not put the old values back
    showPrefs(change(current));
    prefsFlush.current ??= flushPrefs().finally(() => {
      prefsFlush.current = null;
      generations.current.prefs += 1; // a load sent while saving may predate the last save
    });
    return prefsFlush.current;
  };

  const togglePreference = (key: PreferenceToggle, value: boolean): Promise<boolean> =>
    savePreferences((current) => ({ ...current, [key]: value }));

  /** Optimistic change of the clock card's values; restores them when the request fails. */
  const changeClock = async (patch: Partial<DeviceClock>, request: () => Promise<void>): Promise<boolean> => {
    if (!clock) return false;
    const before = clock;
    setClock({ ...clock, ...patch });
    try {
      await request();
      return true;
    } catch {
      setClock(before);
      return false;
    }
  };

  const setAutoSync = (value: boolean) => changeClock({ autoSyncTimezone: value }, () => setAutoSyncTimezone(value));

  const setChimeVolume = (level: ChimeVolume) => changeClock({ chimeVolume: level }, () => saveChimeVolume(level));

  /** Manual timezone (turns automatic sync off). The reload moves "today" and dose times to it. */
  const setTimezone = async (timezone: string): Promise<boolean> => {
    const saved = await changeClock({ timezone, autoSyncTimezone: false }, () => setDeviceTimezone(timezone));
    if (saved) refreshClock();
    return saved;
  };

  const calibrate = async (pin: string) => {
    await calibrateDeviceClock(pin);
    refreshClock();
  };

  /** Throws the backend error (CURRENT_PIN_INCORRECT, TOO_MANY_ATTEMPTS, ...) for the dialog to show. */
  const changePin = (currentPin: string, newPin: string) => changeDevicePin(currentPin, newPin);

  return {
    todayDoses,
    dosesError,
    week,
    weekError,
    elderly,
    clock,
    prefs,
    prefsError,
    refreshDoses,
    refreshPrefs,
    refreshAll,
    togglePreference,
    savePreferences,
    setAutoSync,
    setChimeVolume,
    setTimezone,
    calibrate,
    changePin,
  };
}

export type DashboardInsights = ReturnType<typeof useDashboardInsights>;
