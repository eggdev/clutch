import { describe, expect, test } from 'bun:test';

import {
  barPresence,
  hasThumb,
  minThumb,
  nextScrollVisibility,
  scrollFromPointer,
  thumbOffset,
  thumbSize,
} from '@repo/design-system/ui/scroll-area-geometry';
import type { ScrollSizes } from '@repo/design-system/ui/scroll-area-geometry';

/** The tall list of the gallery: 1912px of content in 286px, on a 286px track with a 1px padding. */
const tall: ScrollSizes = { content: 1912, viewport: 286, size: 286, padStart: 1, padEnd: 1 };

describe('scroll area thumb', () => {
  test('sizes by the share of content in view and never below the minimum', () => {
    expect(thumbSize(tall)).toBeCloseTo(42.47, 1);
    expect(thumbSize({ ...tall, content: 100_000 })).toBe(minThumb);
  });

  test('shows only while the content is larger than the viewport', () => {
    expect(hasThumb(tall)).toBe(true);
    expect(hasThumb({ ...tall, content: 286 })).toBe(false);
    expect(hasThumb({ ...tall, content: 0, viewport: 0 })).toBe(false);
  });

  test('moves along the track from the start to the end of the scroll', () => {
    const end = tall.content - tall.viewport;
    expect(thumbOffset(tall, 0, false)).toBe(0);
    expect(thumbOffset(tall, end, false)).toBeCloseTo(284 - thumbSize(tall), 5);
    expect(thumbOffset(tall, end * 2, false)).toBeCloseTo(284 - thumbSize(tall), 5);
    expect(thumbOffset(tall, -50, false)).toBe(0);
  });

  test('runs below zero for right-to-left horizontal scrolling', () => {
    const end = tall.content - tall.viewport;
    expect(thumbOffset(tall, 0, true)).toBe(0);
    expect(thumbOffset(tall, -end, true)).toBeCloseTo(thumbSize(tall) - 284, 5);
    expect(thumbOffset(tall, end, true)).toBe(0);
  });
});

describe('scroll area pointer', () => {
  const end = tall.content - tall.viewport;

  test('a press on the track centers the thumb on the pointer', () => {
    expect(scrollFromPointer(tall, 1 + thumbSize(tall) / 2, 0, false)).toBeCloseTo(0, 5);
    const last = 285 - thumbSize(tall) / 2;
    expect(scrollFromPointer(tall, last, 0, false)).toBeCloseTo(end, 5);
  });

  test('a drag keeps the thumb where the pointer grabbed it', () => {
    expect(scrollFromPointer(tall, 1 + 10, 10, false)).toBeCloseTo(0, 5);
    expect(scrollFromPointer(tall, 285 - (thumbSize(tall) - 10), 10, false)).toBeCloseTo(end, 5);
  });
});

describe('scroll area presence', () => {
  const idle = { forceMount: false, hover: false, scroll: 'hidden', overflow: false } as const;

  test('hover shows a bar with overflow while the pointer is in', () => {
    expect(barPresence({ ...idle, type: 'hover', overflow: true })).toEqual({
      present: false,
      state: 'hidden',
    });
    expect(barPresence({ ...idle, type: 'hover', overflow: true, hover: true })).toEqual({
      present: true,
      state: 'visible',
    });
    expect(barPresence({ ...idle, type: 'hover', hover: true })).toEqual({
      present: false,
      state: 'visible',
    });
  });

  test('forceMount keeps the bar mounted for every type', () => {
    for (const type of ['hover', 'scroll', 'auto'] as const) {
      expect(barPresence({ ...idle, type, forceMount: true }).present).toBe(true);
    }
  });

  test('scroll follows the scroll state and auto follows overflow', () => {
    expect(barPresence({ ...idle, type: 'scroll', scroll: 'idle' })).toEqual({
      present: true,
      state: 'visible',
    });
    expect(barPresence({ ...idle, type: 'auto', overflow: true })).toEqual({
      present: true,
      state: 'visible',
    });
    expect(barPresence({ ...idle, type: 'auto' }).present).toBe(false);
  });

  test('always draws the bar with no state', () => {
    expect(barPresence({ ...idle, type: 'always' })).toEqual({ present: true, state: undefined });
  });
});

describe('scroll area visibility', () => {
  test('hides, shows while scrolling, rests, then hides again', () => {
    expect(nextScrollVisibility('hidden', 'SCROLL')).toBe('scrolling');
    expect(nextScrollVisibility('scrolling', 'SCROLL_END')).toBe('idle');
    expect(nextScrollVisibility('idle', 'HIDE')).toBe('hidden');
  });

  test('the pointer on the bar holds it until the pointer leaves', () => {
    expect(nextScrollVisibility('idle', 'POINTER_ENTER')).toBe('interacting');
    expect(nextScrollVisibility('interacting', 'SCROLL')).toBeUndefined();
    expect(nextScrollVisibility('interacting', 'HIDE')).toBeUndefined();
    expect(nextScrollVisibility('interacting', 'POINTER_LEAVE')).toBe('idle');
  });

  test('a signal that changes nothing returns undefined', () => {
    expect(nextScrollVisibility('hidden', 'HIDE')).toBeUndefined();
    expect(nextScrollVisibility('scrolling', 'SCROLL')).toBeUndefined();
  });
});
