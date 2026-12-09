import { expect, test } from 'bun:test';

import {
  otpGroups,
  otpInputMode,
  otpNote,
  otpPattern,
  otpStatus,
} from '@repo/design-system/ui/input-otp-state';

test('otpGroups splits the slots into groups of groupEvery, the last one shorter', () => {
  expect(otpGroups(6, 3)).toEqual([
    [0, 1, 2],
    [3, 4, 5],
  ]);
  expect(otpGroups(7, 3)).toEqual([[0, 1, 2], [3, 4, 5], [6]]);
  expect(otpGroups(4, 0)).toEqual([[0, 1, 2, 3]]);
});

test('otpNote shows the status message over the hint, and the hint without one', () => {
  const copy = { hint: 'Sent by email', errorMessage: 'Wrong code', successMessage: 'Accepted' };
  expect(otpNote({ ...copy, status: 'error' })).toEqual({ tone: 'error', text: 'Wrong code' });
  expect(otpNote({ ...copy, status: 'success' })).toEqual({ tone: 'success', text: 'Accepted' });
  expect(otpNote({ ...copy, status: 'idle' })).toEqual({ tone: 'hint', text: 'Sent by email' });
  expect(otpNote({ hint: 'Sent by email', status: 'error' })).toEqual({
    tone: 'error',
    text: 'That code is not right. Check it and try again.',
  });
  expect(otpNote({ status: 'error', labels: { error: 'Falscher Code.' } })).toEqual({
    tone: 'error',
    text: 'Falscher Code.',
  });
  expect(otpNote({})).toBeUndefined();
  expect(otpNote({ ...copy, status: 'error', pending: true })).toEqual({
    tone: 'hint',
    text: 'Checking the code…',
  });
});

test('otpStatus draws no status while a check is pending', () => {
  expect(otpStatus({ status: 'error' })).toBe('error');
  expect(otpStatus({ status: 'error', pending: true })).toBe('idle');
  expect(otpStatus({ status: 'success', pending: false })).toBe('success');
});

test('the mode names a pattern and a keyboard unless the field sets its own', () => {
  expect(otpPattern({})).toBeUndefined();
  expect(otpPattern({ mode: 'numeric' })).toBe('^[0-9]+$');
  expect(otpPattern({ mode: 'alphanumeric' })).toBe('^[0-9a-zA-Z]+$');
  expect(otpPattern({ mode: 'alphanumeric', pattern: /^[A-Z]+$/u })).toBe('^[A-Z]+$');
  expect(otpInputMode({})).toBe('numeric');
  expect(otpInputMode({ mode: 'alphanumeric' })).toBe('text');
  expect(otpInputMode({ mode: 'alphanumeric', inputMode: 'email' })).toBe('email');
});
