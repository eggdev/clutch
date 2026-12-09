import { ROW_PITCH, clamp } from '@repo/design-system/ui/block-horizon-chart-data';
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
  { args: { days: Schema.Number, rows: Schema.Number } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof Message.Type>((queue) =>
      Effect.gen(function* () {
        let size = first;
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
              day: clamp(Math.round((x / box.width) * (size.days - 1)), 0, size.days - 1),
              row: clamp(Math.floor(y / ROW_PITCH), 0, size.rows - 1),
            }),
          );
        };
        node.addEventListener('pointermove', onMove, listen);
        node.addEventListener('pointerleave', onLeave(queue), listen);
        yield* Effect.addFinalizer(() => Effect.sync(() => abort.abort()));
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            size = next;
          }),
        );
      }),
    ),
);
