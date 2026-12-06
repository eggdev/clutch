import {
  HORIZON_DAYS,
  HORIZON_SERIES,
  ROW_PITCH,
  clamp,
} from '@repo/design-system/ui/block-horizon-chart-data';
import { BlockHorizonChartMessage as Message } from '@repo/design-system/ui/block-horizon-chart-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import type { Cause } from 'effect';
import { Mount } from 'effect/ui';

const onLeave = (queue: Queue.Queue<typeof Message.Type, Cause.Done>) => () => {
  Queue.offerUnsafe(queue, Message.Left());
};

/** Tracks pointer movement across the horizon chart strips. */
export const horizonPlotTrack = Mount.makeStream(
  'BlockHorizonTrack',
  { args: { on: Schema.String } },
  (node: unknown, _first, changes) =>
    Stream.callback<typeof Message.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const abort = new AbortController();
        const listen = { signal: abort.signal };

        const onMove = (event: PointerEvent) => {
          const box = node.getBoundingClientRect();
          if (box.width <= 0) {
            return;
          }
          const x = clamp(event.clientX - box.left, 0, box.width);
          const y = clamp(event.clientY - box.top, 0, box.height);
          Queue.offerUnsafe(
            queue,
            Message.Hovered({
              day: clamp(Math.round((x / box.width) * (HORIZON_DAYS - 1)), 0, HORIZON_DAYS - 1),
              row: clamp(Math.floor(y / ROW_PITCH), 0, HORIZON_SERIES.length - 1),
            }),
          );
        };
        node.addEventListener('pointermove', onMove, listen);
        node.addEventListener('pointerleave', onLeave(queue), listen);
        yield* Effect.addFinalizer(() => Effect.sync(() => abort.abort()));
        yield* Stream.runDrain(changes);
      }),
    ),
);
