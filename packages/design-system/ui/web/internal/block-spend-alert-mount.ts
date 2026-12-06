import { MAX_PCT, MIN_PCT, clamp } from '@repo/design-system/ui/block-spend-alert-data';
import { BlockSpendAlertMessage as Message } from '@repo/design-system/ui/block-spend-alert-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

/**
 * Pointer drag on the spend bar. `scale` is bar length over budget, so the
 * pointer's place along the bar becomes a percent of the budget.
 */
export const alertDrag = Mount.makeStream(
  'BlockSpendAlertDrag',
  { args: { scale: Schema.Number } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof Message.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const root = node;
        let { scale } = first;
        let dragging = false;
        const abort = new AbortController();

        const pctAt = (event: PointerEvent) => {
          const box = root.getBoundingClientRect();
          if (box.width <= 0) {
            return MIN_PCT;
          }
          const fraction = clamp((event.clientX - box.left) / box.width, 0, 1);
          return clamp(Math.round(fraction * scale * 100), MIN_PCT, MAX_PCT);
        };

        const down = (event: PointerEvent) => {
          if (event.button !== 0) {
            return;
          }
          dragging = true;
          root.setPointerCapture(event.pointerId);
          event.preventDefault();
          root.querySelector<HTMLElement>('[role=slider]')?.focus({ preventScroll: true });
          Queue.offerUnsafe(queue, Message.MovedAlert({ pct: pctAt(event) }));
        };

        const move = (event: PointerEvent) => {
          if (dragging) {
            Queue.offerUnsafe(queue, Message.MovedAlert({ pct: pctAt(event) }));
          }
        };

        const up = (event: PointerEvent) => {
          dragging = false;
          if (root.hasPointerCapture(event.pointerId)) {
            root.releasePointerCapture(event.pointerId);
          }
        };

        root.addEventListener('pointerdown', down, { signal: abort.signal });
        root.addEventListener('pointermove', move, { signal: abort.signal });
        root.addEventListener('pointerup', up, { signal: abort.signal });
        root.addEventListener('pointercancel', up, { signal: abort.signal });

        yield* Effect.addFinalizer(() => Effect.sync(() => abort.abort()));
        yield* Stream.runForEach(changes, ({ scale: nextScale }) =>
          Effect.sync(() => {
            scale = nextScale;
          }),
        );
      }),
    ),
);
