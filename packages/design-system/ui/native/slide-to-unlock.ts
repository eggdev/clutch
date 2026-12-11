import { LayoutAnimation, Pan } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import { slideToUnlock as slideToUnlockStyles } from '@repo/design-system/ui/native/styles/micro-craft';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { SlideToUnlockOptions } from '@repo/design-system/ui/slide-to-unlock-options';
import {
  SLIDE_HANDLE_STEPS,
  cancelSlide,
  deriveSlideToUnlock,
  dragSlide,
  grabSlide,
  keySlide,
  measureSlide,
  panSlide,
  releaseSlide,
  settleSlide,
  slideToUnlockEvents,
  slideToUnlockInit,
  slideToUnlockMessage,
  slideToUnlockSpec,
} from '@repo/design-system/ui/slide-to-unlock-state';
import { Check, ChevronsRight } from 'lucide';

const SlideToUnlockControl = Native.component({
  ...slideToUnlockSpec,
  reads: nativeThemeReads,
}).make({
  init: ($) => slideToUnlockInit($.props),
  update: {
    Grabbed: ($) => $.evolve(grabSlide(settleSlide($.props, $.model), $.props.disabled)),
    Dragged: ($, { fraction }) => $.evolve(dragSlide(settleSlide($.props, $.model), fraction)),
    Panned: ($, { dx }) => $.evolve(panSlide(settleSlide($.props, $.model), dx)),
    Measured: ($, { travel }) => $.evolve(measureSlide($.model, travel)),
    Released: ($) => {
      const step = releaseSlide(settleSlide($.props, $.model));
      const base = $.evolve(step.model);
      const next = step.event === 'Unlocked' ? base.emit(slideToUnlockEvents.Unlocked()) : base;
      return $.reads.theme.reducedMotion ? next : next.viewTransition([LayoutAnimation.spring]);
    },
    Cancelled: ($) => {
      const next = $.evolve(cancelSlide(settleSlide($.props, $.model)));
      return $.reads.theme.reducedMotion ? next : next.viewTransition([LayoutAnimation.spring]);
    },
    Key: ($, { key }) => {
      const step = keySlide(settleSlide($.props, $.model), key, $.props.disabled);
      const base = $.evolve(step.model);
      let next = base;
      if (step.event === 'Unlocked') {
        next = base.emit(slideToUnlockEvents.Unlocked());
      } else if (step.event === 'Reset') {
        next = base.emit(slideToUnlockEvents.Reset());
      }
      return $.reads.theme.reducedMotion ? next : next.viewTransition([LayoutAnimation.spring]);
    },
  },
  parts: (p, model) => {
    const derived = deriveSlideToUnlock(p.props, model);
    const handleSize = nativeMetrics.spacing * SLIDE_HANDLE_STEPS;
    return {
      ...derived,
      travel: model.travel,
      track: p.part('view', (view) =>
        view.on('layout', ({ layout }) =>
          slideToUnlockMessage.Measured({ travel: layout.width - handleSize }),
        ),
      ),
      handle: p.part('view', (view) =>
        Pan(
          { view },
          {
            props: { axis: 'x', threshold: 2 },
            onStart: () =>
              derived.disabled || derived.unlocked ? undefined : slideToUnlockMessage.Grabbed(),
            onMove: (g) => slideToUnlockMessage.Panned({ dx: g.dx }),
            onEnd: () => slideToUnlockMessage.Released(),
            onCancel: () => slideToUnlockMessage.Cancelled(),
          },
        ).on('accessibilityAction', ({ actionName }) => {
          if (actionName === 'increment') {
            return slideToUnlockMessage.Key({ key: 'ArrowRight' });
          }
          if (actionName === 'decrement') {
            return slideToUnlockMessage.Key({ key: 'ArrowLeft' });
          }
          return slideToUnlockMessage.Key({ key: derived.unlocked ? 'Home' : 'Enter' });
        }),
      ),
    };
  },
});

export function slideToUnlock<M>(h: ThemedH<M>, options: SlideToUnlockOptions<M>) {
  const { theme } = h.reads;
  const styles = slideToUnlockStyles(theme);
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
      h.view.style(styles.root.view).children(
        parts
          .track(h.view)
          .key('track')
          .style(styles.track.view)
          .children(
            h.text
              .key('label')
              .prop('accessibilityElementsHidden', true)
              .style({ ...styles.label.view, ...styles.label.text, opacity: parts.labelOpacity })
              .children(label),
            h.view
              .key('done')
              .prop('pointerEvents', 'none')
              .prop('accessibilityElementsHidden', true)
              .style({ ...styles.done.view, opacity: parts.doneOpacity })
              .children(h.text.style(styles.done.text).children(unlockedLabel)),
            parts
              .handle(h.view)
              .key('handle')
              .prop('accessible', true)
              .prop('accessibilityRole', 'adjustable')
              .prop('accessibilityLabel', label)
              .prop('accessibilityValue', {
                min: 0,
                max: 100,
                now: parts.valueNow,
                text: parts.valueText,
              })
              .prop('accessibilityState', { disabled: parts.disabled })
              .prop('accessibilityActions', [
                { name: 'increment' },
                { name: 'decrement' },
                { name: 'activate' },
              ])
              .style({
                ...styles.handle.view,
                left: parts.progress * parts.travel,
                ...(parts.disabled && { opacity: 0.5 }),
              })
              .children(
                icon(h, {
                  icon: parts.unlocked ? Check : ChevronsRight,
                  size: 20,
                  color: theme.onAccent,
                }),
              ),
          ),
      ),
  });
}
