// Notification feed service: the ONLY place that reads, deletes or marks notifications.
// Mock mode works on the in-memory store in lib/api.ts; backend mode calls the FastAPI backend.
// The hook and UI (src/hooks/use-notification-feed.ts) are the same for both.

import {
  activePillboxDeviceId,
  deleteBackendNotification,
  deleteBackendNotificationsForDevice,
  fetchBackendNotifications,
  getMockNotifications,
  markBackendNotificationRead,
  setMockNotifications,
  USE_MOCK,
  type BackendFeedTab,
} from './api';
import {
  compareFeed,
  inRange,
  matchesFilter,
  pageFromOffsets,
  positionOf,
  type DateRange,
  type FeedCursor,
  type FeedPosition,
  type NotificationFilter,
} from './feed';
import { AppConfig } from '@/config';

import type { AppNotification } from './types';

export {
  compareFeed,
  inRange,
  matchesFilter,
  NOTIFICATION_FILTERS,
  sameRange,
  type DateRange,
  type FeedCursor,
  type FeedPosition,
  type NotificationFilter,
} from './feed';

export const NOTIFICATION_PAGE_SIZE = 20;

/** Deleting one ("Hapus", swipe) and "Hapus semua" work in both modes (backend: DELETE /notifications). */
export const NOTIFICATION_DELETE_SUPPORTED = true;
/**
 * Product decision (Dec 2026): delete is hidden in the notification center until retention
 * (e.g. automatic cleanup after some months) is agreed with the PM. The code paths stay.
 */
export const NOTIFICATION_DELETE_VISIBLE = false;

/** Set to true to test the optimistic-delete rollback against the mock. */
const MOCK_FAIL_DELETES = false;
/** Set to true to test the list error states (first page and "load more"). */
const MOCK_FAIL_PAGES = false;
/**
 * Server rows read per request when the app filters on the phone ("Tepat Waktu", "Sistem" have
 * no backend tab): the backend's largest page.
 */
const BACKEND_SCAN_PAGE = AppConfig.backendPageLimit;

function mockDelay(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 250 + Math.round(Math.random() * 150)));
}

export type NotificationPage = {
  items: AppNotification[];
  /** Pass back as `cursor` for the next page; null when there are no older items. */
  nextCursor: FeedCursor | null;
  /** Unread count across ALL filters. */
  unreadCount: number;
  /** Newest notification of any type when known (null = unknown or none). Bounds "Hapus semua". */
  latest: FeedPosition | null;
  /**
   * How many notifications match the filter and date range in total, when the server knows it
   * (null for filters the phone applies itself: count the loaded items once there are no more).
   */
  total: number | null;
};

/** True when `n` is at or after (older than or equal to) `boundary` in feed order. */
function isAtOrOlder(n: FeedPosition, boundary: FeedPosition): boolean {
  return compareFeed(n, boundary) >= 0;
}

async function fetchMockPage(
  filter: NotificationFilter,
  range: DateRange | null,
  cursor: FeedCursor | null,
  limit: number,
): Promise<NotificationPage> {
  await mockDelay();
  if (MOCK_FAIL_PAGES) throw new Error('mock page failure');
  const after = cursor?.position ?? null;
  const all = [...getMockNotifications()].sort(compareFeed);
  const matching = all.filter(
    (n) => matchesFilter(n, filter) && inRange(n, range) && (!after || compareFeed(n, after) > 0),
  );
  const items = matching.slice(0, limit);
  return {
    items,
    nextCursor: matching.length > limit ? { position: positionOf(items[items.length - 1]), offset: 0 } : null,
    unreadCount: all.filter((n) => !n.read).length,
    total: all.filter((n) => matchesFilter(n, filter) && inRange(n, range)).length,
    latest: all.length ? positionOf(all[0]) : null,
  };
}

/**
 * Backend: GET /notifications?tab&page&limit&elderly_id (offset pagination, newest first).
 * "Semua" and "Terlambat & Terlewat" map to the ALL and LATE_MISSED tabs. Note that LATE_MISSED
 * only lists unresolved incidents. "Tepat Waktu" and "Sistem" have no tab yet, so they read ALL
 * and filter on the phone. The server narrows the feed to the active pillbox (device_id: its own
 * rows plus its elderly's device-less ones), and the unread badge counts that pillbox only.
 * TODO(backend): ON_TIME and SYSTEM tabs and cursor pagination (handoff list).
 */
async function fetchBackendPage(
  filter: NotificationFilter,
  range: DateRange | null,
  cursor: FeedCursor | null,
  limit: number,
): Promise<NotificationPage> {
  const deviceId = activePillboxDeviceId();
  if (!deviceId) return { items: [], nextCursor: null, unreadCount: 0, latest: null, total: 0 }; // nothing paired yet
  const tab: BackendFeedTab = filter === 'issues' ? 'LATE_MISSED' : 'ALL';
  const serverFiltered = filter === 'all' || filter === 'issues';
  const page = await pageFromOffsets({
    // The date range is always applied by the server (created_from / created_before).
    fetchRaw: (pageNumber, pageSize) => fetchBackendNotifications(tab, pageNumber, pageSize, null, deviceId, range),
    // Exactly one request per page when the server applies the whole filter.
    pageSize: serverFiltered ? limit : BACKEND_SCAN_PAGE,
    limit,
    cursor,
    match: serverFiltered ? undefined : (n) => matchesFilter(n, filter),
  });
  return {
    items: page.items,
    nextCursor: page.nextCursor,
    unreadCount: page.unreadCount,
    total: serverFiltered ? page.serverTotal : null,
    // The first page of the ALL tab starts with this pillbox's newest notification of any type
    // (not with a date range: then it is only the newest one inside the range).
    latest: tab === 'ALL' && !range && !cursor && page.items[0] ? positionOf(page.items[0]) : null,
  };
}

/**
 * One page of the feed, newest first, starting after `cursor`. The hook treats the cursor as opaque.
 */
export function fetchNotificationPage({
  filter,
  range = null,
  cursor,
  limit = NOTIFICATION_PAGE_SIZE,
}: {
  filter: NotificationFilter;
  /** "Rentang Tanggal"; null = all dates. */
  range?: DateRange | null;
  cursor: FeedCursor | null;
  limit?: number;
}): Promise<NotificationPage> {
  return USE_MOCK ? fetchMockPage(filter, range, cursor, limit) : fetchBackendPage(filter, range, cursor, limit);
}

/**
 * Permanently deletes one notification. Backend: DELETE /notifications/{id} -> 204 (404 = already
 * gone, counts as success). Deletes only the caller's row, never other caregivers' copies.
 */
export async function deleteNotification(id: string): Promise<void> {
  if (!USE_MOCK) {
    await deleteBackendNotification(id);
    return;
  }
  await mockDelay();
  if (MOCK_FAIL_DELETES) throw new Error('mock delete failure');
  setMockNotifications(getMockNotifications().filter((n) => n.id !== id));
}

/**
 * Permanently deletes the active pillbox's notifications up to and including `upTo` (the newest
 * one the user saw when confirming), so anything that arrives after the confirmation survives.
 * Other pillboxes' notifications are kept. Backend: one DELETE /notifications?device_id=&up_to_*
 * (it used to page through the feed and send one DELETE per row).
 */
export async function clearNotifications(upTo: FeedPosition): Promise<{ deleted: number }> {
  if (!USE_MOCK) {
    const deviceId = activePillboxDeviceId();
    if (!deviceId) return { deleted: 0 };
    return { deleted: await deleteBackendNotificationsForDevice(deviceId, upTo) };
  }
  await mockDelay();
  if (MOCK_FAIL_DELETES) throw new Error('mock clear failure');
  const before = getMockNotifications();
  const kept = before.filter((n) => !isAtOrOlder(n, upTo));
  setMockNotifications(kept);
  return { deleted: before.length - kept.length };
}

/** Marks one notification as read. Backend: PUT /notifications/{id}/read. */
export async function markNotificationRead(id: string): Promise<void> {
  if (!USE_MOCK) {
    await markBackendNotificationRead(id);
    return;
  }
  setMockNotifications(getMockNotifications().map((n) => (n.id === id ? { ...n, read: true } : n)));
}
