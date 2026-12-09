import { timeline } from '@repo/design-system/ui/styles/timeline';
import type { TimelineItem, TimelineOptions } from '@repo/design-system/ui/timeline-options';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

const markerStyle = {
  default: timeline.markerDefault,
  success: timeline.markerSuccess,
  warning: timeline.markerWarning,
  destructive: timeline.markerDestructive,
} as const;

export function Timeline<M, R = never>(
  h: Html.H<M>,
  options: TimelineOptions<M, View.Input<M, R>>,
) {
  return h.div
    .class(stylex.props(timeline.root).className, options.className)
    .attrs({ role: 'list', 'aria-label': options.label ?? 'Timeline' })
    .children(
      options.items.map((item: TimelineItem<M, View.Input<M, R>>, index) => {
        const last = index === options.items.length - 1;
        const withIcon = item.icon !== undefined;
        const label = [item.title, item.date, item.description].filter(Boolean).join(', ');
        return h.div
          .key(String(index))
          .class(stylex.props(timeline.item).className)
          .attrs({ role: 'listitem', 'aria-label': label })
          .children(
            h.div.class(stylex.props(timeline.rail).className).children(
              h.div
                .class(
                  stylex.props(
                    timeline.marker,
                    withIcon ? timeline.markerIcon : markerStyle[item.variant ?? 'default'],
                  ).className,
                )
                .attrs({ 'aria-hidden': 'true' })
                .children(
                  withIcon
                    ? h.span.class(stylex.props(timeline.icon).className).children(item.icon)
                    : null,
                ),
              last
                ? null
                : h.div
                    .class(stylex.props(timeline.connector).className)
                    .attrs({ 'aria-hidden': 'true' }),
            ),
            h.div
              .class(stylex.props(timeline.content, last ? timeline.lastContent : null).className)
              .children(
                h.div
                  .class(stylex.props(timeline.heading).className)
                  .children(
                    h.p.class(stylex.props(timeline.title).className).children(item.title),
                    item.date === undefined
                      ? null
                      : h.span.class(stylex.props(timeline.date).className).children(item.date),
                  ),
                item.description === undefined
                  ? null
                  : h.p
                      .class(stylex.props(timeline.description).className)
                      .children(item.description),
              ),
          );
      }),
    );
}
