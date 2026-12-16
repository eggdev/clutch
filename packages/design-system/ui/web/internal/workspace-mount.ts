import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';

function guardExit(win: Window) {
  // A pending write and an unsaved editor can overlap, so each owns its listener.
  const warn = (event: BeforeUnloadEvent) => {
    if (event.currentTarget === win) {
      event.preventDefault();
    }
  };
  return (active: boolean) => {
    if (active) {
      win.addEventListener('beforeunload', warn);
    } else {
      win.removeEventListener('beforeunload', warn);
    }
  };
}

/** A page unload would lose writes that have not been acknowledged yet. */
export const pending = Mount.make(
  'WorkspacePending',
  { args: { active: Schema.Boolean } },
  (node: unknown, args, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement) || !node.ownerDocument.defaultView) {
        return Component.noop;
      }
      const guard = guardExit(node.ownerDocument.defaultView);
      guard(args.active);
      yield* Effect.addFinalizer(() => Effect.sync(() => guard(false)));
      yield* Stream.runForEach(changes, ({ active }) => Effect.sync(() => guard(active)));
      return Component.noop;
    }).pipe(Effect.scoped),
);

/** Keyboard search and touch search both focus the collection's single field. */
export const search = Mount.make(
  'WorkspaceSearch',
  { args: { open: Schema.Boolean, shortcut: Schema.String } },
  (node: unknown, args, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return Component.noop;
      }
      const field = node.querySelector('input');
      const doc = node.ownerDocument;
      const shortcut = (event: KeyboardEvent) => {
        if (
          event.key !== args.shortcut ||
          event.ctrlKey ||
          event.metaKey ||
          event.altKey ||
          doc.querySelector('dialog[open]') ||
          (event.target instanceof Element &&
            event.target.closest('input,textarea,[contenteditable]'))
        ) {
          return;
        }
        if (field?.getClientRects().length) {
          event.preventDefault();
          field.focus();
        }
      };
      const clear = (event: MouseEvent) => {
        if (event.target instanceof Element && event.target.closest('.workspace-clear')) {
          field?.focus();
        }
      };
      doc.addEventListener('keydown', shortcut);
      node.addEventListener('click', clear);
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          doc.removeEventListener('keydown', shortcut);
          node.removeEventListener('click', clear);
        }),
      );
      let { open } = args;
      if (open) {
        field?.focus();
      }
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (open === next.open) {
            return;
          }
          ({ open } = next);
          if (open) {
            field?.focus();
          } else {
            node.closest('.workspace')?.querySelector<HTMLElement>('.workspace-finder')?.focus();
          }
        }),
      );
      return Component.noop;
    }).pipe(Effect.scoped),
);

function drag(panel: HTMLDialogElement, close: () => void, signal: AbortSignal) {
  const bar = panel.querySelector<HTMLElement>('.workspace-bar');
  const grip = panel.querySelector<HTMLElement>('.workspace-grip');
  if (!bar || !grip) {
    return;
  }
  const reset = () => {
    delete panel.dataset['dragging'];
    panel.style.removeProperty('transform');
  };
  let start: { id: number; y: number } | undefined;
  bar.addEventListener(
    'pointerdown',
    (event) => {
      if (
        !event.isPrimary ||
        event.button !== 0 ||
        !grip.getClientRects().length ||
        (event.target instanceof Element && event.target.closest('button,a,input'))
      ) {
        return;
      }
      start = { id: event.pointerId, y: event.clientY };
      bar.setPointerCapture(event.pointerId);
      panel.dataset['dragging'] = '';
    },
    { signal },
  );
  bar.addEventListener(
    'pointermove',
    (event) => {
      if (start?.id === event.pointerId) {
        panel.style.transform = `translateY(${Math.max(0, event.clientY - start.y)}px)`;
      }
    },
    { signal },
  );
  bar.addEventListener(
    'pointerup',
    (event) => {
      if (start?.id !== event.pointerId) {
        return;
      }
      const moved = event.clientY - start.y;
      start = undefined;
      reset();
      if (moved > Math.min(144, panel.offsetHeight / 4)) {
        close();
      }
    },
    { signal },
  );
  bar.addEventListener(
    'lostpointercapture',
    () => {
      start = undefined;
      reset();
    },
    { signal },
  );
}

function focusPanel(node: HTMLDialogElement, menu: boolean) {
  const selector = menu
    ? '.workspace-popover button, .workspace-popover a'
    : '[autofocus], .workspace-reader button';
  const target =
    node.querySelector<HTMLElement>(selector) ??
    node.querySelector<HTMLElement>('.workspace-tools [aria-expanded]') ??
    node.querySelector<HTMLElement>('.workspace-close');
  target?.focus({ preventScroll: true });
}

/** The sheet owns a history entry while it covers the list. A refused close leaves that entry active. */
export const detail = Mount.make(
  'WorkspaceDetail',
  { args: { dirty: Schema.Boolean, title: Schema.String, menu: Schema.Boolean } },
  (node: unknown, args, changes) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLDialogElement)) {
        return Component.noop;
      }
      const win = node.ownerDocument.defaultView;
      if (!win) {
        return Component.noop;
      }
      const { history } = win;
      const abort = new AbortController();
      const { signal } = abort;
      const close = () => node.querySelector<HTMLButtonElement>('.workspace-close')?.click();
      const push = () => history.pushState({ ...history.state, workspaceDetail: true }, '');
      let current = args;
      push();
      if (args.menu) {
        focusPanel(node, true);
      }
      win.addEventListener(
        'popstate',
        () => {
          close();
          win.requestAnimationFrame(() => {
            if (!signal.aborted && !history.state?.workspaceDetail) {
              push();
            }
          });
        },
        { signal },
      );
      const guard = guardExit(win);
      guard(args.dirty);
      node.addEventListener(
        'click',
        (event) => {
          if (event.target !== node) {
            return;
          }
          const box = node.getBoundingClientRect();
          if (
            event.clientY < box.top ||
            event.clientY > box.bottom ||
            event.clientX < box.left ||
            event.clientX > box.right
          ) {
            close();
          }
        },
        { signal },
      );
      drag(node, close, signal);
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          guard(false);
          abort.abort();
          if (history.state?.workspaceDetail) {
            history.back();
          }
        }),
      );
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (current.menu !== next.menu || current.title !== next.title) {
            focusPanel(node, next.menu);
          }
          guard(next.dirty);
          current = next;
        }),
      );
      return Component.noop;
    }).pipe(Effect.scoped),
);
