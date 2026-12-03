// Device service: the ONLY place that lists, pairs, renames, removes or hides pillboxes.
// The UI (context/devices-context.tsx) applies changes optimistically and rolls back when a call
// here throws, so wiring the remaining backend endpoints later needs no UI change.
//
// Ownership model (Backend/migrations/0001): a pillbox belongs to an ELDERLY profile, and users
// reach it through their role on that profile (OWNER / ADMIN / PEMANTAU). So one pillbox can be
// on several accounts, and unpairing it (OWNER only) removes it for every caregiver.
import AsyncStorage from '@react-native-async-storage/async-storage';

import { AppConfig } from '@/config';
import { Strings } from '@/constants/strings';

import {
  BackendError,
  backendRequest as backend,
  getDeviceStatus,
  USE_MOCK,
} from './api';

export type PillboxRole = 'OWNER' | 'ADMIN' | 'PEMANTAU';

export interface Pillbox {
  id: string;
  /** PB-XXXXXXXX, as shown on the pillbox. */
  code: string;
  name: string;
  elderlyId: string | null;
  elderlyName: string | null;
  online: boolean;
  batteryPercent: number | null;
  /** Epoch ms of the last signal from the pillbox; null = never seen. */
  lastSeenAt: number | null;
  /** This caregiver's role on the pillbox's elderly profile; null = unknown. */
  myRole: PillboxRole | null;
  /** This caregiver stopped following it (hidden on every phone, no new alerts about it). */
  muted: boolean;
}

export interface ElderlyProfile {
  id: string;
  name: string;
  myRole: PillboxRole;
}

/** OWNER and ADMIN can rename a pillbox and pair new ones to the profile (backend EDITOR_ROLES). */
export function canEdit(role: PillboxRole | null): boolean {
  return role === 'OWNER' || role === 'ADMIN';
}

/** Only the OWNER can unpair (Backend/app/services/device_management.py, DELETE /devices/{id}). */
export function canUnpair(role: PillboxRole | null): boolean {
  return role === 'OWNER';
}

// --- backend shapes -------------------------------------------------------------

type DeviceListItem = {
  id: string;
  device_code: string;
  device_nickname: string | null;
  elderly_id: string | null;
  elderly_nickname: string | null;
  connectivity: 'ONLINE' | 'OFFLINE';
  battery_percent: number | null;
  last_seen_at: string | null;
  is_muted?: boolean;
};
type ElderlyListItem = { id: string; full_name: string; nickname: string | null; my_role: PillboxRole };

const MOCK_ID = 'mock-pillbox';

function mockUnsupported(): never {
  throw new BackendError(400, 'MOCK_UNSUPPORTED', 'Not available with mock data');
}

/** Same rule as the backend's device_pin (exactly 4 digits). */
export const DEVICE_PIN_LENGTH = 4;
export const DEVICE_PIN_PATTERN = new RegExp(`^\\d{${DEVICE_PIN_LENGTH}}$`);

async function elderlyProfiles(): Promise<ElderlyListItem[]> {
  // TODO(backend-branch): more than 100 elderly profiles would need paging.
  return (await backend<{ data: ElderlyListItem[] }>(`/elderly?limit=${AppConfig.backendPageLimit}`)).data;
}

// --- list -----------------------------------------------------------------------

/** Every pillbox this caregiver can see, with their role on each. */
export async function listPillboxes(): Promise<Pillbox[]> {
  if (USE_MOCK) {
    const status = await getDeviceStatus();
    return [
      {
        id: MOCK_ID,
        code: 'PB-00000000',
        name: status.deviceName,
        elderlyId: null,
        elderlyName: null,
        online: status.online,
        batteryPercent: status.batteryPercent,
        lastSeenAt: status.lastSyncedAt,
        myRole: 'OWNER',
        muted: false,
      },
    ];
  }
  const [devices, profiles] = await Promise.all([
    // Paginated (default 20): ask for the largest page so every pillbox of the account is listed.
    backend<{ data: DeviceListItem[] }>(`/devices?limit=${AppConfig.backendPageLimit}`),
    elderlyProfiles(),
  ]);
  const roleOf = new Map(profiles.map((p) => [p.id, p.my_role]));
  return devices.data.map((d) => ({
    id: d.id,
    code: d.device_code,
    name: d.device_nickname?.trim() || d.device_code,
    elderlyId: d.elderly_id,
    elderlyName: d.elderly_nickname,
    online: d.connectivity === 'ONLINE',
    batteryPercent: d.battery_percent,
    lastSeenAt: d.last_seen_at ? Date.parse(d.last_seen_at) : null,
    myRole: (d.elderly_id && roleOf.get(d.elderly_id)) || null,
    muted: d.is_muted ?? false,
  }));
}

/** Elderly profiles a new pillbox can be paired to (OWNER / ADMIN only). */
export async function listPairableProfiles(): Promise<ElderlyProfile[]> {
  if (USE_MOCK) return [];
  return (await elderlyProfiles())
    .filter((p) => canEdit(p.my_role))
    .map((p) => ({ id: p.id, name: p.nickname || p.full_name, myRole: p.my_role }));
}

// --- add (pair or join) -----------------------------------------------------------

/** Result of looking a pairing code up, before the caregiver types a PIN. */
export interface PairingCheck {
  /** Normalized code, e.g. PB-1A2B3C4D (already validated by parsePairingPayload). */
  code: string;
  deviceId: string;
  /** 'pair' = nobody owns it yet (new PIN); 'join' = another caregiver paired it (their PIN, read-only role). */
  mode: 'pair' | 'join';
  /** Elderly profile the pillbox belongs to, when mode is 'join'. */
  elderlyName: string | null;
}

/**
 * Looks a validated code up. Throws BackendError QR_CODE_NOT_RECOGNIZED for an unknown code and
 * DEVICE_ALREADY_MINE when the pillbox is already on this account. `myDeviceIds` is the account's
 * list the app already holds (DevicesProvider), so no second list request is needed.
 * The backend rate-limits lookups (429 TOO_MANY_ATTEMPTS) and names the elderly only to its
 * caregivers (handoff items 1 and 2).
 */
export async function checkPairingCode(code: string, myDeviceIds: readonly string[]): Promise<PairingCheck> {
  if (USE_MOCK) return mockUnsupported();
  const scan = await backend<{ device_id: string; is_registered: boolean; elderly_name_if_owned: string | null }>(
    '/devices/pairing/scan',
    'POST',
    { device_qr_payload: code },
  );
  if (myDeviceIds.includes(scan.device_id)) {
    throw new BackendError(409, 'DEVICE_ALREADY_MINE', 'This pillbox is already linked to your account.');
  }
  return {
    code,
    deviceId: scan.device_id,
    mode: scan.is_registered ? 'join' : 'pair',
    elderlyName: scan.is_registered ? scan.elderly_name_if_owned : null,
  };
}

export interface ConnectPillboxInput {
  check: PairingCheck;
  /** New 4-digit PIN when pairing, or the existing PIN when joining. */
  pin: string;
  nickname: string;
  /** Pairing only: an existing profile, or a name for a new one. */
  elderly: { id: string } | { newName: string };
}

export interface ConnectPillboxResult {
  deviceId: string;
  /** true = joined an already-paired pillbox as PEMANTAU (read-only). */
  joined: boolean;
  /** false = paired, but the pillbox is not connected to the server right now; null = unknown. */
  online: boolean | null;
}

/** Why the input cannot be sent (checked before any request), or null. Copy is user-facing. */
export function connectInputProblem(input: Pick<ConnectPillboxInput, 'check' | 'pin' | 'elderly'>): BackendError | null {
  if (!DEVICE_PIN_PATTERN.test(input.pin)) return new BackendError(0, 'DEVICE_PIN_INVALID', 'PIN must be 4 digits');
  if (input.check.mode === 'pair' && 'newName' in input.elderly) {
    const name = input.elderly.newName.trim();
    const errors = Strings.elderlyForm.errors;
    const problem =
      name.length < AppConfig.elderlyNameMinLength
        ? errors.nameTooShort(AppConfig.elderlyNameMinLength)
        : name.length > AppConfig.elderlyNameMaxLength
          ? errors.nameTooLong(AppConfig.elderlyNameMaxLength)
          : null;
    if (problem) return new BackendError(0, 'VALIDATION_ERROR', 'Invalid elderly name', [], problem);
  }
  return null;
}

/**
 * Pairs a registered pillbox to an elderly profile (or joins it with its PIN). The input is checked
 * first, so a bad PIN or name never creates anything. When pairing to a NEW profile fails, that
 * profile is deleted again, so a failed attempt leaves no empty elderly profile behind.
 */
export async function connectPillbox(input: ConnectPillboxInput): Promise<ConnectPillboxResult> {
  if (USE_MOCK) return mockUnsupported();
  const problem = connectInputProblem(input);
  if (problem) throw problem;
  const { code, deviceId, mode } = input.check;
  if (mode === 'join') {
    await backend(`/devices/${deviceId}/join`, 'POST', { device_pin: input.pin });
    // The join answer has no connectivity: ask for it. Pairing succeeds even if the pillbox has
    // never connected, so the UI can warn.
    const online = await backend<{ connectivity: 'ONLINE' | 'OFFLINE' }>(`/devices/${deviceId}/status`)
      .then((s) => s.connectivity === 'ONLINE')
      .catch(() => null);
    return { deviceId, joined: true, online };
  } else {
    const created =
      'id' in input.elderly
        ? null
        : await backend<{ id: string }>('/elderly', 'POST', { full_name: input.elderly.newName.trim() });
    const elderlyId = created?.id ?? ('id' in input.elderly ? input.elderly.id : '');
    try {
      // timezone omitted: the backend uses the caregiver's own timezone from their profile.
      // The answer already carries connectivity (PairDeviceOut), so no status request follows.
      const paired = await backend<{ connectivity: 'ONLINE' | 'OFFLINE' }>('/devices', 'POST', {
        device_qr_payload: code,
        elderly_id: elderlyId,
        device_nickname: input.nickname.trim() || Strings.connect.nicknameDefault,
        device_pin: input.pin,
      });
      return { deviceId, joined: false, online: paired.connectivity === 'ONLINE' };
    } catch (err) {
      // A timeout may have paired it anyway; then the profile is in use and must stay.
      const maybeApplied = err instanceof BackendError && err.code === 'TIMEOUT';
      if (created && !maybeApplied) {
        await backend(`/elderly/${created.id}`, 'DELETE').catch((cleanupErr: unknown) => {
          console.warn('[pillbox] could not remove the elderly profile created for a failed pairing', cleanupErr);
        });
      }
      throw err;
    }
  }
}

// --- rename -----------------------------------------------------------------------

export const PILLBOX_NAME_MAX = 100; // Backend Name100 (schemas/common.py)

/** PUT /devices/{id} {device_nickname}. OWNER / ADMIN only (server-enforced). */
export async function renamePillbox(id: string, name: string): Promise<void> {
  if (USE_MOCK) return mockUnsupported();
  await backend(`/devices/${id}`, 'PUT', { device_nickname: name.trim() });
}

// --- remove -----------------------------------------------------------------------

/** Most notifications scanned when deleting by device (100 per page). */
/**
 * Unpairs a pillbox for EVERY caregiver of its elderly profile (OWNER only, server-enforced) and
 * deletes this caregiver's notification history for it, in one transaction
 * (`purge_my_notifications=true`, Mobile/BACKEND_HANDOFF.md item 5). The unpair soft-deletes the
 * pillbox's schedules, removes pending doses and clears its PIN and nickname; other caregivers keep
 * their notification history.
 */
export async function unpairPillbox(
  pillbox: Pick<Pillbox, 'id' | 'elderlyId'>,
): Promise<{ notificationsFailed: number }> {
  if (USE_MOCK) return mockUnsupported();
  await backend(`/devices/${pillbox.id}?purge_my_notifications=true`, 'DELETE');
  return { notificationsFailed: 0 };
}

// --- per-account preferences on this phone -----------------------------------------
// Not secrets (device UUIDs), so AsyncStorage rather than SecureStore. Keyed by user, so a second
// account on the same phone never inherits the first one's choices.

const activeKey = (userId: string) => `pillcare.active_pillbox.${userId}`;
const hiddenKey = (userId: string) => `pillcare.hidden_pillboxes.${userId}`;

export async function loadActivePillboxId(userId: string): Promise<string | null> {
  return AsyncStorage.getItem(activeKey(userId)).catch(() => null);
}

export async function saveActivePillboxId(userId: string, id: string | null): Promise<void> {
  await (id ? AsyncStorage.setItem(activeKey(userId), id) : AsyncStorage.removeItem(activeKey(userId))).catch(
    () => undefined,
  );
}

/**
 * A non-owner stops following one pillbox without leaving the elderly profile: it is hidden on
 * every phone of this account and sends them no new alerts (DELETE /devices/{id}/membership,
 * Mobile/BACKEND_HANDOFF.md item 6). Their role, and so their access, stays.
 */
export async function mutePillbox(id: string): Promise<void> {
  if (USE_MOCK) return mockUnsupported();
  await backend(`/devices/${id}/membership`, 'DELETE');
}

/** Follow the pillbox again (PUT /devices/{id}/membership). */
export async function unmutePillbox(id: string): Promise<void> {
  if (USE_MOCK) return mockUnsupported();
  await backend(`/devices/${id}/membership`, 'PUT');
}

/**
 * Pillboxes hidden on this phone only, from before the server kept them. Read once on start-up,
 * muted on the server, then cleared (DevicesProvider).
 */
export async function loadHiddenPillboxIds(userId: string): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(hiddenKey(userId));
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export async function clearHiddenPillboxIds(userId: string): Promise<void> {
  await AsyncStorage.removeItem(hiddenKey(userId)).catch(() => undefined);
}

// --- last known list (offline start) -------------------------------------------------
// The pillbox list as the server last sent it, so the dashboard still opens when the server
// cannot be reached on start-up (DevicesProvider). Names and ids only: no secrets, no health data.

const listKey = (userId: string) => `pillcare.pillbox_list.${userId}`;

function isPillbox(value: unknown): value is Pillbox {
  const p = value as Partial<Pillbox> | null;
  return typeof p?.id === 'string' && typeof p.code === 'string' && typeof p.name === 'string';
}

export async function saveLastKnownPillboxes(userId: string, list: readonly Pillbox[]): Promise<void> {
  if (USE_MOCK) return;
  await AsyncStorage.setItem(listKey(userId), JSON.stringify(list)).catch(() => undefined);
}

/**
 * The saved list, or null when there is none. Connectivity is not known while the server is
 * unreachable, so every pillbox reads as offline (its last signal time stays).
 */
export async function loadLastKnownPillboxes(userId: string): Promise<Pillbox[] | null> {
  if (USE_MOCK) return null;
  try {
    const raw = await AsyncStorage.getItem(listKey(userId));
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (!Array.isArray(parsed)) return null;
    return parsed.filter(isPillbox).map((p) => ({ ...p, online: false }));
  } catch {
    return null;
  }
}
