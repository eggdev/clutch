import { expect, test } from 'bun:test';

import { motionOf, motionProblems } from '@repo/journeys/testing/motion';
import type { Motion, MotionFrame } from '@repo/journeys/testing/motion';
import { button, motion } from '@repo/journeys/testing/steps';

/** Frames 16 ms apart whose `x` takes each value in turn. */
const slide = (...xs: Array<number>): Array<MotionFrame> =>
  xs.map((x, index) => ({ t: index * 16, x, y: 0, width: 100, height: 40 }));
const box = (x: number) => ({ x, y: 0, width: 100, height: 40 });

test('a slide that eases onto its target is monotonic, animated and on target', () => {
  expect(motionOf(slide(0, 0, 40, 70, 90, 98, 100, 100, 100), 'x', box(100))).toEqual({
    frames: 9,
    between: 4,
    durationMs: 80,
    from: 0,
    to: 100,
    reversalPx: 0,
    offTargetPx: 0,
  });
});

test('an overshoot shows as a reversal, and a short landing as distance from the target', () => {
  const spring = motionOf(slide(0, 60, 104, 101, 100), 'x', box(100));
  expect(spring.reversalPx).toBe(4);
  const short = motionOf(slide(0, 50, 97, 97), 'x', box(100));
  expect(short.offTargetPx).toBe(3);
});

test('a jump has no frame between its ends, and a press of about 1px still counts each step', () => {
  expect(motionOf(slide(0, 0, 100, 100), 'x', box(100)).between).toBe(0);
  const press = [47, 47, 46.8, 46.5, 46.3, 46.1, 46.1].map((width, index) => ({
    t: index * 16,
    x: 0,
    y: 0,
    width,
    height: 32,
  }));
  expect(motionOf(press, 'width', { x: 0, y: 0, width: 46.1, height: 32 }).between).toBe(3);
});

const report = (run: Partial<Motion['run']>, reduced: Partial<Motion['reduced']> = {}): Motion => {
  const still = {
    frames: 4,
    between: 0,
    durationMs: 0,
    from: 0,
    to: 100,
    reversalPx: 0,
    offTargetPx: 0,
    transitions: 0,
  };
  return {
    name: 'the sheet',
    axis: 'x',
    run: { ...still, frames: 12, between: 6, durationMs: 150, ...run },
    reduced: { ...still, ...reduced },
  };
};

test('each broken rule is one sentence with the numbers that broke it', () => {
  expect(motionProblems(report({}))).toEqual([]);
  expect(motionProblems(report({ offTargetPx: 3, reversalPx: 4, between: 0 }), false)).toEqual([
    'the sheet ends 3px from the box it ends on with no motion.',
    'the sheet moves back 4px on x: an overshoot or a bounce.',
    'the sheet jumps from 0 to 100 on x with no animation.',
  ]);
  expect(motionProblems(report({}, { between: 5 }))).toEqual([
    'the sheet still animates with reduced motion (5 frames between, 0 transitions). Zero its speed token under prefers-reduced-motion.',
  ]);
  expect(motionProblems(report({ between: 0 }), true)).toEqual([]);
  // A busy runner can skip every frame of a short press, and the transition still counts.
  expect(motionProblems(report({ between: 0, transitions: 1 }))).toEqual([]);
  expect(motionProblems(report({}, { transitions: 1 }))).toHaveLength(1);
});

test('the motion step presses its target, on web only', () => {
  expect(motion('the Add press', button('Add'), 'width')).toEqual({
    do: 'motion',
    name: 'the Add press',
    target: { kind: 'button', name: 'Add' },
    axis: 'width',
    only: 'web',
    why: 'a device has no frame sampler',
  });
});
