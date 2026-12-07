// One notification in the Pusat Notifikasi feed, and the late-dose action buttons it shares with
// the detail sheet (notification-detail-sheet.tsx).
import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Strings } from '@/constants/strings';
import * as tokens from '@/theme/tokens';
import * as api from '@root/lib/api';
import type { AppNotification, NotificationAction, NotificationType } from '@root/lib/types';

import { AlarmButton, type AlarmControl } from './alarm-button';
import { notificationLook, pillboxClock } from './helpers';
import { Button, ButtonRow, Icon, IconBadge, TONE, type Tone } from './ui';

const N = Strings.notifications;

/** Soft border per tone, for small tags (time box, timeline highlight). */
export const TONE_BORDER: Record<Tone, string> = {
  primary: 'border-primary',
  ontime: 'border-ontime-border',
  late: 'border-late-border',
  missed: 'border-missed-border',
  info: 'border-line',
  battery: 'border-line',
  neutral: 'border-line',
};

/**
 * Card outline per type: red missed, yellow late, green on time. System cards (critical ones too)
 * keep the plain line.
 */
const CARD_OUTLINE: Record<NotificationType, string> = {
  missed: 'border-missed-bright',
  late: 'border-late-bright',
  on_time: 'border-ontime-bright',
  system: 'border-line',
};

/** The short tag of a notification: "+18 Menit", "Sesuai Jadwal", "Kritis" (detail sheet badge). */
export function cornerTag(n: AppNotification): { label: string; tone: Tone } | null {
  if (n.type === 'late' && n.minutesLate) return { label: N.lateTag(n.minutesLate), tone: 'late' };
  if (n.type === 'on_time') return { label: N.onTimeTag, tone: 'ontime' };
  if (n.type === 'missed' || n.severity === 'critical') return { label: N.criticalTag, tone: 'missed' };
  return null;
}

/** "Slot A1 (Pagi - Sebelum Makan)", or null for notifications without a compartment. */
export function slotText(n: AppNotification): string | null {
  return n.slotId
    ? Strings.shell.slotLabel(n.slotId, api.getSlotColumnLabel(n.slotId), api.getSlotRowLabel(n.slotId))
    : null;
}

/** Only late doses have a detail sheet (the timeline explains the delay). */
export function opensDetail(n: AppNotification): boolean {
  return n.type === 'late';
}

export type NotificationActionProps = {
  alarmBusy: boolean;
  alarm: AlarmControl;
  /** Which late-dose action is running on this notification, for the spinner. */
  actionBusy: NotificationAction | null;
  /** Omitted when the elderly profile has no phone number: the call button is hidden. */
  onCall?: (n: AppNotification) => void;
  onAlarm: (n: AppNotification) => void;
  onAction: (n: AppNotification, action: NotificationAction) => void;
};

/** True when the notification has buttons: a missed dose, or a dose that can still be released/confirmed. */
export function hasActions(n: AppNotification): boolean {
  const actions = n.actions ?? [];
  return n.type === 'missed' || actions.includes('LATE_RELEASE') || actions.includes('CONFIRM_TAKEN');
}

/**
 * Hubungi / Bunyikan Alarm / Buka Bilik / Sudah Diminum: the same filled button, one color each.
 * Wraps to more rows on narrow screens.
 */
export function NotificationActions({
  notification,
  alarmBusy,
  alarm,
  actionBusy,
  onCall,
  onAlarm,
  onAction,
}: NotificationActionProps & { notification: AppNotification }) {
  if (!hasActions(notification)) return null;
  // Only a missed dose needs the caregiver to ring; a late dose was still taken.
  const needsAlarm = notification.type === 'missed';
  const actions = notification.actions ?? [];
  return (
    <ButtonRow>
      {onCall && <Button key="call" label={N.callElder} icon="call-outline" size="sm" onPress={() => onCall(notification)} />}
      {needsAlarm && (
        <AlarmButton
          key="alarm"
          label={N.ringAlarm}
          icon="alarm-outline"
          variant="caution"
          size="sm"
          starting={alarmBusy}
          onStart={() => onAlarm(notification)}
          alarm={alarm}
        />
      )}
      {actions.includes('LATE_RELEASE') && (
        <Button
          key="release"
          label={N.release}
          icon="lock-open-outline"
          variant="info"
          size="sm"
          loading={actionBusy === 'LATE_RELEASE'}
          disabled={actionBusy !== null}
          onPress={() => onAction(notification, 'LATE_RELEASE')}
        />
      )}
      {actions.includes('CONFIRM_TAKEN') && (
        <Button
          key="confirm"
          label={N.confirmTaken}
          icon="checkmark-done-outline"
          variant="success"
          size="sm"
          loading={actionBusy === 'CONFIRM_TAKEN'}
          disabled={actionBusy !== null}
          onPress={() => onAction(notification, 'CONFIRM_TAKEN')}
        />
      )}
    </ButtonRow>
  );
}

const DELETE_ICON_SIZE = 20;
const CHEVRON_SIZE = 18;

export const NotificationCard = memo(function NotificationCard({
  notification,
  onPress,
  onDelete,
  ...actionProps
}: NotificationActionProps & {
  notification: AppNotification;
  /** Marks it read; for a late dose it also opens the detail sheet (see `opensDetail`). */
  onPress: (n: AppNotification) => void;
  /** Omitted while deleting is hidden or not supported. */
  onDelete?: (n: AppNotification) => void;
}) {
  const look = notificationLook(notification);
  // Just which compartment it is about; system notifications say what kind they are.
  const subline = slotText(notification) ?? look.label;
  const clock = pillboxClock(notification.createdAt);
  const unread = !notification.read;
  const detail = opensDetail(notification);
  const press = () => onPress(notification);
  const remove = onDelete ? () => onDelete(notification) : undefined;

  // The card is a plain container: the tappable content and the buttons are siblings, so screen
  // readers can reach each button (a button nested in a button is unreachable on iOS).
  return (
    <View
      className={`overflow-hidden rounded-3xl border-2 ${CARD_OUTLINE[notification.type]} ${unread ? 'bg-surface' : 'bg-surface-muted'}`}
      style={unread ? { boxShadow: tokens.shadow.card } : undefined}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${unread ? N.unreadPrefix : ''}${look.label}. ${notification.title}. ${subline}. ${
          notification.message
        } ${clock}.`}
        accessibilityHint={[detail ? N.detailHint : N.tapHint, ...(remove ? [N.swipeHint] : [])].join(' ')}
        accessibilityActions={remove ? [{ name: 'delete', label: N.deleteA11y(notification.title) }] : undefined}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'delete') remove?.();
        }}
        onPress={press}
        className="gap-3 p-4 active:opacity-80">
        <View className="flex-row items-start gap-3">
          <IconBadge icon={look.icon} tone={look.tone} />
          <View className="flex-1 gap-0.5">
            <Text className={`text-body text-ink ${unread ? 'font-bold' : 'font-semibold'}`} numberOfLines={2}>
              {notification.title}
            </Text>
            <Text className={`text-body-sm font-semibold ${TONE[look.tone].fg}`}>{subline}</Text>
          </View>
          <View className={`rounded-lg border px-2 py-0.5 ${TONE[look.tone].soft} ${TONE_BORDER[look.tone]}`}>
            <Text className={`text-body-sm font-bold ${TONE[look.tone].fg}`}>{clock}</Text>
          </View>
        </View>
        <Text className="text-body-sm text-ink">{notification.message}</Text>
      </Pressable>
      {hasActions(notification) && (
        <View className="px-4 pb-4">
          <NotificationActions notification={notification} {...actionProps} />
        </View>
      )}
      {(detail || remove) && (
        <View className="flex-row items-center justify-end gap-1 border-t border-line px-2">
          {remove && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={N.deleteA11y(notification.title)}
              onPress={remove}
              className="h-11 w-11 items-center justify-center rounded-full active:bg-canvas">
              <Icon name="trash-outline" size={DELETE_ICON_SIZE} color={tokens.colors.ink.muted} />
            </Pressable>
          )}
          {detail && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${N.viewDetail}: ${notification.title}`}
              onPress={press}
              className="min-h-[44px] flex-row items-center gap-1 rounded-xl px-2 active:bg-canvas">
              <Text className="text-body-sm font-bold text-primary">{N.viewDetail}</Text>
              <Icon name="chevron-forward" size={CHEVRON_SIZE} color={tokens.colors.primary.DEFAULT} />
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
});
