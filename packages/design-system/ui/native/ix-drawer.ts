import { AccessibilityInfo, Modal, Pan, Pressable, SafeArea } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxDrawerOptions } from '@repo/design-system/ui/ix-drawer-options';
import {
  clampIxDrawerDrag,
  ixDrawerDefaults,
  ixDrawerEvent,
  ixDrawerMessage,
  ixDrawerScrimOpacity,
  ixDrawerSpec,
  shouldDismissIxDrawerDrag,
  shouldDismissIxDrawerReason,
} from '@repo/design-system/ui/ix-drawer-state';
import { Icon } from '@repo/design-system/ui/native/icon';
import { ixDrawer } from '@repo/design-system/ui/native/styles/ix-drawer';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Effect } from 'effect';
import { constUndefined } from 'effect/Function';
import { Command, Component } from 'effect/ui';
import type { View } from 'effect/ui';
import { X } from 'lucide';

const titleRef = Native.ref('IxDrawerTitle');
const focusTitle = Command.make('IxDrawerFocusTitle', {}, () =>
  AccessibilityInfo.focus(titleRef).pipe(Effect.as(Component.noop)),
);

const Control = Native.component(ixDrawerSpec).make({
  init: () => ({ dragOffset: 0, dragging: false }),
  update: {
    Shown: ($) => $.run(focusTitle.make()),
    DismissRequested: ($, { reason }) =>
      shouldDismissIxDrawerReason(reason, $.props.dismissOnScrimClick)
        ? $.evolve({ dragOffset: 0, dragging: false }).emit(
            ixDrawerEvent.OpenChanged({ open: false }),
          )
        : $.model,
    DragMove: ($, { delta }) =>
      $.evolve({
        dragOffset: clampIxDrawerDrag($.props.side, delta),
        dragging: true,
      }),
    DragEnd: ($, { delta, velocity }) => {
      const dismiss = shouldDismissIxDrawerDrag(
        $.props.side,
        delta,
        velocity * 1000,
        $.props.width,
      );
      const next = $.evolve({ dragOffset: 0, dragging: false });
      return dismiss ? next.emit(ixDrawerEvent.OpenChanged({ open: false })) : next;
    },
    DragCancel: ($) => $.evolve({ dragOffset: 0, dragging: false }),
  },
  parts: (p, model) => ({
    open: p.props.open,
    dragOffset: model.dragOffset,
    id: p.id('ix-drawer'),
    close: p.part('view', (b) =>
      Pressable(
        { view: b },
        { onPress: ixDrawerMessage.DismissRequested({ reason: 'close-press' }) },
      )
        .prop('accessible', true)
        .prop('accessibilityRole', 'button'),
    ),
    backdrop: p.part('view', (b) =>
      Pressable(
        { view: b },
        { onPress: ixDrawerMessage.DismissRequested({ reason: 'outside-press' }) },
      ).prop('accessible', false),
    ),
    portal: p.part((b) =>
      b
        .on('requestClose', ixDrawerMessage.DismissRequested({ reason: 'close-watcher' }))
        .on('show', ixDrawerMessage.Shown()),
    ),
    gesture: p.part('view', (b) =>
      Pan(
        { view: b },
        {
          props: { axis: 'x', threshold: 5, capture: false },
          onMove: (g) => ixDrawerMessage.DragMove({ delta: g.dx }),
          onEnd: (g) => ixDrawerMessage.DragEnd({ delta: g.dx, velocity: g.vx }),
          onCancel: () => ixDrawerMessage.DragCancel(),
        },
      ),
    ),
    title: p.part('text', (b) => b.ref(titleRef)),
  }),
});

export function IxDrawer<M, R = never>(
  h: ThemedH<M>,
  options: IxDrawerOptions<M, Exclude<View.Content<M, R>, View.Text>>,
): View.Child<M, R> {
  const defaults = ixDrawerDefaults(options);
  const styles = ixDrawer(h.reads.theme);
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      open: options.open,
      side: defaults.side,
      width: defaults.width,
      modal: defaults.modal,
      dismissOnScrimClick: defaults.dismissOnScrimClick,
    },
    onEmit: {
      OpenChanged: ({ open }) => options.onOpenChange(open),
    },
    view: (p) => {
      if (!p.open) {
        return h.view;
      }
      const opacity = ixDrawerScrimOpacity(p.dragOffset, defaults.width);
      const backdrop = h.view.style({ ...styles.backdrop.view, opacity });
      const panel = p.gesture(
        h.view
          .prop('accessibilityViewIsModal', defaults.modal)
          .prop('accessibilityLabelledBy', p.id)
          .prop('data-slot', 'ix-drawer')
          .prop('data-side', defaults.side)
          .style({
            ...styles.panel.view,
            ...styles[defaults.side].view,
            width: defaults.width,
            maxWidth: '90%',
            transform: [{ translateX: p.dragOffset }],
          })
          .children(
            SafeArea(h)
              .style({ flex: 1 })
              .children(
                h.view.style(styles.header.view).children(
                  h.view
                    .style(styles.headerText.view)
                    .children(
                      p
                        .title(h.text)
                        .prop('nativeID', p.id)
                        .prop('accessibilityRole', 'header')
                        .style(styles.title.text)
                        .children(options.title),
                      options.description === undefined
                        ? false
                        : h.text.style(styles.description.text).children(options.description),
                    ),
                  p
                    .close(h.view)
                    .prop('accessibilityLabel', defaults.closeLabel)
                    .style(styles.closeButton.view)
                    .children(Icon(h, { icon: X, size: 14, color: h.reads.theme.fgMuted })),
                ),
                h.view.style(styles.body.view).children(options.children),
                options.footer === undefined
                  ? false
                  : h.view.style(styles.footer.view).children(options.footer),
              ),
          ),
      );
      return h.view.children(
        p
          .portal(
            Modal(h, {
              transparent: true,
              onRequestClose: constUndefined,
              animationType: h.reads.theme.reducedMotion ? 'none' : 'fade',
            }),
          )
          .children(
            h.view
              .style({ flex: 1 })
              .children(defaults.dismissOnScrimClick ? p.backdrop(backdrop) : backdrop, panel),
          ),
      );
    },
  });
}
