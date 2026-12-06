import type { IxNewItemsPillOptions } from '@repo/design-system/ui/ix-new-items-pill-options';
import {
  formatNewItemsPhrase,
  isNewItemsAnchorBottom,
  ixNewItemsArrowIcon,
  ixNewItemsPillEvents,
  ixNewItemsPillMessage,
  ixNewItemsPillSpec,
} from '@repo/design-system/ui/ix-new-items-pill-state';
import { ixNewItemsPill } from '@repo/design-system/ui/styles/ix-new-items-pill';
import { Icon } from '@repo/design-system/ui/web/icon';
import { ixLiveWeb } from '@repo/design-system/ui/web/internal/ix-live.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const IxNewItemsPillControl = Html.component(ixNewItemsPillSpec).make({
  init: () => null,
  update: {
    Pressed: ($) => $.emit(ixNewItemsPillEvents.Flushed({ count: $.props.count })),
  },
  parts: (p) => ({
    button: p.part('button', (button) => button.on('click', ixNewItemsPillMessage.Pressed())),
  }),
});

export function IxNewItemsPill<M>(h: Html.H<M>, options: IxNewItemsPillOptions<M>) {
  const anchor = options.anchor ?? 'top';
  const max = options.max ?? 99;
  const present = options.count > 0;
  const phrase = formatNewItemsPhrase(options.count, max, options.label);
  const bottom = isNewItemsAnchorBottom(anchor);

  return IxNewItemsPillControl(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: { count: options.count, anchor, max },
    onEmit: {
      Flushed: ({ count }) => options.onFlush?.(count),
    },
    view: (parts) =>
      h.div
        .attrs({ 'data-anchor': anchor, 'data-present': String(present) })
        .class(
          stylex.props(
            ixNewItemsPill.root,
            bottom ? ixNewItemsPill.anchorBottom : ixNewItemsPill.anchorTop,
            ixLiveWeb.pillRoot,
          ).className,
          options.className,
        )
        .children(
          present
            ? parts
                .button(
                  h.button
                    .attrs({ type: 'button', 'aria-label': phrase })
                    .class(
                      stylex.props(
                        ixNewItemsPill.button,
                        ixLiveWeb.interactive,
                        ixLiveWeb.pillButton,
                      ).className,
                    ),
                )
                .children(
                  h.span
                    .attr('aria-hidden', 'true')
                    .class(
                      stylex.props(ixNewItemsPill.icon, bottom && ixLiveWeb.pillArrowBottom)
                        .className,
                    )
                    .children(Icon(h, { icon: ixNewItemsArrowIcon, size: 14, strokeWidth: 2 })),
                  h.span
                    .attr('aria-hidden', 'true')
                    .class(stylex.props(ixNewItemsPill.label, ixLiveWeb.tabular).className)
                    .children(phrase),
                )
            : null,
          h.span
            .attrs({ role: 'status', 'aria-live': 'polite' })
            .class(stylex.props(ixLiveWeb.srOnly).className)
            .children(present ? phrase : ''),
        ),
  });
}
