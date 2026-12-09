import { expect, test } from 'bun:test';

import { dateRangePickerLabels } from '@repo/design-system/ui/date-range-picker-options';
import {
  dateRangePickerProps,
  formatDateRange,
  isPresetRange,
  rangeLimits,
  shownRange,
} from '@repo/design-system/ui/date-range-picker-state';

const today = new Date(2026, 1, 9);
const lastWeek = { from: new Date(2026, 1, 3), to: today };
const kept = { range: { from: new Date(2026, 0, 1), to: undefined }, month: today, open: false };

test('the trigger words the range in the locale, and an unknown tag in English', () => {
  expect(formatDateRange(undefined, 'en-US', dateRangePickerLabels)).toBe('Pick a date range');
  expect(formatDateRange({ from: today }, 'en-US', dateRangePickerLabels)).toBe('Feb 9, 2026');
  expect(formatDateRange(lastWeek, 'en-US', dateRangePickerLabels)).toBe('Feb 3 – 9, 2026');
  expect(formatDateRange(lastWeek, 'not a locale!', dateRangePickerLabels)).toBe('Feb 3 – 9, 2026');
  expect(formatDateRange(lastWeek, 'de-DE', dateRangePickerLabels)).not.toBe('Feb 3 – 9, 2026');
});

test('a caller with onChange owns the range; value alone only seeds it', () => {
  const owned = dateRangePickerProps({ today, value: lastWeek, onChange: (range) => range });
  expect(owned.controlled).toBe(true);
  expect(shownRange(owned, kept)).toEqual(lastWeek);
  const seeded = dateRangePickerProps({ today, value: lastWeek });
  expect(seeded.controlled).toBe(false);
  expect(shownRange(seeded, kept)).toEqual(kept.range);
  expect(dateRangePickerProps({ today, labels: { clear: 'Leeren' } }).labels).toEqual({
    ...dateRangePickerLabels,
    clear: 'Leeren',
  });
});

test('min and max become calendar limits, and a preset matches by day', () => {
  expect(rangeLimits(undefined, today)).toEqual([{ after: today }]);
  expect(rangeLimits(lastWeek.from, today)).toEqual([{ before: lastWeek.from }, { after: today }]);
  expect(isPresetRange({ from: new Date(2026, 1, 3, 15), to: today }, lastWeek)).toBe(true);
  expect(isPresetRange({ from: today, to: today }, lastWeek)).toBe(false);
});
