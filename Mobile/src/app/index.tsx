// Caregiver dashboard for the Smart Pillbox (test harness).
// Data comes from lib/api.ts: the FastAPI backend when EXPO_PUBLIC_PILLBOX_API_URL is set, else mock data.
//
// One screen with four sections (Beranda, Jadwal, Notifikasi, Perangkat) swapped by a bottom tab
// bar. State lives here so the sections share it (e.g. an unsaved schedule survives a tab switch).

import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Linking, Modal, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppConfig } from '@/config';
import { JoinCodeDialog } from '@/components/members/join-code-dialog';
import { ProfilesWithoutPillboxCard } from '@/components/members/profiles-without-pillbox';
import { ConnectPillboxScreen } from '@/components/pillbox/connect-card';
import { TopBar } from '@/components/pillbox/blocks';
import { PillboxListCard, RenamePillboxDialog } from '@/components/pillbox/device-list';
import { DeviceTab } from '@/components/pillbox/device-tab';
import { deviceLook, isDraftDirty, isSlotActive, notificationLook, pillboxNow, type ToastTone } from '@/components/pillbox/helpers';
import { HomeTab } from '@/components/pillbox/home-tab';
import { NotificationsTab, type DoseActionBusy } from '@/components/pillbox/notifications-tab';
import { ConfirmDialog, type ConfirmRequest } from '@/components/pillbox/dialog';
import { PinPrompt } from '@/components/pillbox/pin-prompt';
import { ScheduleSyncedSheet } from '@/components/pillbox/schedule-synced-sheet';
import { ServerBanner } from '@/components/pillbox/server-banner';
import { ScheduleTab } from '@/components/pillbox/schedule-tab';
import { SettingsTab } from '@/components/pillbox/settings-tab';
import { BackHeader } from '@/components/ui/back-header';
import { TabBar, type TabKey } from '@/components/pillbox/tab-bar';
import { makeToast, Toast, type ToastData } from '@/components/pillbox/toast';
import { Button, LoadErrorBox } from '@/components/pillbox/ui';
import * as tokens from '@/theme/tokens';
import { useAuth } from '@/hooks/use-auth';
import { useBackendHealth } from '@/hooks/use-backend-health';
import { useDashboardInsights } from '@/hooks/use-dashboard-insights';
import { Strings } from '@/constants/strings';
import { useNotificationFeed } from '@/hooks/use-notification-feed';
import { usePillboxAlarm } from '@/hooks/use-pillbox-alarm';
import { usePolling } from '@/hooks/use-polling';
import { useToast } from '@/hooks/use-toast';
import { failMessage } from '@/lib/api/error-message';
import { perfLog, perfLoginStep } from '@/lib/perf';
import { DevicesProvider, useDevices } from '@root/context/devices-context';
import * as api from '@root/lib/api';
import { canEdit, type ConnectPillboxResult, type Pillbox } from '@root/lib/devices';
import type { AcceptedInvitation } from '@root/lib/members';
import { DEFAULT_RANGE_PRESET, presetRange } from '@root/lib/calendar-days';
import { NOTIFICATION_DELETE_SUPPORTED, NOTIFICATION_DELETE_VISIBLE } from '@root/lib/notifications';
import { findAllConflicts, timezoneLabel } from '@root/lib/schedule-time';
import type {
  AdherenceSummary,
  AppNotification,
  DeviceStatus,
  DoseEventType,
  NotificationAction,
  Slot,
  SlotId,
} from '@root/lib/types';

/** The active pillbox no longer exists for this account (unpaired here or by another caregiver). */
function pillboxGone(err: unknown): boolean {
  return err instanceof api.BackendError && (err.code === 'NO_DEVICE' || err.status === 404 || err.status === 403);
}

const D = Strings.dashboard;

const TAB_KEYS: readonly TabKey[] = ['home', 'schedule', 'notifications', 'device', 'settings'];
const isTabKey = (value: string | undefined): value is TabKey => TAB_KEYS.includes(value as TabKey);

/** Lookups ConnectPillboxScreen needs from the account's list (no extra request). */
function pairingLookups(devices: ReturnType<typeof useDevices>) {
  return {
    myDeviceIds: devices.all.map((p) => p.id),
    findExisting: (code: string) => {
      const found = devices.all.find((p) => p.code === code);
      return found ? { id: found.id, name: found.name, hidden: devices.hidden.some((h) => h.id === found.id) } : null;
    },
  };
}

/**
 * After pairing or joining: the new pillbox becomes active, which remounts the dashboard, so the
 * result toast is handed over through `onCarry`. `showToast` reports a list reload that failed.
 */
function useConnectedHandler(onCarry: (carry: Carry) => void, showToast: (text: string, tone: ToastTone) => void) {
  const devices = useDevices();
  return async (result: ConnectPillboxResult) => {
    const linked = result.joined ? D.joined : D.paired;
    const message = result.online === false ? makeToast(D.linkedOffline(linked), 'warning') : makeToast(linked, 'success');
    api.resubscribeRealtime();
    onCarry({ tab: 'home', toast: message });
    try {
      await devices.added(result.deviceId);
    } catch {
      showToast(D.linkedReloadList, 'warning');
    }
  };
}

/**
 * After joining an elderly profile with an invitation code: follow it live, reload the pillbox list
 * and open the profile's members screen, which says "joined". It works even when the profile has no
 * pillbox yet (the dashboard alone would show nothing new).
 */
function useJoinedHandler() {
  const devices = useDevices();
  const router = useRouter();
  return (result: AcceptedInvitation, elderlyName: string) => {
    api.resubscribeRealtime();
    void devices.refresh();
    router.push({
      pathname: '/elderly/[id]/members',
      params: { id: result.elderly_id, name: elderlyName, joined: '1' },
    });
  };
}

/** What survives the remount when the active pillbox changes (the dashboard is keyed by it). */
type Carry = { tab?: TabKey; toast?: ToastData };

export default function PillboxScreen() {
  return (
    <DevicesProvider>
      <PillboxGate />
    </DevicesProvider>
  );
}

/**
 * Waits for the pillbox list, then mounts the dashboard keyed by the active pillbox: switching
 * pillboxes remounts it, so every tab, poll and in-flight request belongs to one pillbox only.
 */
function PillboxGate() {
  const devices = useDevices();
  // `/?tab=schedule&at=<ms>` opens a tab; `at` makes the same tab requested twice count as two
  // requests. `device=<id>` first makes that pillbox active (a tapped push, a profile's schedule
  // page); `pair=1` opens "Tambah pillbox".
  const params = useLocalSearchParams<{ tab?: string; at?: string; device?: string; pair?: string }>();
  const requestedTab = isTabKey(params.tab) ? params.tab : null;
  const tabRequest = requestedTab ? { tab: requestedTab, id: params.at ?? requestedTab } : null;
  const pairRequest = params.pair ? { id: params.at ?? params.pair } : null;
  const [carriedTab, setCarriedTab] = useState<TabKey>(requestedTab ?? 'home');
  // A pillbox asked for through the route, applied once per request once the list is known. The
  // dashboard remounts for the new pillbox, so the requested tab is carried over first.
  const deviceKey = params.device && devices.pillboxes ? `${params.device}:${params.at ?? ''}` : null;
  const [seenDeviceKey, setSeenDeviceKey] = useState<string | null>(null);
  if (deviceKey && deviceKey !== seenDeviceKey) {
    setSeenDeviceKey(deviceKey);
    if (requestedTab) setCarriedTab(requestedTab);
  }
  const requestedDevice = seenDeviceKey ? params.device : undefined;
  const selectDevice = devices.select;
  useEffect(() => {
    if (requestedDevice) selectDevice(requestedDevice);
  }, [requestedDevice, seenDeviceKey, selectDevice]);
  // Toasts that must outlive a remount (e.g. "dihapus" after removing the active pillbox) live here.
  const [carriedToast, setCarriedToast] = useState<ToastData | null>(null);
  const hideCarried = useCallback((id: number) => {
    setCarriedToast((current) => (current?.id === id ? null : current));
  }, []);
  const carry = useCallback((next: Carry) => {
    if (next.tab) setCarriedTab(next.tab);
    if (next.toast) setCarriedToast(next.toast);
  }, []);
  if (devices.pillboxes === null) {
    return (
      <SafeAreaView style={{ flex: 1 }} className="items-center justify-center gap-4 bg-canvas px-6">
        {devices.loadError ? <ListLoadError onRetry={() => void devices.refresh()} /> : <ActivityIndicator color={tokens.colors.primary.DEFAULT} />}
      </SafeAreaView>
    );
  }
  // Backend mode without a selected pillbox: only the pairing screen mounts, so no feed, poll or
  // socket runs for a dashboard that has nothing to show.
  const needsPairing = !api.USE_MOCK && devices.active === null;
  return (
    <>
      {needsPairing ? (
        <NeedsPairingScreen onCarry={carry} />
      ) : (
        <PillboxDashboard
          key={devices.active?.id ?? 'none'}
          initialTab={carriedTab}
          tabRequest={tabRequest}
          pairRequest={pairRequest}
          onCarry={carry}
        />
      )}
      {carriedToast && <Toast key={carriedToast.id} toast={carriedToast} onDone={hideCarried} />}
    </>
  );
}

/**
 * The pillbox list could not be loaded and none is saved on this phone (first sign-in while the
 * server is unreachable). The list poll keeps retrying; signing out stays possible.
 */
function ListLoadError({ onRetry }: { onRetry: () => void }) {
  const { signOut } = useAuth();
  const confirm = useConfirmDialog();
  return (
    <View className="w-full max-w-md gap-3">
      <LoadErrorBox text={`${D.listLoadError}${__DEV__ ? D.devServer(api.BASE_URL) : ''}`} onRetry={onRetry} />
      <Button label={D.signOutConfirm} icon="log-out-outline" variant="ghost" onPress={() => confirm.ask(signOutRequest(signOut))} />
      {confirm.dialog}
    </View>
  );
}

/** One "Are you sure?" dialog for a full-screen state: `ask` opens it, `dialog` renders it. */
function useConfirmDialog() {
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (!request || busy) return;
    setBusy(true);
    try {
      await request.onConfirm();
    } finally {
      setBusy(false);
      setRequest(null);
    }
  };
  return {
    ask: setRequest,
    dialog: <ConfirmDialog request={request} busy={busy} onConfirm={() => void run()} onCancel={() => setRequest(null)} />,
  };
}

/** Full-screen "Belum ada pillbox": pair or join one, or sign out. */
function NeedsPairingScreen({ onCarry }: { onCarry: (carry: Carry) => void }) {
  const devices = useDevices();
  const { signOut } = useAuth();
  const { showToast, toastNode } = useToast();
  const confirm = useConfirmDialog();
  const handleConnected = useConnectedHandler(onCarry, showToast);
  const handleJoined = useJoinedHandler();
  const [joinOpen, setJoinOpen] = useState(false);
  const { myDeviceIds, findExisting } = pairingLookups(devices);

  return (
    <View className="flex-1 bg-canvas">
      <StatusBar style="dark" />
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'left', 'right', 'bottom']}>
        <ConnectPillboxScreen
          onConnected={(r) => void handleConnected(r)}
          findExisting={findExisting}
          myDeviceIds={myDeviceIds}
          onUnhide={() => void devices.unhideAll()}
          hiddenCount={devices.hidden.length}
          onSignOut={() => confirm.ask(signOutRequest(signOut))}
          onJoinWithCode={api.USE_MOCK ? undefined : () => setJoinOpen(true)}
          extra={<ProfilesWithoutPillboxCard />}
        />
      </SafeAreaView>
      <JoinCodeDialog
        visible={joinOpen}
        onJoined={(result, elderlyName) => {
          setJoinOpen(false);
          handleJoined(result, elderlyName);
        }}
        onClose={() => setJoinOpen(false)}
      />
      {confirm.dialog}
      {toastNode}
    </View>
  );
}

function signOutRequest(signOut: () => Promise<void>): ConfirmRequest {
  return {
    title: D.signOutTitle,
    message: D.signOutMessage,
    confirmLabel: D.signOutConfirm,
    tone: 'danger',
    icon: 'log-out-outline',
    onConfirm: signOut,
  };
}

function PillboxDashboard({
  initialTab,
  tabRequest,
  pairRequest,
  onCarry,
}: {
  initialTab: TabKey;
  /** A tab asked for through the route (see PillboxGate); applied once per request id. */
  tabRequest: { tab: TabKey; id: string } | null;
  /** "Tambah pillbox" asked for through the route; opened once per request id. */
  pairRequest: { id: string } | null;
  onCarry: (carry: Carry) => void;
}) {
  const devices = useDevices();
  const [tab, setTab] = useState<TabKey>(initialTab);
  const [seenTabRequest, setSeenTabRequest] = useState(tabRequest?.id ?? null);
  if (tabRequest && tabRequest.id !== seenTabRequest) {
    setSeenTabRequest(tabRequest.id);
    setTab(tabRequest.tab);
  }
  const [now, setNow] = useState(() => Date.now());
  const [toast, setToast] = useState<ToastData | null>(null);

  const [device, setDevice] = useState<DeviceStatus | null>(null);
  const [connectionBusy, setConnectionBusy] = useState(false);
  // Status and schedule load independently: one failing leaves the other (and every tab) usable.
  const [deviceError, setDeviceError] = useState(false);
  const [scheduleError, setScheduleError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [seenPairRequest, setSeenPairRequest] = useState<string | null>(null);
  if (pairRequest && pairRequest.id !== seenPairRequest) {
    setSeenPairRequest(pairRequest.id);
    if (!api.USE_MOCK) setAddOpen(true);
  }
  const [renameTarget, setRenameTarget] = useState<Pillbox | null>(null);

  const [savedSlots, setSavedSlots] = useState<Slot[]>([]);
  const [draftSlots, setDraftSlots] = useState<Slot[]>([]);
  const [selectedSlotId, setSelectedSlotId] = useState<SlotId | null>(null);
  const [saving, setSaving] = useState(false);
  /** Schedule just saved to an online pillbox: shown in the success sheet. */
  const [syncedSlots, setSyncedSlots] = useState<Slot[] | null>(null);
  const [testing, setTesting] = useState(false);
  const pillboxAlarm = usePillboxAlarm();

  const [alarmBusyId, setAlarmBusyId] = useState<string | null>(null);
  const [doseActionBusy, setDoseActionBusy] = useState<DoseActionBusy>(null);
  // Missed-dose notification waiting for the device PIN ("Buka bilik sekarang").
  const [releaseTarget, setReleaseTarget] = useState<AppNotification | null>(null);
  // "Are you sure?" dialog (Alert.alert does nothing on web).
  const { user, signOut } = useAuth();
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  // Synchronous guard: a double tap reaches runConfirm twice before confirmBusy re-renders.
  const confirmRunning = useRef(false);
  const [adherence, setAdherence] = useState<AdherenceSummary | null>(null);
  // Every request the dashboard makes reports here; the banner shows while the server is unreachable.
  const health = useBackendHealth();
  const trackHealth = health.track;

  const router = useRouter();
  // Today's doses, weekly chart, elderly profile, clock and preferences; days follow the pillbox clock.
  const insights = useDashboardInsights(pillboxNow(device, now), true);
  const [joinOpen, setJoinOpen] = useState(false);
  const handleJoined = useJoinedHandler();
  const membersElderlyId = api.USE_MOCK ? null : (devices.active?.elderlyId ?? insights.elderly?.id ?? null);
  const openMembers = () => {
    if (!membersElderlyId) return;
    router.push({
      pathname: '/elderly/[id]/members',
      params: { id: membersElderlyId, name: insights.elderly?.fullName ?? devices.active?.elderlyName ?? '' },
    });
  };
  const refreshDoses = insights.refreshDoses;
  const [remindBusy, setRemindBusy] = useState(false);
  const [calibrateOpen, setCalibrateOpen] = useState(false);
  const [calibrateBusy, setCalibrateBusy] = useState(false);

  const [simSlotId, setSimSlotId] = useState<SlotId | null>(null);
  const [minutesLate, setMinutesLate] = useState(25);
  const [simBusy, setSimBusy] = useState<DoseEventType | null>(null);
  const [seeding, setSeeding] = useState(false);

  const adherenceGen = useRef(0);
  const refreshAdherence = useCallback(() => {
    const generation = ++adherenceGen.current;
    trackHealth(api.getAdherenceSummary())
      .then((summary) => {
        if (generation === adherenceGen.current) setAdherence(summary);
      })
      .catch(() => undefined); // the card keeps its last value; health shows an outage
  }, [trackHealth]);

  // Several dose notifications in a burst (a backlog after reconnecting) refetch once, not per item.
  const doseRefreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshAfterDoseEvent = useCallback(() => {
    if (doseRefreshTimer.current) clearTimeout(doseRefreshTimer.current);
    doseRefreshTimer.current = setTimeout(() => {
      doseRefreshTimer.current = null;
      refreshAdherence();
      refreshDoses();
    }, AppConfig.insightRefetchDebounceMs);
  }, [refreshAdherence, refreshDoses]);
  useEffect(
    () => () => {
      if (doseRefreshTimer.current) clearTimeout(doseRefreshTimer.current);
    },
    [],
  );

  // New notifications trigger the banner; dose events also change adherence.
  const handleArrive = useCallback(
    (n: AppNotification) => {
      perfLog('iot_to_app', 'shown_on_screen', { notification_id: n.id });
      setToast(makeToast(n.slotId ? D.arrived(n.title, n.slotId) : n.title, notificationLook(n).toast));
      setNow(Date.now());
      if (n.type !== 'system') refreshAfterDoseEvent();
    },
    [refreshAfterDoseEvent],
  );
  // Opens on "Hari Ini & Kemarin"; the hook shows every date instead when those two days are empty.
  const feed = useNotificationFeed({
    onArrive: handleArrive,
    initialRange: () => presetRange(DEFAULT_RANGE_PRESET, Date.now()),
  });

  const showToast = (text: string, tone: ToastTone) => setToast(makeToast(text, tone));
  const hideToast = useCallback((id: number) => {
    setToast((current) => (current?.id === id ? null : current));
  }, []);

  // Status answers can arrive out of order (a slow poll after a push): only the newest is applied.
  const statusGen = useRef(0);

  /** Fetches the pillbox status and its schedule side by side; one failing does not drop the other. */
  const fetchDashboard = async () => {
    const generation = ++statusGen.current;
    const [status, slots] = await Promise.allSettled([
      trackHealth(api.getDeviceStatus()),
      trackHealth(api.getSchedules()),
    ]);
    return { generation, status, slots };
  };

  /**
   * Applies a fetch. Returns the first failure that still needs reporting (undefined when both
   * loaded, or when the pillbox is gone and the list is being reloaded instead).
   */
  const applyDashboard = ({ generation, status, slots }: Awaited<ReturnType<typeof fetchDashboard>>, keepDraft: boolean): unknown => {
    const failure = status.status === 'rejected' ? status.reason : slots.status === 'rejected' ? slots.reason : undefined;
    if (failure !== undefined && pillboxGone(failure)) {
      void devices.refresh(); // unpaired elsewhere (or by another caregiver): reload the list
      return undefined;
    }
    if (status.status === 'fulfilled') {
      if (generation === statusGen.current) setDevice(status.value);
      setDeviceError(false);
    } else setDeviceError(true);
    if (slots.status === 'fulfilled') {
      setSavedSlots(slots.value);
      if (!keepDraft) setDraftSlots(slots.value);
      setScheduleError(false);
    } else setScheduleError(true);
    return failure;
  };

  const loadDashboard = async (keepDraft: boolean) => applyDashboard(await fetchDashboard(), keepDraft);

  // Initial load from the data layer. Pairing or switching pillboxes remounts the dashboard instead.
  useEffect(() => {
    let cancelled = false;
    void fetchDashboard().then((result) => {
      if (cancelled) return;
      const err = applyDashboard(result, false);
      if (err === undefined) perfLoginStep('first_screen_data_loaded');
      // An unreachable server is already explained by the banner.
      else if (!api.isServerUnreachable(err)) setToast(makeToast(failMessage(D.deviceLoadFailed, err), 'error'));
    });
    refreshAdherence();
    return () => {
      cancelled = true;
    };
    // Runs once per mount (the dashboard is keyed by pillbox). `devices` is read only on failure;
    // re-running on its changes would refetch on every list poll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The server answers again after an outage (e.g. the app was opened offline from the saved
  // pillbox list): reload whatever failed meanwhile, keeping an unsaved schedule draft.
  const wasUnreachable = useRef(false);
  useEffect(() => {
    const recovered = wasUnreachable.current && !health.unreachable;
    wasUnreachable.current = health.unreachable;
    if (recovered && (deviceError || scheduleError)) void fetchDashboard().then((result) => applyDashboard(result, true));
    // Reacts to the health flag only; the error flags are read at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [health.unreachable]);

  // Backend mode: online/offline, battery and last sync change on the device side. The backend
  // pushes them when they change; this poll is the fallback (slow while the socket is live, paused
  // in the background).
  const refreshStatus = useCallback(() => {
    const generation = ++statusGen.current;
    return trackHealth(api.getDeviceStatus()).then(
      (status) => {
        if (generation === statusGen.current) setDevice(status);
      },
      (err: unknown) => {
        if (pillboxGone(err)) void devices.refresh();
      },
    );
    // `devices.refresh` is stable; `devices` itself changes on every list poll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackHealth, devices.refresh]);
  usePolling(refreshStatus, api.USE_MOCK ? null : AppConfig.deviceStatusPollMs, {
    slowWhen: api.isRealtimeLive,
    slowIntervalMs: api.REALTIME_FALLBACK_POLL_MS,
  });

  useEffect(() => {
    if (api.USE_MOCK) return;
    // Stock changes on the pillbox (refill, a sachet taken) arrive with the same heartbeat as the
    // status, but are not part of the pushed status: fetch them on each push. Only the stock field
    // is touched, so unsaved schedule edits survive. One request at a time.
    let stockInFlight = false;
    const refreshStock = () => {
      if (stockInFlight) return;
      stockInFlight = true;
      api
        .getStock()
        .then((stock) => {
          const apply = (slots: Slot[]) => slots.map((s) => (stock[s.id] === undefined ? s : { ...s, stock: stock[s.id]! }));
          setSavedSlots(apply);
          setDraftSlots(apply);
        })
        .catch(() => undefined)
        .finally(() => {
          stockInFlight = false;
        });
    };
    // Pushed values are applied directly (and win over any poll still in flight); without them, refetch.
    const unsubscribe = api.subscribeToDeviceChanges((status) => {
      if (status) {
        statusGen.current += 1;
        setDevice((prev) => (prev ? { ...prev, ...status } : prev));
      } else void refreshStatus();
      refreshStock();
    });
    return unsubscribe;
  }, [refreshStatus]);

  // Keeps relative times ("5 menit lalu") and the pillbox day fresh. Deliberately slow: the clock
  // card in the PillBox tab ticks every second on its own, so the whole dashboard does not re-render.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), AppConfig.dashboardTickMs);
    return () => clearInterval(timer);
  }, []);

  // Android back: Jadwal returns to PillBox, other tabs to Beranda, before leaving the app.
  useEffect(() => {
    if (tab === 'home') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setTab(tab === 'schedule' ? 'device' : 'home');
      return true;
    });
    return () => sub.remove();
  }, [tab]);

  const firstActiveSlot = savedSlots.find((s) => isSlotActive(s));
  const effectiveSimSlot =
    simSlotId && isSlotActive(savedSlots.find((s) => s.id === simSlotId)) ? simSlotId : (firstActiveSlot?.id ?? null);
  const draftDirty = isDraftDirty(draftSlots, savedSlots);
  // OWNER / ADMIN of the active pillbox's elderly. PEMANTAU sees the schedule, the pillbox settings
  // and the elderly profile read-only (the backend refuses their writes anyway).
  const canEditActive = api.USE_MOCK || canEdit(devices.active?.myRole ?? null);
  // While the server is unreachable the pillbox state is unknown, not "missed": the banner says so.
  const deviceTone = health.unreachable ? null : device ? deviceLook(device, now).tone : deviceError ? 'missed' : null;
  const scheduleTzLabel = timezoneLabel(insights.clock?.timezone ?? AppConfig.fallbackTimezone);
  // Time of day as the pillbox sees it: doses are due and missed by this clock, not the phone's.
  const pillboxNowMs = pillboxNow(device, now);

  const openTab = (next: TabKey) => {
    setTab(next);
    if (next === 'home') {
      setNow(Date.now());
    }
  };

  /** Reloads device status + schedules (retry, pull to refresh). `keepDraft` leaves unsaved edits alone. */
  const finishConnect = useConnectedHandler(onCarry, showToast);
  const handleConnected = async (result: ConnectPillboxResult) => {
    setAddOpen(false);
    await finishConnect(result);
  };

  /** Switches the active pillbox; an unsaved schedule draft would be lost, so ask first. */
  const handleSelectPillbox = (pillbox: Pillbox) => {
    const go = () => {
      onCarry({ tab, toast: makeToast(D.showing(pillbox.name), 'info') });
      devices.select(pillbox.id);
    };
    if (!draftDirty) return go();
    setConfirmRequest({
      title: D.switchTitle,
      message: D.switchMessage,
      confirmLabel: D.switchConfirm,
      cancelLabel: D.switchCancel,
      tone: 'warning',
      icon: 'swap-horizontal',
      onConfirm: go,
    });
  };

  const handleRenamePillbox = async (name: string) => {
    const target = renameTarget;
    if (!target) return;
    const ok = await devices.rename(target.id, name);
    setRenameTarget(null);
    if (ok) {
      showToast(D.renamed, 'success');
      if (target.id === devices.active?.id) setDevice((prev) => (prev ? { ...prev, deviceName: name } : prev));
    } else showToast(D.renameFailed, 'error');
  };

  const handleRemovePillbox = (pillbox: Pillbox) => {
    setConfirmRequest({
      title: D.removeTitle(pillbox.name),
      message: D.removeMessage(pillbox.code, pillbox.elderlyName),
      confirmLabel: D.removeConfirm,
      tone: 'danger',
      icon: 'trash-outline',
      onConfirm: async () => {
        const wasActive = pillbox.id === devices.active?.id;
        // Removing the active pillbox remounts the dashboard: the result toast is handed over.
        if (wasActive) onCarry({ tab: 'device' });
        const result = await devices.remove(pillbox);
        const message = !result
          ? makeToast(D.removeFailed(pillbox.name), 'error')
          : result.notificationsFailed !== 0
            ? makeToast(D.removedPartly(pillbox.name), 'warning')
            : makeToast(D.removed(pillbox.name), 'success');
        if (wasActive && result) onCarry({ tab: 'device', toast: message });
        else setToast(message);
      },
    });
  };

  const handleHidePillbox = (pillbox: Pillbox) => {
    setConfirmRequest({
      title: D.hideTitle(pillbox.name),
      message: D.hideMessage(pillbox.myRole === 'ADMIN'),
      confirmLabel: D.hideConfirm,
      tone: 'warning',
      icon: 'eye-off-outline',
      onConfirm: async () => {
        if (pillbox.id === devices.active?.id) onCarry({ tab: 'device', toast: makeToast(D.hidden(pillbox.name), 'info') });
        if (!(await devices.hide(pillbox.id))) showToast(D.hideFailed, 'error');
      },
    });
  };

  const { myDeviceIds, findExisting } = pairingLookups(devices);

  const handleRefresh = async () => {
    setRefreshing(true);
    setNow(Date.now());
    refreshAdherence();
    insights.refreshAll();
    // An unsaved schedule draft is never thrown away by a refresh.
    await Promise.allSettled([feed.refresh(), loadDashboard(draftDirty), devices.refresh()]);
    setRefreshing(false);
  };

  const handleRetryDashboard = () => {
    setDeviceError(false);
    setScheduleError(false);
    void loadDashboard(draftDirty);
  };

  const handleToggleConnection = async () => {
    if (!device) return;
    setConnectionBusy(true);
    try {
      setDevice(await api.setDeviceConnection(!device.online));
    } catch {
      showToast(D.connectionToggleFailed, 'error');
    } finally {
      setConnectionBusy(false);
    }
  };

  const handleSimulate = async (type: DoseEventType) => {
    if (!effectiveSimSlot) return;
    setSimBusy(type);
    try {
      // The resulting notification arrives through the feed subscription.
      await api.simulateDoseEvent({ slotId: effectiveSimSlot, type, minutesLate });
    } catch {
      showToast(D.simulateFailed, 'error');
    } finally {
      setSimBusy(null);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await api.seedMockHistory(api.MOCK_SEED_COUNT);
      await feed.refresh();
      refreshAdherence();
      insights.refreshDoses();
      showToast(D.seeded(api.MOCK_SEED_COUNT), 'success');
    } catch {
      showToast(D.seedFailed, 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleMarkAllRead = () => {
    feed.markAllRead();
  };

  const markRead = (id: string) => {
    feed.markRead(id);
  };

  const handleDelete = async (n: AppNotification) => {
    if (!(await feed.remove(n.id))) showToast(D.deleteFailed, 'error');
  };

  const runConfirm = async () => {
    if (!confirmRequest || confirmRunning.current) return;
    confirmRunning.current = true;
    setConfirmBusy(true);
    try {
      await confirmRequest.onConfirm();
    } catch (err) {
      // onConfirm handlers report their own failures; this catches the ones that throw anyway.
      showToast(failMessage(D.actionFailed, err), 'error');
    } finally {
      confirmRunning.current = false;
      setConfirmBusy(false);
      setConfirmRequest(null);
    }
  };

  const handleSignOut = () => setConfirmRequest(signOutRequest(signOut));

  const handleClearAll = () => {
    setConfirmRequest({
      title: D.clearAllTitle,
      message: D.clearAllMessage(devices.active?.name ?? null),
      confirmLabel: D.clearAllConfirm,
      tone: 'danger',
      icon: 'trash-outline',
      onConfirm: async () => {
        if (await feed.clearAll()) showToast(D.clearedAll, 'success');
        else showToast(D.deleteFailed, 'error');
      },
    });
  };

  /** The elderly's own number; null hides every "call" action (nothing else is ever dialed). */
  const elderPhone = insights.elderly?.contactPhone ?? null;
  const callElder = async () => {
    if (!elderPhone) return;
    try {
      await Linking.openURL(`tel:${elderPhone}`);
    } catch {
      showToast(D.callFailed, 'error');
    }
  };

  const handleCall = async (n: AppNotification) => {
    markRead(n.id);
    await callElder();
  };

  /** Rings the pillbox (optionally at one compartment). Resolves false when the command failed. */
  const ringAlarm = async (slotId: SlotId | null) => {
    try {
      await api.triggerAlarm(slotId);
      pillboxAlarm.started(AppConfig.alarmDurationSeconds);
      showToast(D.alarmRung(device?.deviceName ?? devices.active?.name ?? Strings.connect.nicknameDefault), 'success');
    } catch (err) {
      showToast(failMessage(D.alarmFailed, err), 'error');
    }
  };

  const handleAlarm = async (n: AppNotification) => {
    markRead(n.id);
    setAlarmBusyId(n.id);
    await ringAlarm(n.slotId);
    setAlarmBusyId(null);
  };

  const handleRemind = async (slotId: SlotId) => {
    setRemindBusy(true);
    await ringAlarm(slotId);
    setRemindBusy(false);
  };

  const handleCalibrate = async (pin: string) => {
    setCalibrateBusy(true);
    try {
      await insights.calibrate(pin);
      setCalibrateOpen(false);
      showToast(Strings.device.calibrated, 'success');
    } catch (err) {
      const wrongPin = err instanceof api.BackendError && err.code === 'DEVICE_PIN_INCORRECT';
      if (!wrongPin) setCalibrateOpen(false);
      showToast(wrongPin ? Strings.device.pinIncorrect : failMessage(Strings.device.calibrateFailed, err), 'error');
    } finally {
      setCalibrateBusy(false);
    }
  };

  const handleAutoSync = async (value: boolean) => {
    if (!(await insights.setAutoSync(value))) showToast(Strings.device.autoSyncFailed, 'error');
  };

  /** A late-dose action changed the dose: refresh what shows it. */
  const afterDoseAction = () => {
    void feed.refresh();
    refreshAdherence();
    insights.refreshDoses();
  };

  const confirmTaken = async (n: AppNotification) => {
    setDoseActionBusy({ id: n.id, action: 'CONFIRM_TAKEN' });
    try {
      await api.confirmDoseTaken(n.id);
      showToast(D.confirmedTaken, 'success');
      afterDoseAction();
    } catch (err) {
      showToast(failMessage(D.confirmTakenFailed, err), 'error');
    } finally {
      setDoseActionBusy(null);
    }
  };

  const handleDoseAction = (n: AppNotification, action: NotificationAction) => {
    markRead(n.id);
    if (action === 'LATE_RELEASE') {
      setReleaseTarget(n);
      return;
    }
    setConfirmRequest({
      title: D.takenTitle,
      message: D.takenMessage,
      confirmLabel: D.takenConfirm,
      tone: 'success',
      icon: 'checkmark-done-outline',
      onConfirm: () => confirmTaken(n),
    });
  };

  const handleRelease = async (pin: string) => {
    const n = releaseTarget;
    if (!n) return;
    setDoseActionBusy({ id: n.id, action: 'LATE_RELEASE' });
    try {
      const { releaseUntil } = await api.releaseMissedDose(n.id, pin);
      setReleaseTarget(null);
      const until = releaseUntil.slice(11, 16); // "HH:MM" of the pillbox's own local time (device timezone)
      showToast(D.released(n.slotId ?? '', until), 'success');
    } catch (err) {
      const wrongPin = err instanceof api.BackendError && err.code === 'DEVICE_PIN_INCORRECT';
      if (!wrongPin) setReleaseTarget(null);
      showToast(wrongPin ? Strings.device.pinIncorrect : failMessage(D.releaseFailed, err), 'error');
    } finally {
      setDoseActionBusy(null);
    }
  };

  const handleChangeSlot = (id: SlotId, patch: Partial<Slot>) => {
    setDraftSlots((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const handleDiscard = () => {
    setConfirmRequest({
      title: D.discardTitle,
      message: D.discardMessage,
      confirmLabel: D.discardConfirm,
      cancelLabel: D.discardCancel,
      tone: 'danger',
      icon: 'arrow-undo-outline',
      onConfirm: () => setDraftSlots(savedSlots),
    });
  };

  const handleStopAlarm = async () => {
    try {
      await pillboxAlarm.stop();
      showToast(Strings.alarm.stopped, 'success');
    } catch (err) {
      showToast(failMessage(Strings.alarm.stopFailed, err), 'error');
    }
  };
  const alarmControl = { ringing: pillboxAlarm.ringing, stopping: pillboxAlarm.stopping, onStop: handleStopAlarm };

  const handleTestSlot = async (id: SlotId) => {
    setTesting(true);
    try {
      await api.triggerTestSlot(id);
      pillboxAlarm.started(AppConfig.testAlarmDurationSeconds);
      showToast(D.testSent(id), 'success');
    } catch (err) {
      showToast(failMessage(D.testFailed, err), 'error');
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    // The button is disabled on conflicts; re-check in case state changed in between.
    if (!canEditActive || saving) return;
    if (findAllConflicts(draftSlots).size > 0) {
      showToast(D.saveConflicts, 'error');
      return;
    }
    setSaving(true);
    try {
      const saved = await api.saveSchedule(draftSlots);
      setSavedSlots(saved);
      setDraftSlots(saved);
      // The sheet waits for the pillbox to report the new config_version as applied (or says it
      // is waiting, e.g. while the pillbox is offline): "saved" is not "on the pillbox".
      setSyncedSlots(saved);
    } catch (err) {
      showToast(failMessage(D.saveFailed, err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View className="flex-1 bg-canvas">
      <StatusBar style="dark" />
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'left', 'right']}>
          <>
            <TopBar userName={user?.full_name ?? Strings.shell.caregiverFallback} online={!health.unreachable} />
            {health.unreachable && <ServerBanner onRetry={() => void handleRefresh()} retrying={refreshing} />}
            {tab === 'schedule' && <BackHeader title={Strings.tabs.backToDevice} onBack={() => openTab('device')} />}
            <View className="flex-1">
              {tab === 'home' && (
                <HomeTab
                  now={now}
                  pillboxNow={pillboxNowMs}
                  userName={user?.full_name ?? null}
                  pillbox={devices.active}
                  device={device}
                  deviceLoadError={deviceError}
                  onRetryDevice={handleRetryDashboard}
                  adherence={adherence}
                  insights={insights}
                  unreadCount={feed.unreadCount}
                  remindBusy={remindBusy}
                  alarm={alarmControl}
                  refreshing={refreshing}
                  onRefresh={handleRefresh}
                  onOpenTab={openTab}
                  onAddElderly={api.USE_MOCK ? undefined : () => router.push('/elderly/new')}
                  onCall={elderPhone ? () => void callElder() : undefined}
                  onRemind={(slotId) => void handleRemind(slotId)}
                />
              )}
              {tab === 'schedule' && (
                <ScheduleTab
                  draft={draftSlots}
                  saved={savedSlots}
                  selectedId={selectedSlotId}
                  onSelect={(id) => setSelectedSlotId((current) => (current === id ? null : id))}
                  onChangeSlot={handleChangeSlot}
                  loadError={scheduleError}
                  onRetry={handleRetryDashboard}
                  now={pillboxNowMs}
                  timezoneLabel={scheduleTzLabel}
                  canEdit={canEditActive}
                  testing={testing}
                  alarm={alarmControl}
                  onTest={handleTestSlot}
                  saving={saving}
                  onSave={handleSave}
                  onDiscard={handleDiscard}
                />
              )}
              {tab === 'notifications' && (
                <NotificationsTab
                  feed={feed}
                  canDelete={NOTIFICATION_DELETE_SUPPORTED && NOTIFICATION_DELETE_VISIBLE}
                  now={now}
                  heading={insights.elderly?.fullName ?? devices.active?.elderlyName ?? Strings.shell.elderlyFallback}
                  pillboxName={device?.deviceName ?? devices.active?.name ?? Strings.connect.nicknameDefault}
                  pillboxes={devices.pillboxes}
                  activePillbox={devices.active}
                  pillboxLoadError={devices.loadError}
                  onRetryPillboxes={() => void devices.refresh()}
                  onSelectPillbox={handleSelectPillbox}
                  slots={savedSlots}
                  timezoneLabel={scheduleTzLabel}
                  alarmBusyId={alarmBusyId}
                  alarm={alarmControl}
                  actionBusy={doseActionBusy}
                  onAction={handleDoseAction}
                  refreshing={refreshing}
                  onRefresh={handleRefresh}
                  onMarkRead={markRead}
                  onMarkAllRead={handleMarkAllRead}
                  onCall={elderPhone ? handleCall : undefined}
                  onAlarm={handleAlarm}
                  onDelete={handleDelete}
                  onClearAll={handleClearAll}
                />
              )}
              {tab === 'device' && (
                <DeviceTab
                  device={device}
                  pillboxes={devices.pillboxes ?? []}
                  activeId={devices.active?.id ?? null}
                  elderlyName={insights.elderly?.fullName ?? devices.active?.elderlyName ?? null}
                  clock={insights.clock}
                  canEditDevice={canEditActive}
                  connectionBusy={connectionBusy}
                  now={now}
                  loadError={deviceError}
                  onRetry={handleRetryDashboard}
                  onToggleConnection={handleToggleConnection}
                  refreshing={refreshing}
                  onRefresh={handleRefresh}
                  onSelectPillbox={handleSelectPillbox}
                  onAdd={api.USE_MOCK ? undefined : () => setAddOpen(true)}
                  onCalibrate={() => setCalibrateOpen(true)}
                  onToggleAutoSync={(value) => void handleAutoSync(value)}
                  onOpenSchedule={() => openTab('schedule')}
                  pillboxList={
                    api.USE_MOCK ? null : (
                      <PillboxListCard
                        pillboxes={devices.pillboxes ?? []}
                        hiddenCount={devices.hidden.length}
                        activeId={devices.active?.id ?? null}
                        now={now}
                        onSelect={handleSelectPillbox}
                        onAdd={() => setAddOpen(true)}
                        onRename={setRenameTarget}
                        onRemove={handleRemovePillbox}
                        onHide={handleHidePillbox}
                        onUnhideAll={() => void devices.unhideAll()}
                      />
                    )
                  }
                  simulator={{
                    slots: savedSlots,
                    slotId: effectiveSimSlot,
                    onSelectSlot: setSimSlotId,
                    minutesLate,
                    onChangeMinutesLate: setMinutesLate,
                    busyType: simBusy,
                    onSimulate: handleSimulate,
                    seeding,
                    onSeed: handleSeed,
                  }}
                />
              )}
              {tab === 'settings' && (
                <SettingsTab
                  now={now}
                  pillboxNow={pillboxNowMs}
                  pillbox={devices.active}
                  elderly={insights.elderly}
                  device={device}
                  insights={insights}
                  canEditDevice={canEditActive}
                  onToast={showToast}
                  onCallElder={() => void callElder()}
                  onOpenDevice={() => openTab('device')}
                  onAddElderly={api.USE_MOCK ? undefined : () => router.push('/elderly/new')}
                  onAddDevice={api.USE_MOCK ? undefined : () => setAddOpen(true)}
                  onOpenMembers={membersElderlyId ? openMembers : undefined}
                  onJoinWithCode={api.USE_MOCK ? undefined : () => setJoinOpen(true)}
                  onOpenElderlyList={api.USE_MOCK ? undefined : () => router.push('/elderly')}
                  onEditElderly={
                    membersElderlyId && canEditActive
                      ? () => router.push({ pathname: '/elderly/[id]/edit', params: { id: membersElderlyId } })
                      : undefined
                  }
                  onSignOut={handleSignOut}
                />
              )}
            </View>
            <TabBar
              active={tab}
              onChange={openTab}
              badges={{
                notifications: feed.unreadCount,
                scheduleDirty: draftDirty,
                deviceTone: deviceTone === 'late' || deviceTone === 'missed' ? deviceTone : null,
              }}
            />
          </>
      </SafeAreaView>

      <PinPrompt
        visible={calibrateOpen}
        title={Strings.device.calibrateTitle}
        message={Strings.device.calibrateMessage}
        confirmLabel={Strings.device.calibrateConfirm}
        busy={calibrateBusy}
        onSubmit={(pin) => void handleCalibrate(pin)}
        onCancel={() => setCalibrateOpen(false)}
      />
      <PinPrompt
        visible={releaseTarget !== null}
        title={D.releaseTitle}
        message={D.releaseMessage(releaseTarget?.slotId ?? '')}
        confirmLabel={D.releaseConfirm}
        busy={doseActionBusy?.action === 'LATE_RELEASE'}
        onSubmit={(pin) => void handleRelease(pin)}
        onCancel={() => setReleaseTarget(null)}
      />
      <Modal visible={addOpen} animationType="slide" onRequestClose={() => setAddOpen(false)} presentationStyle="pageSheet">
        <SafeAreaView style={{ flex: 1 }} className="bg-canvas">
          <ConnectPillboxScreen
            onConnected={(r) => void handleConnected(r)}
            findExisting={findExisting}
            myDeviceIds={myDeviceIds}
            onUnhide={() => {
              void devices.unhideAll();
              setAddOpen(false);
            }}
            onCancel={() => setAddOpen(false)}
          />
        </SafeAreaView>
      </Modal>
      {renameTarget && (
        <RenamePillboxDialog pillbox={renameTarget} onSave={handleRenamePillbox} onCancel={() => setRenameTarget(null)} />
      )}
      <ScheduleSyncedSheet
        slots={syncedSlots}
        device={device}
        deviceName={device?.deviceName ?? devices.active?.name ?? Strings.connect.nicknameDefault}
        timezoneLabel={scheduleTzLabel}
        elderlyName={insights.elderly?.fullName ?? devices.active?.elderlyName ?? null}
        onHome={() => {
          setSyncedSlots(null);
          openTab('home');
        }}
        onClose={() => setSyncedSlots(null)}
      />
      <JoinCodeDialog
        visible={joinOpen}
        onJoined={(result, elderlyName) => {
          setJoinOpen(false);
          handleJoined(result, elderlyName);
        }}
        onClose={() => setJoinOpen(false)}
      />
      <ConfirmDialog
        request={confirmRequest}
        busy={confirmBusy}
        onConfirm={() => void runConfirm()}
        onCancel={() => setConfirmRequest(null)}
      />
      {toast && <Toast key={toast.id} toast={toast} onDone={hideToast} />}
    </View>
  );
}
