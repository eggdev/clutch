import { BlockInboxTriageMessage as Message } from '@repo/design-system/ui/block-inbox-triage-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import type { Cause } from 'effect';
import { Mount } from 'effect/ui';

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || /^(input|textarea|select)$/iu.test(target.tagName));

const LIST_KEYS: Readonly<globalThis.Record<string, () => typeof Message.Type>> = {
  arrowdown: () => Message.Moved({ delta: 1, edge: '' }),
  arrowup: () => Message.Moved({ delta: -1, edge: '' }),
  home: () => Message.Moved({ delta: 0, edge: 'first' }),
  end: () => Message.Moved({ delta: 0, edge: 'last' }),
  arrowleft: () => Message.Folder({ id: '', delta: -1 }),
  arrowright: () => Message.Folder({ id: '', delta: 1 }),
};

const GLOBAL_KEYS: Readonly<globalThis.Record<string, () => typeof Message.Type>> = {
  j: () => Message.Moved({ delta: 1, edge: '' }),
  k: () => Message.Moved({ delta: -1, edge: '' }),
  e: () => Message.Archive({ id: '' }),
  s: () => Message.Snooze({ id: '' }),
  z: () => Message.Undo({ id: '' }),
};

const dispatchKey = (event: KeyboardEvent, queue: Queue.Queue<typeof Message.Type, Cause.Done>) => {
  if (event.altKey || isTyping(event.target)) {
    return;
  }
  const key = event.key.toLowerCase();
  if ((event.metaKey || event.ctrlKey) && key === 'z' && !event.shiftKey) {
    event.preventDefault();
    Queue.offerUnsafe(queue, Message.Undo({ id: '' }));
    return;
  }
  if (event.metaKey || event.ctrlKey) {
    return;
  }
  const target = event.target instanceof Element ? event.target : null;
  const inList = target?.closest('[data-inbox-list]') !== null;
  const makeMsg = GLOBAL_KEYS[key] ?? (inList ? LIST_KEYS[key] : undefined);
  if (makeMsg !== undefined) {
    event.preventDefault();
    Queue.offerUnsafe(queue, makeMsg());
  }
};

/** Keyboard triage shortcuts (`j`/`k`, arrows, `e`, `s`, `z`) and focus follow. */
export const inboxTriageKeys = Mount.makeStream(
  'BlockInboxTriageKeys',
  { args: { focusSeq: Schema.Number, focusId: Schema.String } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof Message.Type>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        const abort = new AbortController();
        let lastSeq = first.focusSeq;
        node.addEventListener('keydown', (e) => dispatchKey(e, queue), { signal: abort.signal });
        yield* Effect.addFinalizer(() => Effect.sync(() => abort.abort()));
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            if (next.focusSeq !== lastSeq) {
              lastSeq = next.focusSeq;
              requestAnimationFrame(() => {
                node.querySelector<HTMLElement>(`[data-row-id="${next.focusId}"]`)?.focus();
              });
            }
          }),
        );
      }),
    ),
);
