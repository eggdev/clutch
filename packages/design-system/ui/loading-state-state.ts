import type { LoadingStateOptions } from '@repo/design-system/ui/loading-state-options';
import { Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

/**
 * State and pattern shared by the web and native loaders. A loader draws a 3 x 3 grid of
 * pixels with a shimmering label and an elapsed counter that ticks every tenth of a second.
 * The patterns are Drive (square cells, a chevron wavefront), Dots (the same, round cells)
 * and Orbit (a comet lapping the perimeter of the grid).
 */
export const LoadingMessage = UiSchema.TaggedEnum({ Ticked: {} });
export const loadingSpec = {
  name: 'LoadingState',
  props: Schema.Struct({
    label: Schema.String,
    variant: Schema.Literals(['Drive', 'Dots', 'Orbit']),
    showElapsed: Schema.Boolean,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({ ds: Schema.Number }),
  message: LoadingMessage,
} as const;

const definition = Component.define(loadingSpec);
const state = {
  init: definition.init(() => ({ ds: 0 })),
  update: definition.update({ Ticked: ($) => $.evolve({ ds: $.model.ds + 1 }) }),
  subscriptions: definition.subscriptions(({ props }) => [
    props.showElapsed &&
      Subscription.make(
        'loading-state-elapsed',
        Stream.tick('100 millis').pipe(Stream.map(() => LoadingMessage.Ticked())),
      ),
  ]),
};
type LoadingUpdate = Component.Update<
  typeof loadingSpec.model.Type,
  typeof LoadingMessage.Type,
  never,
  typeof loadingSpec.props.Type
>;
export const loadingState = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: LoadingUpdate, message: typeof LoadingMessage.Type) => state.update($, message),
};

export function loadingProps(options: LoadingStateOptions) {
  return {
    label: options.label ?? 'Churning',
    variant: options.variant ?? 'Drive',
    showElapsed: options.showElapsed ?? true,
    ...(options.className === undefined ? {} : { className: options.className }),
  };
}

/** Elapsed time from the number of ticks: `0.4s`, then `1m 5.0s`. */
export function formatElapsed(ticks: number) {
  const seconds = ticks / 10;
  if (seconds < 60) {
    return `${seconds.toFixed(1)}s`;
  }
  return `${Math.floor(seconds / 60)}m ${(seconds % 60).toFixed(1)}s`;
}

const chevron = Array.from({ length: 9 }, (_, i) => {
  const row = Math.floor(i / 3);
  const column = i % 3;
  return (column + Math.abs(row - 1)) * 90;
});
const orbitOrder = [0, 1, 2, 5, 8, 7, 6, 3];
const orbit = Array.from({ length: 9 }, (_, i) => {
  const step = orbitOrder.indexOf(i);
  return step === -1 ? null : step * 110;
});

type Pattern = {
  /** The delay of each cell in milliseconds, or `null` for a cell that never lights. */
  readonly delays: ReadonlyArray<number | null>;
  /** The length of one pulse in milliseconds. */
  readonly duration: number;
  readonly round: boolean;
};
export const patterns: Record<'Drive' | 'Dots' | 'Orbit', Pattern> = {
  Drive: { delays: chevron, duration: 650, round: false },
  Dots: { delays: chevron, duration: 650, round: true },
  Orbit: { delays: orbit, duration: 950, round: false },
};
/** The opacity of a resting cell. */
export const pixelRest = 0.15;

// CSS `ease-in-out`, cubic-bezier(0.42, 0, 0.58, 1).
function easeInOut(x: number) {
  let low = 0;
  let high = 1;
  for (let i = 0; i < 16; i++) {
    const t = (low + high) / 2;
    const inverse = 1 - t;
    const curveX = 3 * inverse * inverse * t * 0.42 + 3 * inverse * t * t * 0.58 + t ** 3;
    if (curveX < x) {
      low = t;
    } else {
      high = t;
    }
  }
  const t = (low + high) / 2;
  const inverse = 1 - t;
  return 3 * t * t * inverse + t ** 3;
}

/**
 * One pulse of a cell as the share of the way from `pixelRest` to full opacity, sampled each
 * frame: rest, up to full at 40%, back to rest. The cell's delay shifts the phase, since
 * a native loop cannot wait once and then repeat.
 */
export function pixelFrames(delay: number, duration: number) {
  const frame = 1000 / 60;
  return Array.from({ length: Math.round(duration / frame) }, (_, i) => {
    const phase = ((((i * frame - delay) % duration) + duration) % duration) / duration;
    return phase < 0.4 ? easeInOut(phase / 0.4) : 1 - easeInOut((phase - 0.4) / 0.6);
  });
}
