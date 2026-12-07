// "Rentang Tanggal" sheet of the notification center: presets, the picked range and a month
// calendar. Days are on the pillbox's wall clock; the result goes to GET /notifications as
// created_from / created_before (lib/calendar-days.ts rangeOfDays).
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { Strings } from '@/constants/strings';
import * as tokens from '@/theme/tokens';
import {
  compareDays,
  DEFAULT_RANGE_PRESET,
  dayOf,
  daysOfRange,
  presetDays,
  presetOf,
  presetRange,
  rangeOfDays,
  RANGE_PRESETS,
  shiftMonth,
  type CalendarDay,
  type RangePreset,
} from '@root/lib/calendar-days';
import type { DateRange } from '@root/lib/feed';

import { BottomSheet } from '../ui/bottom-sheet';
import { formatDayLong, formatDayShort } from './helpers';
import { MonthCalendar } from './month-calendar';
import { Button, Chip, Icon } from './ui';

const D = Strings.notifications.dateSheet;
const N = Strings.notifications;
const ARROW_SIZE = 20;

function RangeEnd({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-1 gap-0.5">
      <Text className="text-caption font-semibold uppercase tracking-wide text-ink-muted">{label}</Text>
      <Text className="text-body font-bold text-ink">{value}</Text>
    </View>
  );
}

export function DateRangeSheet({
  range,
  now,
  timezoneLabel,
  onApply,
  onClose,
}: {
  range: DateRange | null;
  now: number;
  timezoneLabel: string;
  /** null = all dates. */
  onApply: (range: DateRange | null) => void;
  onClose: () => void;
}) {
  // Mounted per opening, so the draft starts at the applied range every time.
  const initial = range ? daysOfRange(range) : null;
  const today = dayOf(now);
  const [first, setFirst] = useState<CalendarDay | null>(initial?.first ?? null);
  const [last, setLast] = useState<CalendarDay | null>(initial?.last ?? null);
  /** "Kustom" tapped before any day is picked. */
  const [customPending, setCustomPending] = useState(false);
  const [view, setView] = useState(() => {
    const shown = initial?.last ?? today;
    return { year: shown.year, month: shown.month };
  });

  const preset: RangePreset = customPending && !first ? 'custom' : presetOf(first, last, now);
  const end = last ?? first;

  const pickPreset = (p: RangePreset) => {
    setCustomPending(p === 'custom');
    if (p === 'custom') return; // keep the picked days; the calendar is where custom ranges are made
    const days = presetDays(p, now);
    setFirst(days?.first ?? null);
    setLast(days?.last ?? null);
    if (days) setView({ year: days.last.year, month: days.last.month });
  };

  // First tap starts a range, the second closes it (an earlier day restarts it).
  const pickDay = (d: CalendarDay) => {
    setCustomPending(false);
    if (!first || last || compareDays(d, first) < 0) {
      setFirst(d);
      setLast(null);
    } else {
      setLast(d);
    }
  };

  const label = first && end ? N.rangeLabel(formatDayShort(first), formatDayShort(end)) : null;

  return (
    <BottomSheet
      visible
      title={D.title}
      subtitle={D.subtitle}
      onClose={onClose}
      footer={
        <>
          <Button
            label={label ? D.apply(label) : N.showAllDates}
            icon="checkmark"
            onPress={() => onApply(first && end ? rangeOfDays(first, end) : null)}
          />
          <Button label={D.reset} variant="ghost" size="sm" onPress={() => onApply(presetRange(DEFAULT_RANGE_PRESET, now))} />
        </>
      }>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
        {RANGE_PRESETS.map((p) => (
          <Chip key={p} label={D.presets[p]} selected={preset === p} onPress={() => pickPreset(p)} />
        ))}
      </ScrollView>
      <View className="flex-row items-center gap-3 rounded-2xl border border-primary bg-primary-light p-4">
        <Icon name="calendar-outline" size={ARROW_SIZE} color={tokens.colors.primary.dark} />
        {first ? (
          <>
            <RangeEnd label={D.from} value={formatDayLong(first)} />
            <Icon name="arrow-forward" size={ARROW_SIZE} color={tokens.colors.ink.muted} />
            <RangeEnd label={D.to} value={end ? formatDayLong(end) : D.pickDay} />
          </>
        ) : (
          <Text className="flex-1 text-body font-bold text-ink">{preset === 'custom' ? D.pickDay : D.presets.all}</Text>
        )}
      </View>
      <MonthCalendar
        year={view.year}
        month={view.month}
        first={first}
        last={end}
        maxDay={today}
        onPrev={() => setView((v) => shiftMonth(v.year, v.month, -1))}
        onNext={() => setView((v) => shiftMonth(v.year, v.month, 1))}
        onPick={pickDay}
      />
      <Text className="text-caption text-ink-muted">{D.timezoneNote(timezoneLabel)}</Text>
    </BottomSheet>
  );
}
