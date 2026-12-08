import type { Locator, Page } from '@playwright/test';
import type { MotionAxis } from '@repo/journeys/types/steps';

/**
 * Makes the feel of a motion a number. `sampleMotion` reads the box of an
 * element on every animation frame while an interaction moves it.
 * `motionOf` turns the frames into a report, and `expectMotion` runs the
 * interaction twice, the second time with reduced motion, and fails when the
 * motion breaks a rule:
 *
 * - it lands on the box that the instant run ends on, within half a pixel;
 * - it moves one way on its axis, with no overshoot or bounce back;
 * - it animates over at least 2 frames between start and end, unless instant;
 * - with `prefers-reduced-motion: reduce`, it jumps to the end in one frame.
 *
 * The report holds the numbers, so a pull request can quote them. See
 * docs/contributing/end-to-end-testing.md#motion.
 */

/** The box of an element, in CSS pixels, and when it was read, in ms from the first frame. */
export type MotionFrame = { t: number; x: number; y: number; width: number; height: number };

/** What one run of a motion did. Distances are CSS pixels, rounded to 0.1. */
export type MotionRun = {
  /** Frames sampled. */
  frames: number;
  /** Frames strictly between the start and the end value on the axis. 0 means it jumped. */
  between: number;
  /** From the last still frame before the motion to the last frame that moved, in ms. */
  durationMs: number;
  /** The axis value on the first and the last frame. */
  from: number;
  to: number;
  /** The largest retreat from the farthest point reached on the axis. 0 means monotonic. */
  reversalPx: number;
  /** The largest distance of the last frame's box from the target box, on any side. */
  offTargetPx: number;
};

/** The report of `expectMotion`: the animated run, and the run with reduced motion. */
export type Motion = { name: string; axis: MotionAxis; run: MotionRun; reduced: MotionRun };

/** How close two values must be to count as one position: half a device pixel at 1x. */
const tolerancePx = 0.5;
const round = (value: number) => Math.round(value * 10) / 10;
const sides = ['x', 'y', 'width', 'height'] as const;

/** The report of sampled `frames` on `axis`, against the box the motion should end on. */
export function motionOf(
  frames: ReadonlyArray<MotionFrame>,
  axis: MotionAxis,
  target: Omit<MotionFrame, 't'>,
): MotionRun {
  const first = frames[0];
  const last = frames.at(-1);
  if (first === undefined || last === undefined) {
    throw new Error('The motion sampled no frame. Check that the element is on the page.');
  }
  const values = frames.map((frame) => frame[axis]);
  const [from, to] = [first[axis], last[axis]];
  // The retreat from the farthest point reached, so a spring that passes its end shows its full overshoot.
  const direction = Math.sign(to - from) || 1;
  let farthest = from * direction;
  let reversal = 0;
  for (const value of values) {
    farthest = Math.max(farthest, value * direction);
    reversal = Math.max(reversal, farthest - value * direction);
  }
  const moved = frames.flatMap((frame, index) => {
    const before = frames[index - 1];
    return before !== undefined && sides.some((side) => Math.abs(frame[side] - before[side]) > 0.01)
      ? [{ from: before.t, to: frame.t }]
      : [];
  });
  // A press feedback travels about 1px, so any distinct value between the two ends counts.
  const lo = Math.min(from, to) + 0.01;
  const hi = Math.max(from, to) - 0.01;
  return {
    frames: frames.length,
    between: values.filter((value) => value > lo && value < hi).length,
    durationMs: round((moved.at(-1)?.to ?? 0) - (moved[0]?.from ?? 0)),
    from: round(from),
    to: round(to),
    reversalPx: round(reversal),
    offTargetPx: round(Math.max(...sides.map((side) => Math.abs(last[side] - target[side])))),
  };
}

/**
 * Reads the box of `element` on every animation frame from now, until
 * `interaction` has resolved, the element and its ancestors run no
 * animation, and the box has kept still for `still` frames. Stops after
 * `limitMs` all the same.
 */
async function sampleMotion(
  element: Locator,
  interaction: () => Promise<void>,
  options: { still?: number; limitMs?: number } = {},
): Promise<Array<MotionFrame>> {
  const handle = await element.elementHandle();
  if (handle === null) {
    throw new Error('The motion has no element to sample.');
  }
  const settings = { still: options.still ?? 6, limitMs: options.limitMs ?? 3000 };
  // Starts sampling and returns at once. The page keeps the frames until it is told the interaction ended.
  await handle.evaluate((node, { still, limitMs }) => {
    const frames: Array<MotionFrame> = [];
    const { promise, resolve } = Promise.withResolvers<Array<MotionFrame>>();
    const state = { done: false, result: promise };
    Reflect.set(window, '__clutchMotion', state);
    const start = performance.now();
    let calm = 0;
    const running = () => {
      for (let item: Element | null = node; item; item = item.parentElement) {
        if (item.getAnimations().some((animation) => animation.playState === 'running')) {
          return true;
        }
      }
      return false;
    };
    const tick = (now: number) => {
      const box = node.getBoundingClientRect();
      const frame = { t: now - start, x: box.x, y: box.y, width: box.width, height: box.height };
      const last = frames.at(-1);
      const same =
        last !== undefined &&
        (['x', 'y', 'width', 'height'] as const).every(
          (side) => Math.abs(frame[side] - last[side]) < 0.01,
        );
      frames.push(frame);
      calm = same ? calm + 1 : 0;
      if ((state.done && calm >= still && !running()) || now - start > limitMs) {
        resolve(frames);
      } else {
        requestAnimationFrame(tick);
      }
    };
    requestAnimationFrame(tick);
  }, settings);
  await interaction();
  return handle.evaluate(() => {
    const state: { done: boolean; result: Promise<Array<MotionFrame>> } = Reflect.get(
      window,
      '__clutchMotion',
    );
    state.done = true;
    return state.result;
  });
}

/** One motion to prove: the element, the axis it moves on, and how to start and undo it. */
export type MotionCase = {
  name: string;
  element: Locator;
  axis: MotionAxis;
  /** Starts the motion, such as a press or a tap that opens a sheet. */
  interaction: () => Promise<void>;
  /** Puts the element back where it started, so the reduced-motion run starts from the same box. */
  undo: () => Promise<void>;
  /** The motion has no animation: it jumps even with full motion. */
  instant?: boolean;
};

/** Each rule of `expectMotion` that `motion` breaks, as a sentence. */
export function motionProblems(motion: Motion, instant = false): Array<string> {
  const { name, axis, run, reduced } = motion;
  const problems: Array<string> = [];
  if (run.offTargetPx > tolerancePx) {
    problems.push(`${name} ends ${run.offTargetPx}px from the box it ends on with no motion.`);
  }
  if (run.reversalPx > tolerancePx) {
    problems.push(`${name} moves back ${run.reversalPx}px on ${axis}: an overshoot or a bounce.`);
  }
  if (!instant && run.between < 2) {
    problems.push(`${name} jumps from ${run.from} to ${run.to} on ${axis} with no animation.`);
  }
  if (reduced.between > 0) {
    problems.push(
      `${name} still animates over ${reduced.between} frames with reduced motion. Zero its speed token under prefers-reduced-motion.`,
    );
  }
  if (run.from === run.to && !instant) {
    problems.push(`${name} does not move on ${axis}.`);
  }
  return problems;
}

/**
 * Runs `motion` with full motion, undoes it, and runs it again with reduced
 * motion. The reduced run ends on the box with no animation, so it is the
 * target of the full run. Throws with every broken rule, and returns the
 * report when none is broken.
 */
export async function expectMotion(page: Page, motion: MotionCase): Promise<Motion> {
  const full = await sampleMotion(motion.element, motion.interaction);
  await sampleMotion(motion.element, motion.undo);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  try {
    const reduced = await sampleMotion(motion.element, motion.interaction);
    await sampleMotion(motion.element, motion.undo);
    const target = reduced.at(-1);
    if (target === undefined) {
      throw new Error(`${motion.name} sampled no frame with reduced motion.`);
    }
    const report: Motion = {
      name: motion.name,
      axis: motion.axis,
      run: motionOf(full, motion.axis, target),
      reduced: motionOf(reduced, motion.axis, target),
    };
    const problems = motionProblems(report, motion.instant);
    if (problems.length > 0) {
      throw new Error(`${problems.join(' ')} Numbers: ${JSON.stringify(report)}`);
    }
    return report;
  } finally {
    await page.emulateMedia({ reducedMotion: null });
  }
}

/**
 * The start and undo of a motion step. With taps, it taps `start` and then
 * `undo`. With none, it presses and holds the centre of the element, then
 * moves the pointer off before it lets go, so the press activates nothing.
 */
export function gestureOf(
  page: Page,
  element: Locator,
  taps: { start: Locator; undo: Locator } | null,
): Pick<MotionCase, 'interaction' | 'undo'> {
  if (taps !== null) {
    return { interaction: () => taps.start.click(), undo: () => taps.undo.click() };
  }
  return {
    interaction: async () => {
      const box = await element.boundingBox();
      if (box === null) {
        throw new Error('The element to press is not visible.');
      }
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
    },
    undo: async () => {
      await page.mouse.move(0, 0);
      await page.mouse.up();
    },
  };
}
