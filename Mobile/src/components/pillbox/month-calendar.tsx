// Month grid for picking a day range (notification "Rentang Tanggal"). Sunday first. Days after
// `maxDay` (today on the pillbox) cannot be picked: there are no notifications from the future.
import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Strings } from '@/constants/strings';
import * as tokens from '@/theme/tokens';
import { compareDays, monthGrid, sameDay, type CalendarDay } from '@root/lib/calendar-days';

import { formatWeekday } from './helpers';
import { Icon } from './ui';

const C = Strings.calendar;
const D = Strings.notifications.dateSheet;
const NAV_ICON_SIZE = 22;

const DayCell = memo(function DayCell({
  day,
  first,
  last,
  maxDay,
  onPick,
}: {
  day: CalendarDay | null;
  first: CalendarDay | null;
  last: CalendarDay | null;
  maxDay: CalendarDay;
  onPick: (d: CalendarDay) => void;
}) {
  if (!day) return <View className="h-11 flex-1" />;
  const isEnd = sameDay(day, first) || sameDay(day, last);
  const inside = !!first && !!last && compareDays(day, first) > 0 && compareDays(day, last) < 0;
  const disabled = compareDays(day, maxDay) > 0;
  // The band joins the two ends: full width inside, the inner half on each end.
  const band = inside
    ? 'left-0 right-0'
    : isEnd && first && last && !sameDay(first, last)
      ? sameDay(day, first)
        ? 'left-1/2 right-0'
        : 'left-0 right-1/2'
      : null;
  return (
    <View className="h-11 flex-1 justify-center">
      {band && <View className={`absolute inset-y-1 bg-primary-light ${band}`} />}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={D.dayA11y(formatWeekday(day), isEnd || inside)}
        accessibilityState={{ selected: isEnd || inside, disabled }}
        disabled={disabled}
        onPress={() => onPick(day)}
        className={`h-11 w-11 items-center justify-center self-center rounded-full ${isEnd ? 'bg-primary' : 'active:bg-canvas'}`}>
        <Text
          className={`text-body-sm ${
            isEnd ? 'font-bold text-white' : inside ? 'font-semibold text-primary-dark' : disabled ? 'text-line-strong' : 'text-ink'
          }`}>
          {day.day}
        </Text>
      </Pressable>
    </View>
  );
});

export function MonthCalendar({
  year,
  month,
  first,
  last,
  maxDay,
  onPrev,
  onNext,
  onPick,
}: {
  year: number;
  /** 1-12 */
  month: number;
  first: CalendarDay | null;
  last: CalendarDay | null;
  maxDay: CalendarDay;
  onPrev: () => void;
  onNext: () => void;
  onPick: (d: CalendarDay) => void;
}) {
  const atMax = year > maxDay.year || (year === maxDay.year && month >= maxDay.month);
  const weeks = monthGrid(year, month);
  return (
    <View className="gap-2 rounded-3xl border border-line bg-surface p-3">
      <View className="flex-row items-center justify-between">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={D.prevMonth}
          onPress={onPrev}
          className="h-11 w-11 items-center justify-center rounded-full active:bg-canvas">
          <Icon name="chevron-back" size={NAV_ICON_SIZE} color={tokens.colors.ink.DEFAULT} />
        </Pressable>
        <Text className="text-body font-bold text-ink" accessibilityRole="header">
          {C.monthYear(C.months[month - 1], year)}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={D.nextMonth}
          accessibilityState={{ disabled: atMax }}
          disabled={atMax}
          onPress={onNext}
          className={`h-11 w-11 items-center justify-center rounded-full active:bg-canvas ${atMax ? 'opacity-40' : ''}`}>
          <Icon name="chevron-forward" size={NAV_ICON_SIZE} color={tokens.colors.ink.DEFAULT} />
        </Pressable>
      </View>
      <View className="flex-row border-b border-line pb-1">
        {C.daysShort.map((label) => (
          <Text key={label} className="flex-1 text-center text-caption font-semibold text-ink-muted">
            {label}
          </Text>
        ))}
      </View>
      {weeks.map((week, w) => (
        <View key={w} className="flex-row">
          {week.map((day, i) => (
            <DayCell key={day ? day.day : `x${i}`} day={day} first={first} last={last} maxDay={maxDay} onPick={onPick} />
          ))}
        </View>
      ))}
    </View>
  );
}
