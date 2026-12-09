import { clamp } from '@repo/design-system/ui/block-cohort-retention-data';
import { BlockCohortRetentionMessage as Message } from '@repo/design-system/ui/block-cohort-retention-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

/** Arrow-key navigation across the cohort retention triangle grid. */
export const cohortGridKeys = Mount.makeStream(
  'BlockCohortGridKeys',
  { args: { months: Schema.Number } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof Message.Type>(() =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const root: HTMLElement = node;
        const cell = (r: number, c: number) =>
          root.querySelector<HTMLElement>(`[data-r="${r}"][data-c="${c}"]`);
        let { months } = first;
        const lastCol = (r: number) => {
          let c = months - 1;
          while (c > 0 && cell(r, c) === null) {
            c--;
          }
          return c;
        };
        const onKey = (event: KeyboardEvent) => {
          const target =
            event.target instanceof Element ? event.target.closest<HTMLElement>('[data-r]') : null;
          if (target === null) {
            return;
          }
          const r = Number(target.dataset['r']);
          const c = Number(target.dataset['c']);
          let next: HTMLElement | null = null;
          switch (event.key) {
            case 'ArrowRight': {
              next = cell(r, c + 1);
              break;
            }
            case 'ArrowLeft': {
              next = cell(r, c - 1);
              break;
            }
            case 'ArrowDown': {
              next = cell(r + 1, Math.min(c, lastCol(r + 1)));
              break;
            }
            case 'ArrowUp': {
              next = cell(r - 1, c);
              break;
            }
            case 'Home': {
              next = cell(r, 0);
              break;
            }
            case 'End': {
              next = cell(r, lastCol(r));
              break;
            }
            default: {
              return;
            }
          }
          event.preventDefault();
          next?.focus();
        };
        yield* Effect.acquireRelease(
          Effect.sync(() => root.addEventListener('keydown', onKey)),
          () => Effect.sync(() => root.removeEventListener('keydown', onKey)),
        );
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            ({ months } = next);
          }),
        );
      }),
    ),
);

/** Pointer hover across the cohort retention curves plot. */
export const cohortCurveHover = Mount.makeStream(
  'BlockCohortCurveHover',
  { args: { geo: Schema.Array(Schema.Array(Schema.Number)) } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof Message.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const root: HTMLElement = node;
        let { geo } = first;
        const onMove = (event: PointerEvent) => {
          const box = root.getBoundingClientRect();
          if (box.width <= 0 || box.height <= 0) {
            return;
          }
          const fx = clamp((event.clientX - box.left) / box.width, 0, 1);
          const fy = (event.clientY - box.top) / box.height;
          const last = Math.max(1, ...geo.map((row) => row.length)) - 1;
          const month = clamp(Math.round(fx * last), 0, last);
          let best = -1;
          let gap = Infinity;
          for (const [i, row] of geo.entries()) {
            const y = row[month];
            if (y === undefined) {
              continue;
            }
            const d = Math.abs(y - fy);
            if (d < gap) {
              gap = d;
              best = i;
            }
          }
          if (best >= 0) {
            Queue.offerUnsafe(queue, Message.CurveFocus({ cohort: best, month }));
          }
        };
        const onLeave = () => {
          if (geo.length > 0) {
            Queue.offerUnsafe(queue, Message.CurveLeft());
          }
        };
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            root.addEventListener('pointermove', onMove);
            root.addEventListener('pointerleave', onLeave);
          }),
          () =>
            Effect.sync(() => {
              root.removeEventListener('pointermove', onMove);
              root.removeEventListener('pointerleave', onLeave);
            }),
        );
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            ({ geo } = next);
          }),
        );
      }),
    ),
);
