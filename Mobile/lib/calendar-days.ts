// Calendar days on the pillbox's wall clock, for the notification "Rentang Tanggal" filter.
// A day is a plain { year, month, day } (no time, no timezone); lib/schedule-time.ts turns it
// into epoch ms in the pillbox's timezone, so the range never depends on the phone's timezone.

import type { DateRange } from './feed';
import { scheduleDayStart, scheduleParts } from './schedule-time';

export type CalendarDay = { year: number; /** 1-12 */ month: number; day: number };

export type RangePreset = 'recent' | 'today' | 'last7' | 'last30' | 'all' | 'custom';

/** Days covered by each fixed preset, counting today. "recent" = today and yesterday. */
const PRESET_DAYS: Record<Exclude<RangePreset, 'all' | 'custom'>, number> = { recent: 2, today: 1, last7: 7, last30: 30 };

export const RANGE_PRESETS: RangePreset[] = ['recent', 'today', 'last7', 'last30', 'all', 'custom'];

/** The notification center opens on this preset (and falls back to all dates when it is empty). */
export const DEFAULT_RANGE_PRESET: RangePreset = 'recent';

export const DAYS_PER_WEEK = 7;
/** Rows in a month grid: enough for any month starting on any weekday. */
const GRID_WEEKS = 6;

/** The calendar day of `ms` on the pillbox's wall clock (`dayOf(now)` = today). */
export function dayOf(ms: number): CalendarDay {
  const p = scheduleParts(ms);
  return { year: p.year, month: p.month, day: p.day };
}

export function addDays(d: CalendarDay, days: number): CalendarDay {
  const utc = new Date(Date.UTC(d.year, d.month - 1, d.day + days));
  return { year: utc.getUTCFullYear(), month: utc.getUTCMonth() + 1, day: utc.getUTCDate() };
}

/** Negative when `a` is before `b`. */
export function compareDays(a: CalendarDay, b: CalendarDay): number {
  return a.year - b.year || a.month - b.month || a.day - b.day;
}

export function sameDay(a: CalendarDay | null, b: CalendarDay | null): boolean {
  return !!a && !!b && compareDays(a, b) === 0;
}

/** Whole days `first` through `last` (inclusive) as the half-open range the API takes. */
export function rangeOfDays(first: CalendarDay, last: CalendarDay): DateRange {
  const [a, b] = compareDays(first, last) <= 0 ? [first, last] : [last, first];
  const next = addDays(b, 1);
  return { from: scheduleDayStart(a.year, a.month, a.day), before: scheduleDayStart(next.year, next.month, next.day) };
}

/** First and last calendar day of a range (inverse of `rangeOfDays`). */
export function daysOfRange(range: DateRange): { first: CalendarDay; last: CalendarDay } {
  return { first: dayOf(range.from), last: dayOf(range.before - 1) };
}

/** First and last day of a fixed preset ending today; null for "all" and "custom". */
export function presetDays(preset: RangePreset, nowMs: number): { first: CalendarDay; last: CalendarDay } | null {
  if (preset === 'all' || preset === 'custom') return null;
  const today = dayOf(nowMs);
  return { first: addDays(today, 1 - PRESET_DAYS[preset]), last: today };
}

/** The API range of a preset; null for "all" (and "custom", which has no fixed days). */
export function presetRange(preset: RangePreset, nowMs: number): DateRange | null {
  const days = presetDays(preset, nowMs);
  return days ? rangeOfDays(days.first, days.last) : null;
}

/** Which preset an applied range matches ("all" for none, "custom" for any other range). */
export function presetOfRange(range: DateRange | null, nowMs: number): RangePreset {
  if (!range) return 'all';
  const { first, last } = daysOfRange(range);
  return presetOf(first, last, nowMs);
}

/** Which preset a selection matches; "custom" when none does, "all" for no range. */
export function presetOf(first: CalendarDay | null, last: CalendarDay | null, nowMs: number): RangePreset {
  if (!first || !last) return first ? 'custom' : 'all';
  for (const preset of RANGE_PRESETS) {
    const days = presetDays(preset, nowMs);
    if (days && sameDay(days.first, first) && sameDay(days.last, last)) return preset;
  }
  return 'custom';
}

/** Weeks of a month, Sunday first; days outside the month are null. Always 6 rows. */
export function monthGrid(year: number, month: number): (CalendarDay | null)[][] {
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({ length: GRID_WEEKS }, (_, week) =>
    Array.from({ length: DAYS_PER_WEEK }, (_, weekday) => {
      const day = week * DAYS_PER_WEEK + weekday - firstWeekday + 1;
      return day >= 1 && day <= daysInMonth ? { year, month, day } : null;
    }),
  );
}

/** The month before (-1) or after (+1). */
export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const utc = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: utc.getUTCFullYear(), month: utc.getUTCMonth() + 1 };
}
