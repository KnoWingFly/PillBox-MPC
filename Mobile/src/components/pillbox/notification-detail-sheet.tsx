// "Detail Notifikasi" sheet: where the notification comes from, what it says and a short
// timeline. Built only from what the app already has: the notification itself and the active
// pillbox's current slot schedule (the API does not send medicine names or sensor timestamps).
import { Text, View } from 'react-native';

import { Strings } from '@/constants/strings';
import * as tokens from '@/theme/tokens';
import * as api from '@root/lib/api';
import { dayOf } from '@root/lib/calendar-days';
import type { Pillbox } from '@root/lib/devices';
import { scheduleParts } from '@root/lib/schedule-time';
import type { AppNotification, Slot } from '@root/lib/types';

import { BottomSheet } from '../ui/bottom-sheet';
import { feedDayHeading, formatWeekday, notificationLook, pillboxPresence } from './helpers';
import { cornerTag, hasActions, NotificationActions, slotText, TONE_BORDER, type NotificationActionProps } from './notification-card';
import { Divider, Icon, StatusPill, TONE, type Tone } from './ui';

const D = Strings.notifications.detail;
const N = Strings.notifications;
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;
const ICON_SIZE = 18;

type Entry = { minutes: number; label: string; text: string; tone: Tone; tag?: string; highlight?: boolean };

/** Schedule, tolerance end and arrival, in wall-clock order. */
function timeline(n: AppNotification, slot: Slot | undefined): Entry[] {
  const look = notificationLook(n);
  const at = scheduleParts(n.createdAt);
  const entries: Entry[] = [
    {
      minutes: at.hour * MINUTES_PER_HOUR + at.minute,
      label: D.received,
      text: n.type === 'system' ? n.title : D.receivedText[n.type],
      tone: look.tone,
      tag: cornerTag(n)?.label,
      highlight: true,
    },
  ];
  if (slot && slot.timeMinutes !== null && n.type !== 'system') {
    entries.push({ minutes: slot.timeMinutes, label: D.scheduled, text: D.scheduledText, tone: 'neutral' });
    entries.push({
      minutes: slot.timeMinutes + slot.toleranceMinutes,
      label: D.tolerance,
      text: D.toleranceText(slot.toleranceMinutes),
      tone: 'late',
    });
  }
  return entries.sort((a, b) => a.minutes - b.minutes);
}

function TimelineEntry({ entry, timezoneLabel, isLast }: { entry: Entry; timezoneLabel: string; isLast: boolean }) {
  const tone = TONE[entry.tone];
  return (
    <View className="flex-row gap-3">
      <View className="items-center pt-1.5">
        <View className={`h-3 w-3 rounded-full ${tone.solid}`} />
        {!isLast && <View className="w-0.5 flex-1 bg-line" />}
      </View>
      <View
        className={`mb-3 flex-1 gap-1 rounded-2xl ${entry.highlight ? `border p-3 ${tone.soft} ${TONE_BORDER[entry.tone]}` : 'py-0.5'}`}>
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Text className="text-body-sm font-bold text-ink">
            {D.clock(api.formatTime(entry.minutes % MINUTES_PER_DAY), timezoneLabel)}
          </Text>
          <Text className={`text-caption font-semibold ${entry.highlight ? tone.fg : 'text-ink-muted'}`}>
            {entry.tag ? N.joinParts([entry.label, entry.tag]) : entry.label}
          </Text>
        </View>
        <Text className="text-body-sm text-ink">{entry.text}</Text>
      </View>
    </View>
  );
}

export function NotificationDetailSheet({
  notification,
  pillbox,
  pillboxName,
  elderlyName,
  slot,
  now,
  timezoneLabel,
  onClose,
  ...actionProps
}: NotificationActionProps & {
  notification: AppNotification;
  /** The notification's pillbox, for its online status; null when unknown. */
  pillbox: Pillbox | null;
  pillboxName: string;
  elderlyName: string;
  /** The compartment's current schedule; undefined for notifications without one. */
  slot: Slot | undefined;
  now: number;
  timezoneLabel: string;
  onClose: () => void;
}) {
  const look = notificationLook(notification);
  const tag = cornerTag(notification);
  const presence = pillbox ? pillboxPresence(pillbox, now) : null;
  const slotLine = slotText(notification);
  const entries = timeline(notification, slot);
  const day = dayOf(notification.createdAt);
  // "Hari Ini • Senin, 24 Okt"; older days are just "Senin, 20 Okt".
  const heading = feedDayHeading(day, now);
  const weekday = formatWeekday(day);
  const dayLabel = heading === weekday ? weekday : N.joinParts([heading, weekday]);

  return (
    <BottomSheet
      visible
      title={D.title}
      badge={<StatusPill label={tag?.label ?? look.label} tone={look.tone} icon={look.icon} />}
      onClose={onClose}
      footer={hasActions(notification) ? <NotificationActions notification={notification} {...actionProps} /> : undefined}>
      <View className="gap-3 rounded-3xl border border-line bg-surface-muted p-4">
        <View className="flex-row items-center gap-2">
          <View className={`h-2.5 w-2.5 rounded-full ${TONE[look.tone].solid}`} />
          <Text className="flex-1 text-caption font-bold uppercase tracking-wide text-primary-dark" numberOfLines={1}>
            {pillboxName}
          </Text>
          {presence && (
            <View className="flex-row items-center gap-1">
              <Icon name="radio-outline" size={ICON_SIZE} color={TONE[presence.tone].icon} />
              <Text className={`text-caption font-semibold ${TONE[presence.tone].fg}`}>{presence.label}</Text>
            </View>
          )}
        </View>
        <Divider />
        <View className="flex-row items-start gap-3">
          <View className="flex-1 gap-0.5">
            <Text className="text-caption text-ink-muted">{D.elderly}</Text>
            <Text className="text-title font-bold text-ink">{elderlyName}</Text>
          </View>
          {notification.slotId && (
            <View className="rounded-lg border border-line bg-surface px-2 py-0.5">
              <Text className="text-caption font-bold text-ink-muted">{notification.slotId}</Text>
            </View>
          )}
        </View>
        <Divider />
        <View className="gap-2">
          <Text className="text-caption font-bold uppercase tracking-wide text-primary-dark">{D.notification}</Text>
          <Text className="text-heading font-bold text-ink">{notification.title}</Text>
          {slotLine && (
            <View className={`flex-row items-center gap-1.5 self-start rounded-lg px-2 py-1 ${TONE[look.tone].soft}`}>
              <Icon name="restaurant-outline" size={ICON_SIZE} color={TONE[look.tone].icon} />
              <Text className={`text-body-sm font-semibold ${TONE[look.tone].fg}`}>{slotLine}</Text>
            </View>
          )}
          <Text className="text-body-sm text-ink">{notification.message}</Text>
        </View>
      </View>

      <View className="gap-3 rounded-3xl border border-line bg-surface p-4">
        <View className="flex-row items-center gap-2">
          <Icon name="time-outline" size={ICON_SIZE} color={tokens.colors.primary.dark} />
          <Text className="flex-1 text-body font-bold text-ink" accessibilityRole="header">
            {D.timeline}
          </Text>
          <Text className="text-caption font-semibold text-ink-muted">{dayLabel}</Text>
        </View>
        <View>
          {entries.map((entry, i) => (
            <TimelineEntry key={entry.label} entry={entry} timezoneLabel={timezoneLabel} isLast={i === entries.length - 1} />
          ))}
        </View>
        {entries.length > 1 && <Text className="text-caption text-ink-muted">{D.scheduleNote}</Text>}
      </View>
    </BottomSheet>
  );
}
