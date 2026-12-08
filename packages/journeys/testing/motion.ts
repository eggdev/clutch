import type { Locator, Page } from '@playwright/test';
import type { MotionAxis } from '@repo/journeys/types/steps';

/**
 * Makes the feel of a motion a number. `expectMotion` samples the box of an
 * element on every animation frame while an interaction moves it, then runs
 * it again with reduced motion. It fails when the motion does not land on the
 * box of the reduced run, moves back on its axis, shows no frame between its
 * ends, or animates at all with reduced motion. The report holds
 * the numbers, so a pull request can quote them. See
 * docs/contributing/end-to-end-testing.md#motion.
 */

/** The box of an element, in CSS pixels, and when it was read, in ms from the first frame. */
export type MotionFrame = { t: number; x: number; y: number; width: number; height: number };

/** What one run did, in CSS pixels rounded to 0.1. `between` counts frames strictly between the ends. */
type MotionRun = {
  frames: number;
  between: number;
  durationMs: number;
  from: number;
  to: number;
  /** The largest retreat from the farthest point reached. 0 means monotonic. */
  reversalPx: number;
  /** How far the last box is from the target box, on its farthest side. */
  offTargetPx: number;
};

/** The report of `expectMotion`: the animated run, and the run with reduced motion. */
export type Motion = { name: string; axis: MotionAxis; run: MotionRun; reduced: MotionRun };

const tolerancePx = 0.5;
const round = (value: number) => Math.round(value * 10) / 10;
const sides = ['x', 'y', 'width', 'height'] as const;

/** The report of sampled `frames` on `axis`, against the box the motion should end on. */
export function motionOf(
  frames: ReadonlyArray<MotionFrame>,
  axis: MotionAxis,
  target: Omit<MotionFrame, 't'>,
): MotionRun {
  const [first, last] = [frames[0], frames.at(-1)];
  if (first === undefined || last === undefined) {
    throw new Error('The motion sampled no frame. Check that the element is on the page.');
  }
  const values = frames.map((frame) => frame[axis]);
  const [from, to] = [first[axis], last[axis]];
  // From the farthest point reached, so a spring that passes its end shows its full overshoot.
  const direction = Math.sign(to - from) || 1;
  let [farthest, reversal] = [from * direction, 0];
  for (const value of values) {
    farthest = Math.max(farthest, value * direction);
    reversal = Math.max(reversal, farthest - value * direction);
  }
  const moved = frames.flatMap((frame, index) => {
    const before = frames[index - 1];
    return before && sides.some((side) => Math.abs(frame[side] - before[side]) > 0.01)
      ? [{ from: before.t, to: frame.t }]
      : [];
  });
  // A press feedback travels about 1px, so any distinct value between the ends counts.
  const [lo, hi] = [Math.min(from, to) + 0.01, Math.max(from, to) - 0.01];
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
 * Reads the box of `element` on every animation frame, from a settled box
 * until `interaction` has resolved, no animation runs on the element or an
 * ancestor, and the box has kept still for 6 frames. A box that never settles fails.
 */
async function sampleMotion(element: Locator, interaction: () => Promise<void>) {
  const handle = await element.elementHandle();
  if (handle === null) {
    throw new Error('The motion has no element to sample.');
  }
  // Returns once the box has kept still for 3 frames, so the motion starts from a settled box.
  await handle.evaluate((node) => {
    const frames: Array<MotionFrame> = [];
    const { promise, resolve, reject } = Promise.withResolvers<Array<MotionFrame>>();
    const started = Promise.withResolvers<null>();
    const state = { done: false, result: promise };
    Reflect.set(window, '__clutchMotion', state);
    const start = performance.now();
    let calm = 0;
    let ready = false;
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
      const keys = ['x', 'y', 'width', 'height'] as const;
      calm = last && keys.every((key) => Math.abs(frame[key] - last[key]) < 0.01) ? calm + 1 : 0;
      frames.push(frame);
      if (!ready && calm >= 3 && !running()) {
        ready = true;
        frames.splice(0, frames.length - 1);
        started.resolve(null);
      } else if (!ready && now - start > 3000) {
        started.reject(new Error('The element kept moving for 3 s before the motion.'));
        return;
      }
      if (state.done && calm >= 6 && !running()) {
        resolve(frames);
      } else if (now - start > 6000) {
        reject(new Error('The element did not settle within 6 s of the motion.'));
      } else {
        requestAnimationFrame(tick);
      }
    };
    requestAnimationFrame(tick);
    return started.promise;
  });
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

/** One motion to prove. `undo` puts the element back, so the reduced run starts from the same box. */
type MotionCase = {
  name: string;
  element: Locator;
  axis: MotionAxis;
  interaction: () => Promise<void>;
  undo: () => Promise<void>;
  /** The motion jumps even with full motion. */
  instant?: boolean;
};

/** Each rule of `expectMotion` that `motion` breaks, as a sentence. */
export function motionProblems({ name, axis, run, reduced }: Motion, instant = false) {
  return [
    run.offTargetPx > tolerancePx &&
      `${name} ends ${run.offTargetPx}px from the box it ends on with no motion.`,
    run.reversalPx > tolerancePx &&
      `${name} moves back ${run.reversalPx}px on ${axis}: an overshoot or a bounce.`,
    !instant &&
      run.between === 0 &&
      `${name} jumps from ${run.from} to ${run.to} on ${axis} with no animation.`,
    reduced.between > 0 &&
      `${name} still animates over ${reduced.between} frames with reduced motion. Zero its speed token under prefers-reduced-motion.`,
  ].filter((problem): problem is string => typeof problem === 'string');
}

/**
 * Runs `motion`, undoes it, and runs it again with reduced motion, whose last
 * box is the target. Throws with every broken rule and the numbers, or
 * returns the report.
 */
export async function expectMotion(page: Page, motion: MotionCase): Promise<Motion> {
  const full = await sampleMotion(motion.element, motion.interaction);
  await sampleMotion(motion.element, motion.undo);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  try {
    const reduced = await sampleMotion(motion.element, motion.interaction);
    await sampleMotion(motion.element, motion.undo);
    const target = reduced.at(-1) ?? { x: 0, y: 0, width: 0, height: 0 };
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
 * Presses and holds the centre of `element`, as a press feedback. The undo
 * moves the pointer off before it lets go, so the press activates nothing.
 */
export function pressOf(page: Page, element: Locator): Pick<MotionCase, 'interaction' | 'undo'> {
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
