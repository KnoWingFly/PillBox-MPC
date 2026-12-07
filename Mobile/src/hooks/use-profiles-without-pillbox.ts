// Elderly profiles the caregiver belongs to that have no pillbox yet. The dashboard only reaches a
// profile through its pillbox, so these would otherwise be invisible (e.g. right after joining
// with an invitation code, before the owner pairs a pillbox).
import { useMemo } from 'react';

import { useMyElderly } from '@/hooks/use-my-elderly';
import type { ElderlySummary } from '@root/lib/elderly';

const NO_PROFILES: ElderlySummary[] = [];

/**
 * `refreshKey`: reload when it changes (e.g. the active pillbox, after a pairing). An optional
 * extra: on a failed load it keeps what was shown, and the next push or poll retries.
 */
export function useProfilesWithoutPillbox(refreshKey?: string | null): ElderlySummary[] {
  const { profiles } = useMyElderly(refreshKey);
  return useMemo(() => profiles?.filter((p) => p.device_count === 0) ?? NO_PROFILES, [profiles]);
}
