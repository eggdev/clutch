import { isRange } from '@repo/design-system/ui/calendar-matchers';
import type { CalendarSelection, DateRange } from '@repo/design-system/ui/calendar-options';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';

// What the native calendar demos share with the web ones: the fixed day, the
// date labels and the demo frame.

/** "Today" is fixed so the demos do not depend on the clock: 2026-12-15, local noon. */
export const today = new Date(2026, 11, 15, 12);

export const label = (date: Date | undefined) =>
  date === undefined ? 'none' : `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

export const asDate = (value: CalendarSelection) => (value instanceof Date ? value : undefined);
export const asRange = (value: CalendarSelection): DateRange | undefined =>
  isRange(value) ? value : undefined;
export const asDates = (value: CalendarSelection): ReadonlyArray<Date> | undefined =>
  Array.isArray(value) ? value.filter((d) => d instanceof Date) : undefined;

/** `rounded-md border`. */
export const framed = (theme: NativePalette) => ({
  borderWidth: 1,
  borderColor: theme.line,
  borderRadius: 6.4,
});
export const caption = (theme: NativePalette) => ({
  fontSize: 12,
  lineHeight: 16,
  color: theme.fgMuted,
});
export const note = (theme: NativePalette) => ({
  fontSize: 14,
  lineHeight: 20,
  color: theme.fgMuted,
});
