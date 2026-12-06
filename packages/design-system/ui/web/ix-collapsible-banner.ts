import { disclosureChevron } from '@repo/design-system/ui/disclosure-state';
import type { IxCollapsibleBannerOptions } from '@repo/design-system/ui/ix-collapsible-banner-options';
import {
  currentIxBannerState,
  ixBannerCloseIcon,
  ixBannerNoticeIcon,
  ixCollapsibleBannerEvents,
  ixCollapsibleBannerMessage,
  ixCollapsibleBannerSpec,
  nextIxBannerToggleState,
} from '@repo/design-system/ui/ix-collapsible-banner-state';
import { ixCollapsibleBanner } from '@repo/design-system/ui/styles/ix-collapsible-banner';
import { Icon } from '@repo/design-system/ui/web/icon';
import { ixDisclosureWeb } from '@repo/design-system/ui/web/internal/ix-disclosure.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';

const escapeFold = Mount.makeStream(
  'IxBannerEscapeFold',
  { args: { open: Schema.Boolean } },
  (node: unknown, args, changes) =>
    Stream.callback<typeof ixCollapsibleBannerMessage.Type>((queue) =>
      Effect.acquireRelease(
        Effect.gen(function* () {
          if (!(node instanceof HTMLElement)) {
            return null;
          }
          let isOpen = args.open;
          const onKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'Escape' || !isOpen) {
              return;
            }
            event.stopPropagation();
            Queue.offerUnsafe(queue, ixCollapsibleBannerMessage.Folded());
          };
          node.addEventListener('keydown', onKeyDown);
          yield* Effect.forkScoped(
            Stream.runForEach(changes, (next) =>
              Effect.sync(() => {
                isOpen = next.open;
              }),
            ),
          );
          return () => node.removeEventListener('keydown', onKeyDown);
        }),
        (cleanup) => Effect.sync(() => cleanup?.()),
      ),
    ),
);

const IxBannerControl = Html.component(ixCollapsibleBannerSpec).make({
  init: ($) => ({ internal: $.props.defaultState }),
  update: {
    Toggled: ($) => {
      const current = currentIxBannerState($.props, $.model);
      const next = nextIxBannerToggleState(current);
      return ($.props.state === undefined ? $.evolve({ internal: next }) : $).emit(
        ixCollapsibleBannerEvents.StateChanged({ state: next }),
      );
    },
    Folded: ($) =>
      ($.props.state === undefined ? $.evolve({ internal: 'folded' as const }) : $).emit(
        ixCollapsibleBannerEvents.StateChanged({ state: 'folded' }),
      ),
    Dismissed: ($) =>
      ($.props.state === undefined ? $.evolve({ internal: 'dismissed' as const }) : $)
        .emit(ixCollapsibleBannerEvents.StateChanged({ state: 'dismissed' }))
        .emit(ixCollapsibleBannerEvents.Dismissed()),
  },
  parts: (p, model) => {
    const state = currentIxBannerState(p.props, model);
    return {
      state,
      titleId: p.id('title'),
      bodyId: p.id('body'),
      toggle: p.part('button', (button) =>
        button
          .on('click', ixCollapsibleBannerMessage.Toggled())
          .onMount(escapeFold({ open: state === 'open' })),
      ),
      dismiss: p.part('button', (button) =>
        button.on('click', ixCollapsibleBannerMessage.Dismissed()),
      ),
    };
  },
});

export function IxCollapsibleBanner<M, R = never>(
  h: Html.H<M>,
  options: IxCollapsibleBannerOptions<M, View.Content<M, R>>,
) {
  const dismissible = options.dismissible ?? true;
  const dismissLabel = options.dismissLabel ?? 'Dismiss notice';
  const dismissedMessage = options.dismissedMessage ?? 'Notice dismissed.';
  const hasBody = Boolean(options.description || options.children || options.action);

  return IxBannerControl(h, {
    key: options.key,
    props: {
      ...(options.state === undefined ? {} : { state: options.state }),
      defaultState: options.defaultState ?? 'open',
    },
    onEmit: {
      StateChanged: ({ state }) => options.onStateChange?.(state),
      Dismissed: () => options.onDismiss?.(),
    },
    view: (parts) => {
      const open = parts.state === 'open';
      const dismissed = parts.state === 'dismissed';
      const titleNode = h.span
        .id(parts.titleId)
        .class(stylex.props(ixCollapsibleBanner.title, ixDisclosureWeb.truncate).className)
        .children(options.title);

      return h.div.children(
        h.div
          .attrs({
            'aria-hidden': dismissed ? 'true' : undefined,
            inert: dismissed ? '' : undefined,
            'data-state': parts.state,
          })
          .class(
            stylex.props(
              ixDisclosureWeb.bannerShell,
              dismissed && ixDisclosureWeb.bannerShellDismissed,
            ).className,
          )
          .children(
            h.div.class(stylex.props(ixDisclosureWeb.collapseClip).className).children(
              h.div
                .attrs({ role: 'region', 'aria-labelledby': parts.titleId })
                .class(
                  stylex.props(ixCollapsibleBanner.card, ixDisclosureWeb.cardShadow).className,
                  options.className,
                )
                .children(
                  h.div.class(stylex.props(ixCollapsibleBanner.header).className).children(
                    h.span
                      .attr('aria-hidden', 'true')
                      .class(stylex.props(ixCollapsibleBanner.iconBadge).className)
                      .children(
                        options.icon ??
                          Icon(h, { icon: ixBannerNoticeIcon, size: 15, strokeWidth: 1.75 }),
                      ),
                    hasBody
                      ? parts
                          .toggle(
                            h.button
                              .attrs({
                                type: 'button',
                                'aria-expanded': `${open}`,
                                'aria-controls': parts.bodyId,
                              })
                              .class(
                                stylex.props(
                                  ixCollapsibleBanner.toggle,
                                  ixDisclosureWeb.interactive,
                                  ixDisclosureWeb.bannerToggle,
                                ).className,
                              ),
                          )
                          .children(
                            titleNode,
                            h.span
                              .attr('aria-hidden', 'true')
                              .class(
                                stylex.props(
                                  ixCollapsibleBanner.caret,
                                  ixDisclosureWeb.chevron,
                                  open && ixDisclosureWeb.chevronOpen,
                                ).className,
                              )
                              .children(
                                Icon(h, {
                                  icon: disclosureChevron,
                                  size: 14,
                                  strokeWidth: 1.75,
                                }),
                              ),
                          )
                      : titleNode,
                    dismissible
                      ? parts
                          .dismiss(
                            h.button
                              .attrs({ type: 'button', 'aria-label': dismissLabel })
                              .class(
                                stylex.props(
                                  ixCollapsibleBanner.dismiss,
                                  ixDisclosureWeb.interactive,
                                  ixDisclosureWeb.bannerDismiss,
                                ).className,
                              ),
                          )
                          .children(
                            Icon(h, { icon: ixBannerCloseIcon, size: 13, strokeWidth: 1.75 }),
                          )
                      : null,
                  ),
                  hasBody
                    ? h.div
                        .id(parts.bodyId)
                        .attrs({
                          'aria-hidden': open ? undefined : 'true',
                          inert: open ? undefined : '',
                        })
                        .class(
                          stylex.props(
                            ixDisclosureWeb.collapseGrid,
                            open && ixDisclosureWeb.collapseGridOpen,
                          ).className,
                        )
                        .children(
                          h.div
                            .class(stylex.props(ixDisclosureWeb.collapseClip).className)
                            .children(
                              h.div
                                .class(
                                  stylex.props(
                                    ixCollapsibleBanner.bodyInner,
                                    ixDisclosureWeb.bannerNudge,
                                    open && ixDisclosureWeb.bannerNudgeOpen,
                                  ).className,
                                )
                                .children(
                                  options.description === undefined
                                    ? null
                                    : h.p
                                        .class(
                                          stylex.props(ixCollapsibleBanner.description).className,
                                        )
                                        .children(options.description),
                                  options.children ?? null,
                                  options.action === undefined
                                    ? null
                                    : h.div
                                        .class(stylex.props(ixCollapsibleBanner.action).className)
                                        .children(options.action),
                                ),
                            ),
                        )
                    : null,
                ),
            ),
          ),
        h.span
          .attrs({ role: 'status', 'aria-live': 'polite' })
          .class(stylex.props(ixDisclosureWeb.srOnly).className)
          .children(dismissed ? dismissedMessage : ''),
      );
    },
  });
}
