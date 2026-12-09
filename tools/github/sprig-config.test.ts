import { expect, test } from 'bun:test';

import { landable, parseSprig } from '@tools/github/sprig-config';

test('sprig is off without the block, and land reaches only the tiers up to its step', () => {
  expect(parseSprig('')).toEqual({
    land: 'off',
    verified: 'verified',
    check: ['mise', 'exec', '--', 'bun', 'run', 'validate'],
  });
  expect(parseSprig('sprig:\n  land: low\n  verified: green\n  check: [bun, test]\n')).toEqual({
    land: 'low',
    verified: 'green',
    check: ['bun', 'test'],
  });
  expect(() => parseSprig('sprig:\n  land: high\n')).toThrow(
    'sprig.land must be one of off, low, medium.',
  );
  expect(() => parseSprig('sprig:\n  check: bun test\n')).toThrow('sprig.check must be a list');
  expect(landable('off', 'low')).toBe(false);
  expect(landable('low', 'low')).toBe(true);
  expect(landable('low', 'medium')).toBe(false);
  expect(landable('medium', 'medium')).toBe(true);
  expect(landable('medium', 'high')).toBe(false);
  expect(landable('medium', 'one-way-door')).toBe(false);
});
