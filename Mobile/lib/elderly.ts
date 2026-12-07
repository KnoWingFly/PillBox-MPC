// Elderly profile service (FastAPI backend, /api/v1/elderly). The creator becomes OWNER; OWNER and
// ADMIN edit a profile, only the OWNER deletes it.
import { AppConfig } from '@/config';
import { Strings } from '@/constants/strings';

import { BackendError, backendRequest as backend, USE_MOCK } from './api';
import type { PillboxRole } from './devices';

/** Profiles, members and invitations exist only on the backend, never in mock mode. */
export function requireBackend(): void {
  if (USE_MOCK) throw new BackendError(400, 'MOCK_UNSUPPORTED', Strings.apiErrors.MOCK_UNSUPPORTED);
}

/** GET /elderly item (ElderlyListItem), the fields the app uses. */
export type ElderlySummary = {
  id: string;
  full_name: string;
  nickname: string | null;
  my_role: PillboxRole;
  device_count: number;
};

/** GET /elderly/{id} (ElderlyDetail), the fields the profile pages use. */
export type ElderlyProfile = {
  id: string;
  full_name: string;
  nickname: string | null;
  birth_date: string | null; // YYYY-MM-DD
  gender: Gender | null;
  contact_phone: string | null; // E.164
  notes: string | null;
  my_role: PillboxRole;
  devices: { id: string; device_nickname: string | null; connectivity: 'ONLINE' | 'OFFLINE' }[];
  caregiver_count: number;
};

export async function getElderlyProfile(elderlyId: string): Promise<ElderlyProfile> {
  requireBackend();
  return backend<ElderlyProfile>(`/elderly/${elderlyId}`);
}

/** The profiles the caller belongs to, with or without a pillbox. */
export async function listMyElderly(): Promise<ElderlySummary[]> {
  requireBackend();
  const page = await backend<{ data: ElderlySummary[] }>(`/elderly?limit=${AppConfig.backendPageLimit}`);
  return page.data;
}

export type Gender = 'FEMALE' | 'MALE';

/**
 * POST and PUT /elderly body (ElderlyIn). Only full_name is required by the backend. PUT replaces the
 * whole profile: a field left out is cleared, so an edit sends nickname and notes back unchanged.
 */
export type ElderlyIn = {
  full_name: string;
  nickname?: string | null;
  birth_date?: string | null; // YYYY-MM-DD
  gender?: Gender | null;
  contact_phone?: string | null; // E.164, e.g. +6281234567890
  notes?: string | null;
};

/** POST /elderly 201 response (ElderlyCreated). */
export type ElderlyCreated = {
  id: string;
  full_name: string;
  nickname: string | null;
  birth_date: string | null;
  gender: Gender | null;
  contact_phone: string | null;
  notes: string | null;
  device_count: number;
  my_role: PillboxRole;
  created_at: string;
};

export async function createElderly(body: ElderlyIn): Promise<ElderlyCreated> {
  requireBackend();
  return backend<ElderlyCreated>('/elderly', 'POST', body);
}

// --- edits ------------------------------------------------------------------------
// The dashboard (pillbox list, elderly card) lives on another screen than the profile editor, so
// it subscribes here and reloads after a profile was edited or deleted.

const changeListeners = new Set<() => void>();

export function subscribeToElderlyChanges(listener: () => void): () => void {
  changeListeners.add(listener);
  return () => {
    changeListeners.delete(listener);
  };
}

function elderlyChanged(): void {
  changeListeners.forEach((listener) => listener());
}

/** PUT /elderly/{id}: replaces the whole profile (same body as POST). OWNER / ADMIN. */
export async function updateElderly(elderlyId: string, body: ElderlyIn): Promise<ElderlyProfile> {
  requireBackend();
  const saved = await backend<ElderlyProfile>(`/elderly/${elderlyId}`, 'PUT', body);
  elderlyChanged();
  return saved;
}

/**
 * DELETE /elderly/{id} (OWNER): soft-deletes the profile and unpairs every pillbox of it, so its
 * schedules and pending doses go too and every caregiver loses access.
 */
export async function deleteElderly(elderlyId: string): Promise<void> {
  requireBackend();
  await backend(`/elderly/${elderlyId}`, 'DELETE');
  elderlyChanged();
}

const BODY_PREFIX = 'body.';

/** 422 details keyed by body field, e.g. { full_name: '...' }. Empty for any other error. */
export function validationFields(err: unknown): Partial<Record<keyof ElderlyIn, string>> {
  if (!(err instanceof BackendError) || err.code !== 'VALIDATION_ERROR') return {};
  const fields: Partial<Record<keyof ElderlyIn, string>> = {};
  for (const d of err.details) {
    if (d.path.startsWith(BODY_PREFIX)) fields[d.path.slice(BODY_PREFIX.length) as keyof ElderlyIn] = d.message;
  }
  return fields;
}
