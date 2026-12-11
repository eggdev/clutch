import type { SlideToUnlockOptions } from '@repo/design-system/ui/slide-to-unlock-options';
import {
  cancelSlide,
  deriveSlideToUnlock,
  dragSlide,
  grabSlide,
  keySlide,
  measureSlide,
  panSlide,
  releaseSlide,
  settleSlide,
  slideTakesKey,
  slideToUnlockEvents,
  slideToUnlockInit,
  slideToUnlockMessage,
  slideToUnlockSpec,
} from '@repo/design-system/ui/slide-to-unlock-state';
import { slideToUnlock as slideToUnlockStyles } from '@repo/design-system/ui/styles/micro-craft';
import { icon } from '@repo/design-system/ui/web/icon';
import { microCraftWeb } from '@repo/design-system/ui/web/internal/micro-craft.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Check, ChevronsRight } from 'lucide';

/**
 * Follows the pointer that grabs the handle. The handle keeps the pointer
 * wherever it goes, and reports the share of the track that its left edge
 * has covered, so the Model never reads the DOM.
 */
const watchDrag = Mount.makeStream(
  'SlideToUnlockDrag',
  { args: { enabled: Schema.Boolean } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof slideToUnlockMessage.Type>((queue) =>
      Effect.gen(function* () {
        const track = node instanceof HTMLElement ? node.closest('[data-slot="track"]') : null;
        if (!(node instanceof HTMLElement) || !(track instanceof HTMLElement)) {
          return;
        }
        let { enabled } = first;
        let drag: { readonly id: number; readonly grab: number } | undefined;
        const abort = new AbortController();
        const listen = { signal: abort.signal };
        const fraction = (event: PointerEvent, grab: number) => {
          const bounds = track.getBoundingClientRect();
          const travel = bounds.width - node.offsetWidth;
          return travel > 0 ? (event.clientX - grab - bounds.left) / travel : 0;
        };
        node.addEventListener(
          'pointerdown',
          (event) => {
            if (
              !enabled ||
              drag !== undefined ||
              !event.isPrimary ||
              (event.pointerType === 'mouse' && event.button !== 0)
            ) {
              return;
            }
            event.preventDefault();
            node.focus({ preventScroll: true });
            node.setPointerCapture(event.pointerId);
            drag = { id: event.pointerId, grab: event.clientX - node.getBoundingClientRect().left };
            Queue.offerUnsafe(queue, slideToUnlockMessage.Grabbed());
            Queue.offerUnsafe(
              queue,
              slideToUnlockMessage.Dragged({ fraction: fraction(event, drag.grab) }),
            );
          },
          listen,
        );
        node.addEventListener(
          'pointermove',
          (event) => {
            if (drag !== undefined && event.pointerId === drag.id) {
              Queue.offerUnsafe(
                queue,
                slideToUnlockMessage.Dragged({ fraction: fraction(event, drag.grab) }),
              );
            }
          },
          listen,
        );
        const end = (event: PointerEvent) => {
          if (drag === undefined || event.pointerId !== drag.id) {
            return;
          }
          drag = undefined;
          Queue.offerUnsafe(
            queue,
            event.type === 'pointerup'
              ? slideToUnlockMessage.Released()
              : slideToUnlockMessage.Cancelled(),
          );
        };
        node.addEventListener('pointerup', end, listen);
        node.addEventListener('pointercancel', end, listen);
        node.addEventListener('lostpointercapture', end, listen);
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) =>
            Effect.sync(() => {
              ({ enabled } = next);
            }),
          ),
        );
        yield* Effect.addFinalizer(() => Effect.sync(() => abort.abort()));
      }),
    ),
);

const SlideToUnlockControl = Html.component(slideToUnlockSpec).make({
  init: ($) => slideToUnlockInit($.props),
  update: {
    Grabbed: ($) => $.evolve(grabSlide(settleSlide($.props, $.model), $.props.disabled)),
    Dragged: ($, { fraction }) => $.evolve(dragSlide(settleSlide($.props, $.model), fraction)),
    Panned: ($, { dx }) => $.evolve(panSlide(settleSlide($.props, $.model), dx)),
    Measured: ($, { travel }) => $.evolve(measureSlide($.model, travel)),
    Released: ($) => {
      const step = releaseSlide(settleSlide($.props, $.model));
      const next = $.evolve(step.model);
      return step.event === 'Unlocked' ? next.emit(slideToUnlockEvents.Unlocked()) : next;
    },
    Cancelled: ($) => $.evolve(cancelSlide(settleSlide($.props, $.model))),
    Key: ($, { key }) => {
      const step = keySlide(settleSlide($.props, $.model), key, $.props.disabled);
      const next = $.evolve(step.model);
      if (step.event === 'Unlocked') {
        return next.emit(slideToUnlockEvents.Unlocked());
      }
      return step.event === 'Reset' ? next.emit(slideToUnlockEvents.Reset()) : next;
    },
  },
  parts: (p, model) => {
    const derived = deriveSlideToUnlock(p.props, model);
    const settled = settleSlide(p.props, model);
    return {
      ...derived,
      handle: p.part('div', (div) =>
        div
          .onMount(watchDrag({ enabled: !derived.unlocked && !derived.disabled }))
          .on(
            'keydown',
            ({ key }) =>
              !derived.disabled && slideTakesKey(settled, key)
                ? slideToUnlockMessage.Key({ key })
                : undefined,
            { preventDefault: true },
          ),
      ),
    };
  },
});

export function slideToUnlock<M>(h: Html.H<M>, options: SlideToUnlockOptions<M>) {
  const label = options.label ?? 'Slide to unlock';
  const unlockedLabel = options.unlockedLabel ?? 'Unlocked';
  return SlideToUnlockControl(h, {
    key: options.key,
    props: {
      label,
      unlockedLabel,
      ...(options.locked === undefined ? {} : { locked: options.locked }),
      disabled: options.disabled ?? false,
    },
    onEmit: {
      Unlocked: () => options.onUnlock?.(),
      Reset: () => options.onReset?.(),
    },
    view: (parts) =>
      h.div
        .attr('data-slot', 'slide-to-unlock')
        .attr('data-state', parts.unlocked ? 'unlocked' : 'locked')
        .class(stylex.props(slideToUnlockStyles.root).className, options.className)
        .children(
          h.div
            .key('track')
            .attr('data-slot', 'track')
            .class(stylex.props(slideToUnlockStyles.track).className)
            .children(
              h.span
                .key('label')
                .attr('aria-hidden', 'true')
                .class(
                  stylex.props(
                    slideToUnlockStyles.label,
                    microCraftWeb.slideText,
                    microCraftWeb.slideShimmer,
                  ).className,
                )
                .style({ opacity: String(parts.labelOpacity) })
                .children(label),
              h.span
                .key('done')
                .attr('aria-hidden', 'true')
                .class(stylex.props(slideToUnlockStyles.done, microCraftWeb.slideText).className)
                .style({ opacity: String(parts.doneOpacity) })
                .children(unlockedLabel),
              h.div
                .key('rail')
                .class(stylex.props(microCraftWeb.slideRail).className)
                .children(
                  h.div
                    .key('mover')
                    .class(
                      stylex.props(
                        microCraftWeb.slideMover,
                        !parts.dragging && microCraftWeb.slideSettle,
                      ).className,
                    )
                    .style({ transform: `translateX(${Math.round(parts.progress * 1000) / 10}%)` })
                    .children(
                      parts
                        .handle(h.div)
                        .key('handle')
                        .attrs({
                          role: 'slider',
                          tabindex: parts.disabled ? '-1' : '0',
                          'aria-label': label,
                          'aria-valuemin': '0',
                          'aria-valuemax': '100',
                          'aria-valuenow': String(parts.valueNow),
                          'aria-valuetext': parts.valueText,
                          'aria-orientation': 'horizontal',
                          'aria-disabled': parts.disabled ? 'true' : undefined,
                          draggable: 'false',
                        })
                        .class(
                          stylex.props(
                            slideToUnlockStyles.handle,
                            microCraftWeb.slideHandle,
                            parts.dragging && microCraftWeb.slideGrabbing,
                            parts.disabled && microCraftWeb.slideDisabled,
                          ).className,
                        )
                        .children(
                          icon(h, {
                            icon: parts.unlocked ? Check : ChevronsRight,
                            size: 20,
                            className: stylex.props(microCraftWeb.pointerNone).className,
                          }),
                        ),
                    ),
                ),
            ),
          h.span
            .key('status')
            .attrs({ role: 'status', 'aria-live': 'polite' })
            .class(stylex.props(microCraftWeb.srOnly).className)
            .children(parts.announcement),
        ),
  });
}
