import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import { Strings } from '@/constants/strings';
import type { FeedError, FeedLoading } from '@/hooks/use-notification-feed';
import * as tokens from '@/theme/tokens';
import { dayOf, type CalendarDay } from '@root/lib/calendar-days';
import type { Pillbox } from '@root/lib/devices';
import { NOTIFICATION_FILTERS, type DateRange, type NotificationFilter } from '@root/lib/notifications';
import { scheduleDateKey } from '@root/lib/schedule-time';
import type { AppNotification, NotificationAction, Slot } from '@root/lib/types';

import { type AlarmControl } from './alarm-button';
import { DateRangeSheet } from './date-range-sheet';
import { dateRangeLabel, EMPTY_TEXT, feedDayHeading, formatWeekday } from './helpers';
import { NotificationCard, opensDetail } from './notification-card';
import { NotificationDetailSheet } from './notification-detail-sheet';
import { PillboxFilterSheet } from './pillbox-filter-sheet';
import { SwipeToDelete } from './swipe-to-delete';
import { Button, Chip, EmptyState, Icon, type IconName, LoadErrorBox } from './ui';

/** Which late-dose action is running, for the spinner. */
export type DoseActionBusy = { id: string; action: NotificationAction } | null;

const N = Strings.notifications;
const FILTER_ICON_SIZE = 20;
const CHEVRON_SIZE = 18;

/** One of the two "select" boxes above the chips (pillbox, date range). */
function FilterSelect({
  icon,
  label,
  hint,
  highlighted,
  accessibilityLabel,
  onPress,
}: {
  icon: IconName;
  label: string;
  hint: string;
  /** A non-default choice is applied (border in the primary color). */
  highlighted: boolean;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      className={`min-h-[56px] min-w-[150px] flex-1 flex-row items-center gap-3 rounded-2xl border-2 bg-surface px-3 py-2 active:opacity-80 ${
        highlighted ? 'border-primary' : 'border-line'
      }`}
      style={{ boxShadow: tokens.shadow.card }}>
      <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary-light">
        <Icon name={icon} size={FILTER_ICON_SIZE} color={tokens.colors.primary.dark} />
      </View>
      <View className="flex-1">
        <Text className="text-body-sm font-bold text-ink" numberOfLines={1}>
          {label}
        </Text>
        <Text className="text-caption text-ink-muted" numberOfLines={1}>
          {hint}
        </Text>
      </View>
      <Icon name="chevron-down" size={CHEVRON_SIZE} color={tokens.colors.ink.muted} />
    </Pressable>
  );
}

/** Title row: "Pusat Notifikasi" and "Tandai Dibaca". Scrolls away. */
function TitleRow({ unreadCount, onMarkAllRead }: { unreadCount: number; onMarkAllRead: () => void }) {
  return (
    <View className="flex-row items-center gap-3 px-4 pb-2 pt-4">
      <Text
        className="flex-1 text-display font-bold tracking-tight text-ink"
        accessibilityRole="header"
        accessibilityLabel={`${N.title}, ${N.unreadA11y(unreadCount)}`}>
        {N.title}
      </Text>
      {unreadCount > 0 && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={N.markAllRead}
          onPress={onMarkAllRead}
          className="min-h-[44px] justify-center rounded-xl px-2 active:bg-surface">
          <Text className="text-body-sm font-bold text-primary">{N.markAllRead}</Text>
        </Pressable>
      )}
    </View>
  );
}

/** Pinned under the title: pillbox and date pickers, the type chips and "Hapus semua". */
function FilterBar({
  pillboxName,
  elderlyName,
  range,
  now,
  filter,
  activeCount,
  onFilter,
  onOpenPillbox,
  onOpenDate,
  showClear,
  canClear,
  clearing,
  onClearAll,
}: {
  pillboxName: string;
  elderlyName: string;
  range: DateRange | null;
  now: number;
  filter: NotificationFilter;
  /** Count shown on the active chip only; null while loading. */
  activeCount: { count: number; more: boolean } | null;
  onFilter: (filter: NotificationFilter) => void;
  onOpenPillbox: () => void;
  onOpenDate: () => void;
  showClear: boolean;
  canClear: boolean;
  clearing: boolean;
  onClearAll: () => void;
}) {
  const rangeLabel = dateRangeLabel(range, now);
  return (
    <View className="gap-3 bg-canvas pb-3 pt-1">
      <View className="flex-row flex-wrap gap-2 px-4">
        <FilterSelect
          icon="grid-outline"
          label={pillboxName}
          hint={elderlyName}
          highlighted={false}
          accessibilityLabel={N.pillboxFilterA11y(pillboxName)}
          onPress={onOpenPillbox}
        />
        <FilterSelect
          icon="calendar-outline"
          label={rangeLabel}
          hint={N.dateFilter}
          highlighted={range !== null}
          accessibilityLabel={N.dateFilterA11y(rangeLabel)}
          onPress={onOpenDate}
        />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 px-4">
        {NOTIFICATION_FILTERS.map((f) => {
          const selected = filter === f.key;
          const label = selected && activeCount ? N.chipCount(f.label, activeCount.count, activeCount.more) : f.label;
          return <Chip key={f.key} label={label} selected={selected} onPress={() => onFilter(f.key)} />;
        })}
      </ScrollView>
      {showClear && (
        <View className="flex-row justify-end px-4">
          <Button
            label={N.clearAll}
            icon="trash-outline"
            variant="danger-soft"
            size="sm"
            loading={clearing}
            disabled={!canClear}
            onPress={onClearAll}
          />
        </View>
      )}
    </View>
  );
}

/** "HARI INI ———— Senin, 24 Okt" above each day's notifications. */
function DayHeader({ day, now }: { day: CalendarDay; now: number }) {
  const heading = feedDayHeading(day, now);
  const weekday = formatWeekday(day);
  return (
    <View className="flex-row items-center gap-3 px-4 pb-2 pt-3" accessibilityRole="header">
      <Text className="text-caption font-bold uppercase tracking-wide text-primary-dark">{heading}</Text>
      <View className="h-px flex-1 bg-line" />
      {heading !== weekday && <Text className="text-caption font-semibold text-ink-muted">{weekday}</Text>}
    </View>
  );
}

function ListFooter({
  filter,
  hasRange,
  isEmpty,
  hasMore,
  loading,
  error,
  onRetry,
  onShowAllDates,
}: {
  filter: NotificationFilter;
  hasRange: boolean;
  isEmpty: boolean;
  hasMore: boolean;
  loading: FeedLoading;
  error: FeedError;
  onRetry: () => void;
  onShowAllDates: () => void;
}) {
  if (loading === 'initial' || loading === 'more') {
    return (
      <View className="items-center py-6" accessibilityLabel={N.loading}>
        <ActivityIndicator color={tokens.colors.primary.DEFAULT} size="large" />
      </View>
    );
  }
  if (error) {
    return (
      <View className="px-4 pt-2">
        <LoadErrorBox text={error === 'initial' ? N.loadError : N.loadMoreError} onRetry={onRetry} />
      </View>
    );
  }
  if (isEmpty) {
    const empty = hasRange ? N.emptyRange : EMPTY_TEXT[filter];
    return (
      <View className="items-center">
        <EmptyState icon="notifications-off-outline" title={empty.title} text={empty.text} />
        {hasRange && <Button label={N.showAllDates} icon="calendar-outline" variant="secondary" size="sm" onPress={onShowAllDates} />}
      </View>
    );
  }
  if (!hasMore) {
    return <Text className="px-4 py-6 text-center text-body-sm text-ink-muted">{N.end}</Text>;
  }
  return null;
}

type Row =
  | { kind: 'title' }
  | { kind: 'filters' }
  | { kind: 'day'; key: string; day: CalendarDay }
  | { kind: 'item'; notification: AppNotification };
const TITLE_ROW: Row = { kind: 'title' };
const FILTER_ROW: Row = { kind: 'filters' };
/** Index of FILTER_ROW in `rows`: the filter bar stays pinned while the list scrolls. */
const STICKY_ROWS = [1];

/** Title, filters, then the notifications with a header row before each day (pillbox clock). */
function buildRows(items: AppNotification[]): Row[] {
  const rows: Row[] = [TITLE_ROW, FILTER_ROW];
  let lastKey: string | null = null;
  for (const n of items) {
    const key = scheduleDateKey(n.createdAt);
    if (key !== lastKey) {
      rows.push({ kind: 'day', key, day: dayOf(n.createdAt) });
      lastKey = key;
    }
    rows.push({ kind: 'item', notification: n });
  }
  return rows;
}

type Sheet = 'pillbox' | 'date' | null;

export function NotificationsTab({
  feed,
  canDelete,
  now,
  alarmBusyId,
  alarm,
  actionBusy,
  refreshing,
  onRefresh,
  heading,
  pillboxName,
  pillboxes,
  activePillbox,
  pillboxLoadError,
  onRetryPillboxes,
  onSelectPillbox,
  slots,
  timezoneLabel,
  onMarkRead,
  onMarkAllRead,
  onCall,
  onAlarm,
  onAction,
  onDelete,
  onClearAll,
}: {
  feed: {
    filter: NotificationFilter;
    setFilter: (f: NotificationFilter) => void;
    range: DateRange | null;
    setRange: (range: DateRange | null) => void;
    items: AppNotification[];
    hasMore: boolean;
    loading: FeedLoading;
    error: FeedError;
    unreadCount: number;
    /** Matching notifications in total when the server reports it; null = count the loaded ones. */
    total: number | null;
    hasAny: boolean;
    clearing: boolean;
    loadMore: () => Promise<void>;
    retry: () => Promise<void>;
  };
  /** False while the backend has no delete endpoint: swipe and "Hapus semua" are hidden. */
  canDelete: boolean;
  now: number;
  alarmBusyId: string | null;
  alarm: AlarmControl;
  actionBusy: DoseActionBusy;
  refreshing: boolean;
  onRefresh: () => void;
  /** The active pillbox's elderly name. */
  heading: string;
  /** The active pillbox's name. */
  pillboxName: string;
  /** Visible pillboxes for the "Pilih Pillbox" sheet; null while loading. */
  pillboxes: Pillbox[] | null;
  activePillbox: Pillbox | null;
  pillboxLoadError: boolean;
  onRetryPillboxes: () => void;
  /** Switches the active pillbox (the feed follows it). */
  onSelectPillbox: (pillbox: Pillbox) => void;
  /** The active pillbox's saved schedule, for the detail timeline. */
  slots: Slot[];
  timezoneLabel: string;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  /** Omitted when the elderly profile has no phone number: the call button is hidden. */
  onCall?: (n: AppNotification) => void;
  onAlarm: (n: AppNotification) => void;
  onAction: (n: AppNotification, action: NotificationAction) => void;
  onDelete: (n: AppNotification) => void;
  onClearAll: () => void;
}) {
  const [sheet, setSheet] = useState<Sheet>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  // Looked up on every render, so the sheet shows the latest state (and closes once deleted).
  const detail = detailId ? feed.items.find((n) => n.id === detailId) ?? null : null;
  const rows = buildRows(feed.items);
  // The active chip's count: the server's total when it has one, else the loaded items ("20+"
  // while more pages remain). Nothing while the first page loads or failed.
  const activeCount =
    feed.loading === 'initial' || feed.error === 'initial'
      ? null
      : feed.total !== null
        ? { count: feed.total, more: false }
        : { count: feed.items.length, more: feed.hasMore };

  const press = (n: AppNotification) => {
    onMarkRead(n.id);
    if (opensDetail(n)) setDetailId(n.id);
  };
  // The release PIN and "Sudah diminum" confirmations are dialogs of their own: close the sheet
  // first, because a modal opened over another modal does not show on iOS.
  const actionFromDetail = (n: AppNotification, action: NotificationAction) => {
    setDetailId(null);
    onAction(n, action);
  };

  const renderRow = ({ item }: { item: Row }) => {
    if (item.kind === 'title') return <TitleRow unreadCount={feed.unreadCount} onMarkAllRead={onMarkAllRead} />;
    if (item.kind === 'filters') {
      return (
        <FilterBar
          pillboxName={pillboxName}
          elderlyName={heading}
          range={feed.range}
          now={now}
          filter={feed.filter}
          activeCount={activeCount}
          onFilter={feed.setFilter}
          onOpenPillbox={() => setSheet('pillbox')}
          onOpenDate={() => setSheet('date')}
          // "Hapus semua" clears the whole pillbox, so it is hidden while only a date range is shown.
          showClear={canDelete && feed.range === null}
          canClear={feed.hasAny}
          clearing={feed.clearing}
          onClearAll={onClearAll}
        />
      );
    }
    if (item.kind === 'day') return <DayHeader day={item.day} now={now} />;
    const n = item.notification;
    const card = (
      <NotificationCard
        notification={n}
        alarmBusy={alarmBusyId === n.id}
        alarm={alarm}
        actionBusy={actionBusy?.id === n.id ? actionBusy.action : null}
        onPress={press}
        onCall={onCall}
        onAlarm={onAlarm}
        onAction={onAction}
        onDelete={canDelete ? onDelete : undefined}
      />
    );
    return (
      <View className="px-4 pb-3">
        {canDelete ? <SwipeToDelete onDelete={() => onDelete(n)}>{card}</SwipeToDelete> : card}
      </View>
    );
  };

  return (
    <>
      <FlatList
        data={rows}
        keyExtractor={(row) => (row.kind === 'item' ? row.notification.id : row.kind === 'day' ? `day-${row.key}` : row.kind)}
        renderItem={renderRow}
        stickyHeaderIndices={STICKY_ROWS}
        onEndReached={() => void feed.loadMore()}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[tokens.colors.primary.DEFAULT]}
            tintColor={tokens.colors.primary.DEFAULT}
          />
        }
        // Centered and capped on tablets / wide web windows; full width on phones.
        contentContainerClassName="w-full max-w-[720px] self-center pb-8"
        ListFooterComponent={
          <ListFooter
            filter={feed.filter}
            hasRange={feed.range !== null}
            isEmpty={feed.items.length === 0}
            hasMore={feed.hasMore}
            loading={feed.loading}
            error={feed.error}
            onRetry={() => void feed.retry()}
            onShowAllDates={() => feed.setRange(null)}
          />
        }
      />
      {sheet === 'pillbox' && (
        <PillboxFilterSheet
          pillboxes={pillboxes}
          activeId={activePillbox?.id ?? null}
          loadError={pillboxLoadError}
          now={now}
          onRetry={onRetryPillboxes}
          onApply={(p) => {
            setSheet(null);
            onSelectPillbox(p);
          }}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'date' && (
        <DateRangeSheet
          range={feed.range}
          now={now}
          timezoneLabel={timezoneLabel}
          onApply={(range) => {
            setSheet(null);
            feed.setRange(range);
          }}
          onClose={() => setSheet(null)}
        />
      )}
      {detail && (
        <NotificationDetailSheet
          notification={detail}
          pillbox={pillboxes?.find((p) => p.id === detail.deviceId) ?? activePillbox}
          pillboxName={pillboxName}
          elderlyName={heading}
          slot={detail.slotId ? slots.find((s) => s.id === detail.slotId) : undefined}
          now={now}
          timezoneLabel={timezoneLabel}
          alarmBusy={alarmBusyId === detail.id}
          alarm={alarm}
          actionBusy={actionBusy?.id === detail.id ? actionBusy.action : null}
          onCall={onCall}
          onAlarm={onAlarm}
          onAction={actionFromDetail}
          onClose={() => setDetailId(null)}
        />
      )}
    </>
  );
}
