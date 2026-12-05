import { DrawerMessage } from '@repo/design-system/ui/drawer-state';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

function scrollsBeforeDrawer(el: Element, panel: HTMLElement, vertical: boolean) {
  let target: Element | null = el;
  while (target && target !== panel) {
    if (vertical ? target.scrollTop > 0 : target.scrollLeft > 0) {
      return true;
    }
    target = target.parentElement;
  }
  return false;
}
function scaleDrawerBackground(
  doc: Document,
  width: number,
  args: { parent: string; scale: boolean; body: boolean; background: boolean },
) {
  const parent = args.parent ? doc.querySelector<HTMLElement>(`#${CSS.escape(args.parent)}`) : null;
  const wrapper =
    parent ?? (args.scale ? doc.querySelector<HTMLElement>('[data-vaul-drawer-wrapper]') : null);
  const originalBackground = doc.body.style.backgroundColor;
  const originalScale = wrapper?.style.scale ?? '';
  const originalTranslate = wrapper?.style.translate ?? '';
  const originalOrigin = wrapper?.style.transformOrigin ?? '';
  const originalRadius = wrapper?.style.borderRadius ?? '';
  if (wrapper) {
    wrapper.style.transformOrigin = 'center top';
    wrapper.style.scale = String(1 - 16 / width);
    wrapper.style.translate = parent ? '0 -16px' : '0 calc(env(safe-area-inset-top) + 14px)';
    wrapper.style.borderRadius = '8px';
    if (!parent && args.body && args.background) {
      doc.body.style.backgroundColor = 'black';
    }
  }
  return () => {
    if (wrapper) {
      wrapper.style.scale = originalScale;
      wrapper.style.translate = originalTranslate;
      wrapper.style.transformOrigin = originalOrigin;
      wrapper.style.borderRadius = originalRadius;
    }
    if (wrapper && !parent && args.body && args.background) {
      doc.body.style.backgroundColor = originalBackground;
    }
  };
}

export const drawerInteraction = Mount.makeStream(
  'DrawerInteraction',
  {
    args: {
      direction: Schema.String,
      handleOnly: Schema.Boolean,
      uid: Schema.String,
      parent: Schema.String,
      scale: Schema.Boolean,
      background: Schema.Boolean,
      body: Schema.Boolean,
      lock: Schema.Number,
    },
  },
  (root: unknown, args) =>
    Stream.callback<typeof DrawerMessage.Type>((queue) =>
      Effect.gen(function* () {
        if (!(root instanceof HTMLElement)) {
          return;
        }
        const panel = root.querySelector<HTMLElement>('[data-vaul-drawer]');
        if (!panel) {
          return;
        }
        const win = panel.ownerDocument.defaultView;
        if (!win) {
          return;
        }
        const doc = panel.ownerDocument;
        const vertical = args.direction === 'bottom' || args.direction === 'top';

        const measure = () => {
          const extent = vertical ? panel.offsetHeight : panel.offsetWidth;
          Queue.offerUnsafe(
            queue,
            DrawerMessage.Measure({ width: win.innerWidth, height: win.innerHeight, extent }),
          );
        };
        const observer = new ResizeObserver(measure);
        observer.observe(panel);
        measure();
        const abort = new AbortController();
        const opts = { signal: abort.signal };
        win.addEventListener('resize', measure, opts);
        let press:
          | { id: number; at: number; x: number; y: number; dragging: boolean; target: Element }
          | undefined;
        let ignoreClick = false;
        let lastScroll = -Infinity;
        panel.addEventListener(
          'scroll',
          (event) => {
            lastScroll = event.timeStamp;
          },
          { ...opts, capture: true },
        );
        panel.addEventListener(
          'pointerdown',
          (e) => {
            if (!e.isPrimary || e.button !== 0 || !(e.target instanceof Element) || press) {
              return;
            }
            if (
              e.target.closest('[data-vaul-drawer]') !== panel ||
              e.target.closest('[data-vaul-no-drag],input,textarea,select,[contenteditable=true]')
            ) {
              return;
            }
            if (args.handleOnly && !e.target.closest('[data-vaul-handle]')) {
              return;
            }
            press = {
              id: e.pointerId,
              at: e.timeStamp,
              x: e.clientX,
              y: e.clientY,
              dragging: false,
              target: e.target,
            };
            ignoreClick = false;
          },
          opts,
        );
        const delta = (e: PointerEvent, start: { x: number; y: number }) =>
          vertical ? e.clientY - start.y : e.clientX - start.x;
        doc.addEventListener(
          'pointermove',
          (e) => {
            if (!press || press.id !== e.pointerId) {
              return;
            }
            const d = delta(e, press);
            if (!press.dragging) {
              const cross = vertical ? e.clientX - press.x : e.clientY - press.y;
              const threshold = e.pointerType === 'touch' ? 10 : 2;
              if (Math.abs(cross) > Math.max(threshold, Math.abs(d))) {
                press = undefined;
                return;
              }
              if (Math.abs(d) < threshold) {
                return;
              }
              const towardOpen =
                args.direction === 'bottom' || args.direction === 'right' ? d < 0 : d > 0;
              if (vertical && towardOpen && panel.dataset['vaulSnapPoints'] !== 'true') {
                press = undefined;
                return;
              }
              if (
                scrollsBeforeDrawer(press.target, panel, vertical) ||
                e.timeStamp - lastScroll < args.lock
              ) {
                press = undefined;
                return;
              }
              press.dragging = true;
              panel.setPointerCapture(e.pointerId);
            }
            if (e.cancelable) {
              e.preventDefault();
            }
            Queue.offerUnsafe(queue, DrawerMessage.Move({ delta: d }));
          },
          { ...opts, passive: false },
        );
        doc.addEventListener(
          'pointerup',
          (e) => {
            if (!press || e.pointerId !== press.id) {
              return;
            }
            if (press.dragging) {
              const d = delta(e, press);
              Queue.offerUnsafe(
                queue,
                DrawerMessage.Release({
                  delta: d,
                  velocity: Math.abs(d) / Math.max(1, e.timeStamp - press.at),
                }),
              );
              ignoreClick = true;
            }
            press = undefined;
          },
          opts,
        );
        doc.addEventListener(
          'pointercancel',
          (e) => {
            if (e.pointerId === press?.id) {
              press = undefined;
              Queue.offerUnsafe(queue, DrawerMessage.Cancel());
            }
          },
          opts,
        );
        panel.addEventListener(
          'click',
          (e) => {
            if (ignoreClick) {
              ignoreClick = false;
              e.preventDefault();
              e.stopImmediatePropagation();
            } else if (
              e.target instanceof Element &&
              e.target.closest('[data-vaul-handle]:not([data-vaul-prevent-cycle])')
            ) {
              Queue.offerUnsafe(queue, DrawerMessage.Cycle());
            }
          },
          { ...opts, capture: true },
        );
        const restoreBackground = scaleDrawerBackground(doc, win.innerWidth, args);
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            abort.abort();
            observer.disconnect();
            restoreBackground();
          }),
        );
      }),
    ),
);
