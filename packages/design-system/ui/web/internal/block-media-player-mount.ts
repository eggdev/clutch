import { BlockMediaPlayerMessage as Message } from '@repo/design-system/ui/block-media-player-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

const MEDIA_INPUT_RE = /^(?:input|textarea|select)$/iu;

function handlePlayerKey(event: KeyboardEvent, emit: (msg: typeof Message.Type) => void): void {
  if (event.altKey || event.ctrlKey || event.metaKey) {
    return;
  }
  const { target } = event;
  if (!(target instanceof HTMLElement)) {
    return;
  }
  if (MEDIA_INPUT_RE.test(target.tagName) || target.isContentEditable) {
    return;
  }
  const inVolume = target.closest('[data-volume]') !== null;
  const { key } = event;
  if (key === ' ') {
    if (target.closest('button') === null) {
      emit(Message.Toggled());
    }
    return;
  }
  const keyMap: Readonly<globalThis.Record<string, typeof Message.Type>> = {
    j: Message.Nudged({ by: -10 }),
    J: Message.Nudged({ by: -10 }),
    l: Message.Nudged({ by: 10 }),
    L: Message.Nudged({ by: 10 }),
    p: Message.Skipped({ by: -1 }),
    P: Message.Skipped({ by: -1 }),
    n: Message.Skipped({ by: 1 }),
    N: Message.Skipped({ by: 1 }),
  };
  const mapped = keyMap[key];
  if (mapped !== undefined) {
    emit(mapped);
    return;
  }
  if (!inVolume && !event.shiftKey && key === 'ArrowLeft') {
    emit(Message.Nudged({ by: -10 }));
  } else if (!inVolume && !event.shiftKey && key === 'ArrowRight') {
    emit(Message.Nudged({ by: 10 }));
  }
}

/** Captures player keyboard shortcuts (`Space`, `J`, `L`, `P`, `N`, arrows). */
export const mediaPlayerKeys = Mount.makeStream(
  'BlockMediaPlayerKeys',
  { args: { track: Schema.Number } },
  (node: unknown, _first, changes) =>
    Stream.callback<typeof Message.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const abort = new AbortController();
        node.addEventListener(
          'keydown',
          (event: KeyboardEvent) => {
            handlePlayerKey(event, (msg) => {
              event.preventDefault();
              event.stopPropagation();
              Queue.offerUnsafe(queue, msg);
            });
          },
          { capture: true, signal: abort.signal },
        );
        yield* Effect.addFinalizer(() => Effect.sync(() => abort.abort()));
        yield* Stream.runDrain(changes);
      }),
    ),
);
