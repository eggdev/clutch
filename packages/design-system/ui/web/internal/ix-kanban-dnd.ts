import { ixKanbanMessage } from '@repo/design-system/ui/ix-kanban-state';
import type { IxKanbanMessage } from '@repo/design-system/ui/ix-kanban-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

function isReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function findCardElement(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) {
    return null;
  }
  if (target.closest('button, a, input, textarea, select')) {
    return null;
  }
  const card = target.closest('[data-slot="kanban-item"]');
  return card instanceof HTMLElement ? card : null;
}

function hitColumn(root: HTMLElement, x: number, y: number): { id: string; index: number } | null {
  const columns = [...root.querySelectorAll<HTMLElement>('[data-slot="kanban-column"]')];
  let bestCol: HTMLElement | null = null;
  let bestDist = Number.POSITIVE_INFINITY;

  for (const col of columns) {
    if (col.dataset['disabled'] === 'true') {
      continue;
    }
    const rect = col.getBoundingClientRect();
    const inside = x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
    if (inside) {
      bestCol = col;
      break;
    }
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dist = Math.hypot(x - cx, y - cy);
    if (dist < bestDist) {
      bestDist = dist;
      bestCol = col;
    }
  }

  if (!bestCol) {
    return null;
  }
  const colId = bestCol.dataset['value'];
  if (!colId) {
    return null;
  }

  const cards = [...bestCol.querySelectorAll<HTMLElement>('[data-slot="kanban-item"]')];
  let index = cards.length;
  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    if (!card) {
      continue;
    }
    const rect = card.getBoundingClientRect();
    if (y < rect.top + rect.height / 2) {
      index = i;
      break;
    }
  }
  return { id: colId, index };
}

function clearTransform(el: HTMLElement) {
  el.style.transform = '';
  el.style.zIndex = '';
}

function keyDirection(key: string): 'up' | 'down' | 'left' | 'right' | undefined {
  switch (key) {
    case 'ArrowUp': {
      return 'up';
    }
    case 'ArrowDown': {
      return 'down';
    }
    case 'ArrowLeft': {
      return 'left';
    }
    case 'ArrowRight': {
      return 'right';
    }
    default: {
      return undefined;
    }
  }
}

export const ixKanbanDnd = Mount.makeStream(
  'IxKanbanDnd',
  {
    args: {
      disabled: Schema.Boolean,
      grabbedId: Schema.NullOr(Schema.String),
    },
  },
  (node: unknown, args, changes) =>
    Stream.callback<IxKanbanMessage>((queue) =>
      Effect.gen(function* () {
        if (!(node instanceof HTMLElement)) {
          return;
        }
        let current = args;
        let heldId = args.grabbedId;
        let drag: {
          readonly itemId: string;
          readonly el: HTMLElement;
          readonly startX: number;
          readonly startY: number;
          active: boolean;
          lastOver: string | null;
        } | null = null;

        const onPointerMove = (event: PointerEvent) => {
          if (!drag) {
            return;
          }
          const dx = event.clientX - drag.startX;
          const dy = event.clientY - drag.startY;
          if (!drag.active) {
            if (Math.hypot(dx, dy) < 6) {
              return;
            }
            drag.active = true;
            Queue.offerUnsafe(queue, ixKanbanMessage.DragStart({ itemId: drag.itemId }));
          }
          if (!isReducedMotion()) {
            drag.el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
            drag.el.style.zIndex = '20';
          }
          const hit = hitColumn(node, event.clientX, event.clientY);
          const overId = hit?.id ?? null;
          if (overId !== drag.lastOver) {
            drag.lastOver = overId;
            Queue.offerUnsafe(queue, ixKanbanMessage.DragOver({ columnId: overId }));
          }
        };

        const onPointerEnd = (event: PointerEvent | null) => {
          if (!drag) {
            return;
          }
          const finished = drag;
          drag = null;
          window.removeEventListener('pointermove', onPointerMove);
          window.removeEventListener('pointerup', onPointerEnd);
          window.removeEventListener('pointercancel', onPointerEnd);
          clearTransform(finished.el);
          if (!finished.active) {
            return;
          }
          if (event && event.type === 'pointerup') {
            const hit = hitColumn(node, event.clientX, event.clientY);
            if (hit) {
              Queue.offerUnsafe(
                queue,
                ixKanbanMessage.MoveCard({
                  itemId: finished.itemId,
                  toColumnId: hit.id,
                  toIndex: hit.index,
                }),
              );
            }
          }
          Queue.offerUnsafe(queue, ixKanbanMessage.DragEnd());
        };

        const onPointerDown = (event: PointerEvent) => {
          if (current.disabled || event.button !== 0 || drag !== null) {
            return;
          }
          const card = findCardElement(event.target);
          const itemId = card?.dataset['value'];
          if (!card || !itemId || card.dataset['disabled'] === 'true') {
            return;
          }
          drag = {
            itemId,
            el: card,
            startX: event.clientX,
            startY: event.clientY,
            active: false,
            lastOver: null,
          };
          window.addEventListener('pointermove', onPointerMove);
          window.addEventListener('pointerup', onPointerEnd);
          window.addEventListener('pointercancel', onPointerEnd);
        };

        const onKeyDown = (event: KeyboardEvent) => {
          if (current.disabled) {
            return;
          }
          const card = findCardElement(event.target);
          const itemId = card?.dataset['value'];
          if (!card || !itemId || card.dataset['disabled'] === 'true') {
            return;
          }
          if (event.key === ' ' || event.key === 'Enter') {
            event.preventDefault();
            if (heldId === itemId) {
              heldId = null;
              Queue.offerUnsafe(queue, ixKanbanMessage.Drop());
            } else {
              heldId = itemId;
              Queue.offerUnsafe(queue, ixKanbanMessage.Grab({ itemId }));
            }
            return;
          }
          if (event.key === 'Escape' && heldId !== null) {
            event.preventDefault();
            heldId = null;
            Queue.offerUnsafe(queue, ixKanbanMessage.Cancel());
            return;
          }
          const direction = keyDirection(event.key);
          if (direction && heldId === itemId) {
            event.preventDefault();
            Queue.offerUnsafe(
              queue,
              ixKanbanMessage.StepCard({ itemId, direction, keepGrabbed: true }),
            );
          }
        };

        node.addEventListener('pointerdown', onPointerDown);
        node.addEventListener('keydown', onKeyDown);

        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            node.removeEventListener('pointerdown', onPointerDown);
            node.removeEventListener('keydown', onKeyDown);
            onPointerEnd(null);
          }),
        );

        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            current = next;
            heldId = next.grabbedId;
          }),
        ).pipe(Effect.forkScoped);
      }),
    ),
);
