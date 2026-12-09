import { expect, test } from 'bun:test';

import { formatLongDate, knownLocale } from '@repo/design-system/ui/date-picker-state';

test('the date picker words its date in the caller locale, and falls back on a bad tag', () => {
  const day = new Date(2026, 11, 15);
  expect(formatLongDate(day)).toBe('December 15, 2026');
  expect(formatLongDate(day, 'de-DE')).toBe('15. Dezember 2026');
  expect(knownLocale('not a locale!')).toBe('en-US');
  expect(formatLongDate(day, 'not a locale!')).toBe('December 15, 2026');
});
