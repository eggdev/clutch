import { expect, test } from 'bun:test';

import { list, matches, optional, shape, text, unfitting } from '@repo/sync/contract/fields';

test('Effect field schemas retain stored-value boundaries and report invalid fields in declaration order', () => {
  const fields = {
    count: 'integer',
    data: 'json',
    detail: shape({ required: 'string', data: 'json', nullable: optional('string') }),
    label: text({ min: 2, max: 4 }),
  } as const;
  const valid = {
    count: Number.MAX_SAFE_INTEGER + 1,
    detail: { required: 'yes', extra: true },
    label: '😀',
    extra: 'ignored',
  };
  expect(matches(fields, valid)).toBe(true);
  expect(matches(fields, { ...valid, data: undefined })).toBe(true);
  expect(matches(fields, { ...valid, detail: { required: 'yes', nullable: null } })).toBe(true);
  expect(matches(fields, { ...valid, detail: {} })).toBe(false);
  expect(unfitting(fields, { ...valid, count: Infinity, label: 'x' })).toEqual(['count', 'label']);
  expect(unfitting(fields, null)).toEqual(Object.keys(fields));
  expect(matches({ object: 'object', array: 'array' }, { object: new Date(), array: [] })).toBe(
    true,
  );
  expect(matches({ value: shape({}) }, { value: [] })).toBe(false);
  expect(matches({ label: text({ min: 2.5, max: 4 }) }, { label: 'ab' })).toBe(false);
  expect(matches({ label: text({ min: 2.5, max: 4 }) }, { label: 'abc' })).toBe(true);
  expect(matches({ label: text({ max: -1 }) }, { label: '' })).toBe(false);
});

test('Effect schemas preserve sparse lists and inherited fields without accepting arrays as shapes', () => {
  const sparse: Array<unknown> = [];
  sparse.length = 3;
  expect(matches({ values: list('string') }, { values: sparse })).toBe(true);
  expect(
    matches(
      { value: shape({ label: 'string' }) },
      {
        value: Object.create({ label: 'inherited' }),
      },
    ),
  ).toBe(true);
  expect(matches({ value: shape({}) }, { value: new Date() })).toBe(true);
  expect(
    matches(
      { value: shape({ label: 'string' }) },
      {
        value: Object.assign([], { label: 'array' }),
      },
    ),
  ).toBe(false);
});
