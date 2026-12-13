import { LayoutAnimation, Pan } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { icon } from '@repo/design-system/ui/native/icon';
import * as NativeTheme from '@repo/design-system/ui/native/theme';
import type { SwipeRowAction, SwipeRowOptions } from '@repo/design-system/ui/swipe-row-options';
import * as SwipeRowState from '@repo/design-system/ui/swipe-row-state';

const SwipeRowControl = Native.component({
  ...SwipeRowState.swipeRowSpec,
  reads: NativeTheme.nativeThemeReads,
}).make({
  init: () => SwipeRowState.initialSwipeRowModel(),
  update: {
    DragMoved: ($, { dx }) => {
      const dragX = SwipeRowState.applySwipeResistance(dx, $.props);
      const armed = SwipeRowState.resolveArmedSwipeSlot(dragX, $.props);
      return $.evolve({ dragX, dragging: true, armed });
    },
    DragReleased: ($, { dx, vx }) => {
      const slot = SwipeRowState.resolveSwipeRelease(dx, vx, $.props);
      const base = $.evolve({ dragX: 0, dragging: false, armed: null });
      const withEvent =
        slot === null ? base : base.emit(SwipeRowState.swipeRowEvents.Triggered({ slot }));
      return $.reads.theme.reducedMotion
        ? withEvent
        : withEvent.viewTransition([LayoutAnimation.spring]);
    },
    Clear: ($) => {
      if ($.model.dragX === 0 && !$.model.dragging && $.model.armed === null) {
        return $.model;
      }
      const next = $.evolve({ dragX: 0, dragging: false, armed: null });
      return $.reads.theme.reducedMotion ? next : next.viewTransition([LayoutAnimation.spring]);
    },
  },
  parts: (p, model) => ({
    dragX: model.dragX,
    armed: model.armed,
    surface: p.part('view', (view, enabled: boolean) =>
      enabled
        ? Pan(
            { view },
            {
              props: { axis: 'x', threshold: 10, capture: true, cancelable: false },
              onMove: (g) => SwipeRowState.swipeRowMessage.DragMoved({ dx: g.dx }),
              onEnd: (g) => SwipeRowState.swipeRowMessage.DragReleased({ dx: g.dx, vx: g.vx }),
              onCancel: () => SwipeRowState.swipeRowMessage.Clear(),
            },
          )
        : view,
    ),
  }),
});

const toneFillers: globalThis.Record<
  SwipeRowState.SwipeActionTone,
  (theme: NativeTokens.NativePalette) => string
> = {
  accent: (theme) => theme.accent,
  success: (theme) => theme.successFill,
  warning: (theme) => theme.warningFill,
  danger: (theme) => theme.danger,
};

function previewActionForDrag<M>(
  options: SwipeRowOptions<M, unknown>,
  dragX: number,
  armed: SwipeRowState.SwipeActionSlot | null,
): SwipeRowAction<M> | undefined {
  if (armed !== null) {
    return options[armed];
  }
  return dragX > 0 ? options.leadingPrimary : options.trailingPrimary;
}

/**
 * Native dual-threshold swipeable list row.
 * Leading swipe progresses status (short = primary, long = secondary); trailing
 * swipe handles reversible undo or clear actions with x-axis directional lock,
 * rubber-banding on disabled edges, and spring-back on release.
 */
export function swipeRow<M, R = never>(
  h: NativeTheme.ThemedH<M>,
  options: SwipeRowOptions<M, Native.NoTextInput<M, R>>,
) {
  const { theme } = h.reads;
  const hasLeadingPrimary = options.leadingPrimary !== undefined;
  const hasLeadingSecondary = options.leadingSecondary !== undefined;
  const hasTrailingPrimary = options.trailingPrimary !== undefined;
  const hasTrailingSecondary = options.trailingSecondary !== undefined;
  const enabled = hasLeadingPrimary || hasTrailingPrimary;

  if (!enabled) {
    return h.view.key(options.key).children(options.children);
  }

  return SwipeRowControl(h, {
    key: options.key,
    props: {
      hasLeadingPrimary,
      hasLeadingSecondary,
      hasTrailingPrimary,
      hasTrailingSecondary,
    },
    onEmit: {
      Triggered: ({ slot }) => options[slot]?.onTrigger,
    },
    view: ({ dragX, armed, surface }) => {
      const preview = dragX === 0 ? undefined : previewActionForDrag(options, dragX, armed);
      const isArmed = armed !== null && preview !== undefined;
      const isLeading = dragX > 0;
      const trayBg = isArmed ? toneFillers[preview.tone](theme) : theme.press;
      const trayFg = isArmed ? theme.onAccent : theme.fgMuted;

      return h.view
        .style({
          position: 'relative',
          overflow: 'hidden',
          backgroundColor: theme.bg,
        })
        .children(
          preview &&
            h.view
              .prop('accessible', false)
              .style({
                position: 'absolute',
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                backgroundColor: trayBg,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: isLeading ? 'flex-start' : 'flex-end',
                paddingHorizontal: NativeTokens.nativeMetrics.spacing * 5,
                gap: NativeTokens.nativeMetrics.spacing * 2,
              })
              .children(
                icon(h, { icon: preview.icon, size: isArmed ? 18 : 16, color: trayFg }),
                h.text
                  .style({
                    color: trayFg,
                    fontSize: NativeTokens.nativeMetrics.textCaption,
                    lineHeight: NativeTokens.nativeMetrics.captionLineHeight,
                    fontFamily: NativeTokens.nativeMetrics.fontFamily,
                    fontWeight: '600',
                  })
                  .children(preview.label),
              ),
          surface(h.view, true)
            .style({
              backgroundColor: theme.bg,
              transform: [{ translateX: dragX }],
            })
            .children(options.children),
        );
    },
  });
}
