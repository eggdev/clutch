import { thinkingTrace } from '@repo/design-system/ui/styles/thinking-trace';
import type {
  ThinkingTraceItemOptions,
  ThinkingTraceOptions,
  TraceRow,
} from '@repo/design-system/ui/thinking-trace-options';
import {
  diffText,
  ThinkingTraceMessage,
  thinkingTraceProps,
  thinkingTraceSpec,
  thinkingTraceState,
  traceView,
} from '@repo/design-system/ui/thinking-trace-state';
import { Icon } from '@repo/design-system/ui/web/icon';
import {
  rowDelays,
  thinkingTraceMotion,
} from '@repo/design-system/ui/web/internal/thinking-trace.stylex';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Check, ChevronDown, ChevronUp, Globe, Search, Sparkles } from 'lucide';

const classes = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const Control = Html.component(thinkingTraceSpec).make({
  ...thinkingTraceState,
  view: (h, model) => {
    const view = traceView(model, h.props);
    const { variant, className } = h.props;
    const motion = (index: number) =>
      classes(thinkingTraceMotion.row, rowDelays[Math.min(index, rowDelays.length - 1)]);
    const secondary = (row: TraceRow) =>
      row.secondary === undefined
        ? null
        : h.span
            .key('secondary')
            .class(classes(thinkingTrace.secondary, row.mono && thinkingTrace.mono))
            .children(row.secondary);
    const body = (row: TraceRow, icon: View.Content<typeof ThinkingTraceMessage.Type> | null) => [
      icon,
      h.span.key('primary').class(classes(thinkingTrace.primary)).children(row.primary),
      secondary(row),
      row.add === undefined
        ? null
        : h.span
            .key('diff')
            .class(classes(thinkingTrace.diff))
            .children(
              h.span.class(classes(thinkingTrace.added)).children(diffText('+', row.add)),
              h.span.class(classes(thinkingTrace.removed)).children(diffText('-', row.del)),
            ),
    ];
    const rowView = (row: TraceRow, index: number) => {
      if (variant === 'Reasoning') {
        return h.p
          .key(row.primary)
          .class(classes(thinkingTrace.line, thinkingTrace.prose), motion(index))
          .children(row.primary);
      }
      if (variant === 'Search') {
        return h.a
          .key(row.primary)
          .attrs({ href: row.href, target: '_blank', rel: 'noreferrer' })
          .class(classes(thinkingTrace.row, thinkingTrace.rowPress), motion(index))
          .children(
            body(
              row,
              Icon(h, { icon: Globe, size: 14, className: classes(thinkingTrace.sparkle) }),
            ),
          );
      }
      if (variant === 'Coding') {
        const selected = view.selectedTool === row.primary;
        return h.button
          .key(row.primary)
          .attrs({ type: 'button', 'aria-pressed': selected ? 'true' : 'false' })
          .on('click', ThinkingTraceMessage.ToolPicked({ primary: row.primary }))
          .class(
            classes(
              thinkingTrace.row,
              thinkingTrace.rowPress,
              selected && thinkingTrace.rowSelected,
            ),
            motion(index),
          )
          .children(body(row, null));
      }
      return h.div
        .key(row.primary)
        .class(classes(thinkingTrace.line), motion(index))
        .children(
          body(row, Icon(h, { icon: Check, size: 14, className: classes(thinkingTrace.sparkle) })),
        );
    };
    return h.div
      .class(classes(thinkingTrace.root), className)
      .attr('data-stage', String(view.stage))
      .children(
        h.button
          .attrs({ type: 'button', 'aria-expanded': view.expanded ? 'true' : 'false' })
          .on('click', ThinkingTraceMessage.Toggled())
          .class(classes(thinkingTrace.trigger))
          .children(
            Icon(h, {
              icon: Sparkles,
              size: 16,
              className: classes(
                view.working ? thinkingTrace.sparkleWorking : thinkingTrace.sparkle,
              ),
            }),
            view.working
              ? h.span
                  .key('working')
                  .class(classes(thinkingTrace.labelWorking, thinkingTraceMotion.shimmer))
                  .children(view.label)
              : h.span
                  .key('done')
                  .class(classes(thinkingTrace.labelDone, thinkingTraceMotion.settle))
                  .children(view.label),
            Icon(h, {
              icon: view.expanded ? ChevronUp : ChevronDown,
              size: 14,
              className: classes(thinkingTrace.sparkle),
            }),
          ),
        view.expanded
          ? h.div
              .key('panel')
              .class(classes(thinkingTrace.panel))
              .children(
                h.div.class(classes(thinkingTrace.list)).children(
                  view.data.query === undefined
                    ? null
                    : h.div
                        .key('query')
                        .class(classes(thinkingTrace.line), motion(0))
                        .children(
                          Icon(h, {
                            icon: Search,
                            size: 14,
                            className: classes(thinkingTrace.sparkle),
                          }),
                          h.span.class(classes(thinkingTrace.primary)).children(view.data.query),
                        ),
                  view.rows.map(rowView),
                  view.more
                    ? h.span
                        .key('more')
                        .class(classes(thinkingTrace.more), classes(thinkingTraceMotion.settle))
                        .children('+7 more')
                    : null,
                ),
              )
          : null,
      );
  },
});

/**
 * An expandable agent trace that plays through five stages, then stays open to a press.
 * ```ts
 * ThinkingTrace(h, { key: 'steps', variant: 'Steps' });
 * ThinkingTrace(h, { key: 'search', variant: 'Search' });
 * ```
 */
export function ThinkingTrace<M>(h: Html.H<M>, options: ThinkingTraceOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: thinkingTraceProps(options),
  });
}

/** One finished trace row: a check, a title and trailing text. */
export function ThinkingTraceItem<M, R = never>(
  h: Html.H<M>,
  options: ThinkingTraceItemOptions<View.Input<M, R>>,
) {
  return h.div
    .class(classes(thinkingTrace.itemRoot), options.className)
    .children(
      Icon(h, { icon: Check, size: 14, className: classes(thinkingTrace.sparkle) }),
      h.span.class(classes(thinkingTrace.itemTitle)).children(options.title),
      options.children === undefined || options.children === null
        ? null
        : h.span.class(classes(thinkingTrace.secondary)).children(options.children),
    );
}
