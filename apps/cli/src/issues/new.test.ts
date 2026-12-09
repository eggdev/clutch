import { expect, test } from 'bun:test';

import { issueText, nextId, nextPhaseId, parseRange } from '@/issues/new';
import { parseIssue } from '@/issues/parse';

test('the next id is one above the highest taken in the range, never a gap', () => {
  expect(nextId(new Set([101, 103, 250]), { low: 100, high: 199 })).toBe('CL-104');
  expect(nextId(new Set(), { low: 118, high: 120 })).toBe('CL-118');
  expect(nextId(new Set([7]), { low: 1, high: 99 })).toBe('CL-008');
});

test('a full range is an error that names it', () => {
  expect(() => nextId(new Set([120]), { low: 118, high: 120 })).toThrow(
    'No free id in CL-118..CL-120.',
  );
});

test('a phase takes its own range first, then the shared overflow range once it is full', () => {
  expect(nextPhaseId(new Set([901, 1152]), 'later')).toBe('CL-902');
  expect(nextPhaseId(new Set([998, 999, 1152]), 'later')).toBe('CL-9000');
  expect(nextPhaseId(new Set([499, 9000]), 'P4')).toBe('CL-9001');
  expect(() => nextPhaseId(new Set([999, 9999]), 'later')).toThrow(
    'No free id in CL-9000..CL-9999.',
  );
  expect(() => nextPhaseId(new Set(), 'P9')).toThrow('No issue range for phase P9.');
});

test('a range reads CL-NNN..CL-NNN, low to high', () => {
  expect(parseRange('CL-118..CL-120')).toEqual({ low: 118, high: 120 });
  expect(parseRange('CL-1001..CL-1003')).toEqual({ low: 1001, high: 1003 });
  expect(nextId(new Set([999, 1001]), { low: 1001, high: 1003 })).toBe('CL-1002');
  expect(() => parseRange('CL-120..CL-118')).toThrow('--range takes CL-NNN..CL-NNN');
  expect(() => parseRange('118-120')).toThrow('--range takes CL-NNN..CL-NNN');
});

test('the written file parses as a todo issue with every field', () => {
  const text = issueText({
    id: 'CL-118',
    title: "Allocate the owner's ids",
    phase: 'P1',
    dependsOn: ['CL-003', 'CL-104'],
    owner: 'agent',
  });
  expect(parseIssue('.clutch/issues/CL-118.md', text)).toEqual({
    issue: {
      id: 'CL-118',
      title: "Allocate the owner's ids",
      phase: 'P1',
      status: 'todo',
      dependsOn: ['CL-003', 'CL-104'],
      pr: '',
      owner: 'agent',
      file: '.clutch/issues/CL-118.md',
    },
    errors: [],
  });
  expect(text).toContain("# CL-118: Allocate the owner's ids\n\n## Goal\n");
});
