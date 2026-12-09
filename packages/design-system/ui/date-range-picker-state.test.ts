import { expect, test } from 'bun:test';

import { dateRangePickerLabels } from '@repo/design-system/ui/date-range-picker-options';
import {
  dateRangePickerProps,
  dateRangePickerState,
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
  const owned = dateRangePickerProps({
    label: 'Period',
    today,
    value: lastWeek,
    onChange: (range) => range,
  });
  expect(owned.controlled).toBe(true);
  expect(shownRange(owned, kept)).toEqual(lastWeek);
  const seeded = dateRangePickerProps({ label: 'Period', today, value: lastWeek });
  expect(seeded.controlled).toBe(false);
  expect(shownRange(seeded, kept)).toEqual(kept.range);
  expect(
    dateRangePickerProps({ label: 'Period', today, labels: { clear: 'Leeren' } }).labels,
  ).toEqual({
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

test('a day pick keeps the months on view, and a preset brings its first day into view', () => {
  type Step = { readonly model: { readonly month: Date } };
  const start = { range: undefined, month: today, open: false };
  const evolve = (patch: object) => {
    const model = { ...start, ...patch };
    return { model, emit: () => ({ model }) };
  };
  const $ = { model: start, evolve } as never;
  const picked = dateRangePickerState.update.Picked($, {
    range: { from: lastWeek.from, to: undefined },
  });
  const preset = dateRangePickerState.update.Preset($, {
    range: { from: new Date(2026, 0, 5), to: today },
  });
  expect((picked as Step).model.month).toEqual(today);
  expect((preset as Step).model.month).toEqual(new Date(2026, 0, 5));
});
