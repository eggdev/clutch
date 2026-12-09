import type { CartesianChartOptions } from '@repo/design-system/ui/cartesian-chart-options';
import { dataRole } from '@repo/design-system/ui/cartesian-state';
import type { ChartFrame } from '@repo/design-system/ui/chart-frame';
import { Alert } from '@repo/design-system/ui/web/alert';
import { Button } from '@repo/design-system/ui/web/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@repo/design-system/ui/web/card';
import { EmptyState } from '@repo/design-system/ui/web/empty-state';
import { Icon } from '@repo/design-system/ui/web/icon';
import { chartFrameStyles as styles } from '@repo/design-system/ui/web/internal/chart-frame.stylex';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import { Skeleton } from '@repo/design-system/ui/web/skeleton';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { TrendingDown, TrendingUp, TriangleAlert } from 'lucide';

const css = (...parts: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...parts).className;

/** A role of theme.css as a CSS color. */
export const roleColor = (role: string) => `var(--${role})`;

/** The plot box: 16:9, or the caller's fixed height. */
export function plotBox<M>(h: Html.H<M>, height: number | undefined) {
  const box = h.div.class(css(styles.plot, height !== undefined && styles.fixed));
  return height === undefined ? box : box.style({ height: `${height}px` });
}

/** Bars of a loading plot: the chart's shape without its data. */
const BONES = [0.55, 0.8, 0.4, 0.95, 0.65, 0.75];

function body<M, R>(
  h: Html.H<M>,
  options: CartesianChartOptions<M>,
  frame: ChartFrame<M>,
  plot: () => View.Content<M, R>,
) {
  switch (frame.state) {
    case 'loading': {
      return plotBox(h, options.height)
        .attrs({ role: 'status', 'aria-label': frame.labels.loading })
        .children(
          h.div.class(css(styles.bones)).children(
            BONES.map((part, i) =>
              h.div
                .key(String(i))
                .class(css(styles.bone))
                .style({ height: `${part * 100}%` })
                .children(Skeleton(h, { className: css(styles.bone) })),
            ),
          ),
        );
    }
    case 'error': {
      return plotBox(h, options.height)
        .class(css(styles.state))
        .children(
          Alert(h, { variant: 'destructive', icon: TriangleAlert, title: frame.errorText }),
          options.onRetry !== undefined &&
            Button(h, { label: frame.labels.retry, onPress: options.onRetry }),
        );
    }
    case 'empty': {
      return plotBox(h, options.height)
        .class(css(styles.state))
        .children(EmptyState(h, { title: options.emptyMessage }));
    }
    default: {
      return h.div.children(
        plot(),
        frame.legend.length > 0 &&
          h.div.class(css(styles.legend)).children(
            frame.legend.map((s) =>
              h.div
                .key(s.key)
                .class(css(styles.key))
                .children(
                  h.span
                    .class(css(styles.swatch))
                    .style({ backgroundColor: roleColor(dataRole(s.token)) }),
                  s.label,
                ),
            ),
          ),
        h.table
          .class(css(a11y.hidden))
          .children(
            h.caption.children(`${frame.labels.table}: ${options.title}`),
            h.thead.children(
              h.tr.children(
                frame.table.head.map((cell, i) =>
                  h.th.key(String(i)).attr('scope', 'col').children(cell),
                ),
              ),
            ),
            h.tbody.children(
              frame.table.rows.map((row, r) =>
                h.tr
                  .key(String(r))
                  .children(
                    row.map((cell, i) =>
                      i === 0
                        ? h.th.key('0').attr('scope', 'row').children(cell)
                        : h.td.key(String(i)).children(cell),
                    ),
                  ),
              ),
            ),
          ),
      );
    }
  }
}

function picker<M>(h: Html.H<M>, frame: ChartFrame<M>) {
  if (frame.picker.length === 0) {
    return null;
  }
  return h.div.class(css(styles.picker)).children(
    frame.picker.map((choice) =>
      h.button
        .key(choice.key)
        .attrs({
          type: 'button',
          'aria-pressed': choice.active ? 'true' : 'false',
          'aria-label': `${choice.label} ${choice.total}`,
        })
        .class(css(styles.choice, choice.active && styles.chosen))
        .on('click', choice.onPress)
        .children(
          h.span.class(css(styles.choiceLabel, styles.clip)).children(choice.label),
          h.span.class(css(styles.choiceTotal, styles.clip)).children(choice.total),
        ),
    ),
  );
}

/** A chart's card: title, picker, the plot or its state, and the footer note. */
export function chartCard<M, R>(
  h: Html.H<M>,
  options: CartesianChartOptions<M>,
  frame: ChartFrame<M>,
  plot: () => View.Content<M, R>,
) {
  if (!frame.card) {
    return h.div.class(css(styles.bare)).children(picker(h, frame), body(h, options, frame, plot));
  }
  const { footer } = options;
  return Card(h, { className: css(styles.card) }).children(
    CardHeader(h).children(
      h.div
        .class(css(styles.header))
        .children(
          h.div.children(
            CardTitle(h).children(options.title),
            options.description !== undefined && CardDescription(h).children(options.description),
          ),
          picker(h, frame),
        ),
    ),
    CardContent(h).children(body(h, options, frame, plot)),
    footer !== undefined &&
      frame.state === 'ready' &&
      CardFooter(h).children(
        h.div.class(css(styles.footer)).children(
          footer.trend !== undefined &&
            h.div.class(css(styles.trend)).children(
              footer.trend,
              footer.trendDirection !== undefined &&
                Icon(h, {
                  icon: footer.trendDirection === 'down' ? TrendingDown : TrendingUp,
                  size: 16,
                }),
            ),
          footer.note !== undefined && h.div.class(css(styles.muted)).children(footer.note),
        ),
      ),
  );
}
