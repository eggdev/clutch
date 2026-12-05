import {
  chartBehavior,
  chartCursor,
  chartKey,
  chartTooltip,
  clearChart,
} from '@repo/design-system/ui/cartesian-behavior';
import type { CartesianScene } from '@repo/design-system/ui/cartesian-chart';
import {
  cartesianScene,
  rangeOptions,
  chartCategories,
} from '@repo/design-system/ui/cartesian-chart';
import {
  ChartMessage,
  chartSeries,
  chartSpec,
  chartTotals,
} from '@repo/design-system/ui/cartesian-model';
import type { CartesianName } from '@repo/design-system/ui/cartesian-variants';
import { cartesianNames } from '@repo/design-system/ui/cartesian-variants';
import { dotPath } from '@repo/design-system/ui/chart-traces';
import { pieDescription, pieTrend, pieNote } from '@repo/design-system/ui/pie-chart';
import { card } from '@repo/design-system/ui/styles/card';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@repo/design-system/ui/web/card';
import { Icon } from '@repo/design-system/ui/web/icon';
import { styles } from '@repo/design-system/ui/web/internal/cartesian-card-styles';
import { Select } from '@repo/design-system/ui/web/select';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { TrendingDown, TrendingUp } from 'lucide';

function areaIcon<M>(h: Html.H<M>, name: CartesianName, label: string) {
  if (name !== 'chart-area-icons') {
    return null;
  }
  if (label === 'Desktop') {
    return Icon(h, { icon: TrendingDown, size: 14 });
  }
  if (label === 'Mobile') {
    return Icon(h, { icon: TrendingUp, size: 14 });
  }
  return null;
}
function rangeDescription(range: number) {
  if (range === 90) {
    return 'Showing total visitors for the last 3 months';
  }
  if (range === 30) {
    return 'Showing total visitors for the last 30 days';
  }
  return 'Showing total visitors for the last 7 days';
}
function showDefaultHeader(scene: CartesianScene) {
  return (
    !(scene.interactive && !scene.name.startsWith('chart-area')) &&
    scene.name !== 'chart-area-interactive'
  );
}

const observe = Mount.makeStream(
  'DesignSystemBarSurface',
  { args: { name: Schema.Literals(cartesianNames) } },
  (node: HTMLElement, { name }) =>
    Stream.callback<typeof ChartMessage.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const labels = chartCategories(name);
          const measure = node.ownerDocument.createElement('canvas').getContext('2d');
          const size = () => {
            const r = node.getBoundingClientRect();
            const style = getComputedStyle(node);
            if (measure) {
              measure.font = `${style.fontSize} ${style.fontFamily}`;
            }
            const widths = Object.fromEntries(
              labels.map((label) => [
                label,
                measure?.measureText(label).width ?? label.length * 6.8,
              ]),
            );
            Queue.offerUnsafe(
              queue,
              ChartMessage.Resize({ width: r.width, height: r.height, widths }),
            );
          };
          const point = (event: PointerEvent) => {
            const r = node.getBoundingClientRect();
            Queue.offerUnsafe(
              queue,
              ChartMessage.Pointer({ x: event.clientX - r.left, y: event.clientY - r.top }),
            );
          };
          const resize = new ResizeObserver(size);
          resize.observe(node);
          size();
          node.ownerDocument.fonts.addEventListener('loadingdone', size);
          node.addEventListener('pointermove', point);
          node.addEventListener('pointerdown', point);
          return () => {
            resize.disconnect();
            node.ownerDocument.fonts.removeEventListener('loadingdone', size);
            node.removeEventListener('pointermove', point);
            node.removeEventListener('pointerdown', point);
          };
        }),
        (cleanup) => Effect.sync(cleanup),
      ),
    ),
);
function color(value: string) {
  return value.startsWith('#') ? value : `var(--${value === 'fgMuted' ? 'fg-muted' : value})`;
}
function plot(h: Html.H<typeof ChartMessage.Type>, s: CartesianScene) {
  const cursor = chartCursor(s);
  const tooltip = chartTooltip(s);
  return h.div
    .class(stylex.props(styles.plot, s.interactive && styles.interactive).className)
    .onMount(observe({ name: s.name }))
    .on('pointerleave', clearChart())
    .children(
      h.svg
        .class(stylex.props(styles.svg).className)
        .attrs({
          viewBox: `0 0 ${s.width} ${s.height}`,
          role: 'application',
          'aria-label': s.title,
          tabindex: '0',
        })
        .on('focus', chartKey(s, s.hover < 0 ? 1 : 0))
        .on('blur', clearChart())
        .on('keydown', (e) => {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            return chartKey(s, e.key === 'ArrowLeft' ? -1 : 1);
          }
          return e.key === 'Escape' ? clearChart() : undefined;
        })
        .children(
          h.defs.children(
            s.paths
              .map(
                (path, i) =>
                  path.gradient &&
                  h.linearGradient
                    .key(i === 0 ? 'fillMobile' : 'fillDesktop')
                    .attrs({
                      id: i === 0 ? 'fillMobile' : 'fillDesktop',
                      x1: '0',
                      y1: '0',
                      x2: '0',
                      y2: '1',
                    })
                    .children(
                      h.stop.attrs({
                        offset: '5%',
                        'stop-color': path.fill,
                        'stop-opacity': '0.8',
                      }),
                      h.stop.attrs({
                        offset: '95%',
                        'stop-color': path.fill,
                        'stop-opacity': '0.1',
                      }),
                    ),
              )
              .filter(Boolean),
          ),
          s.grid.map((l, i) =>
            h.line.key(String(i)).attrs({
              x1: String(l.x1),
              x2: String(l.x2),
              y1: String(l.y1),
              y2: String(l.y2),
              stroke: 'var(--line)',
              'stroke-opacity': '0.5',
            }),
          ),
          cursor &&
            h.rect.attrs({
              x: String(cursor.x),
              y: String(cursor.y),
              width: String(cursor.width),
              height: String(cursor.height),
              fill: 'var(--surface)',
            }),
          s.bars.map((b) =>
            h.path.key(`${b.category}${b.label}`).attrs({
              d: b.d,
              fill: b.color,
              'fill-opacity': b.highlighted ? '0.8' : undefined,
              stroke: b.highlighted ? b.color : undefined,
              'stroke-width': b.highlighted ? '2' : undefined,
              'stroke-dasharray': b.highlighted ? '4' : undefined,
              'stroke-dashoffset': b.highlighted ? '4' : undefined,
            }),
          ),
          s.paths.map((path, i) =>
            h.path.key(`curve-${i}`).attrs({
              d: path.d,
              stroke: path.stroke,
              'stroke-width': '2',
              fill: path.gradient
                ? `url(#${i === 0 ? 'fillMobile' : 'fillDesktop'})`
                : (path.fill ?? 'none'),
              'fill-opacity': path.opacity === undefined ? undefined : String(path.opacity),
              pathLength: '1',
              'stroke-dasharray': s.progress < 1 ? `${s.progress} 1` : undefined,
            }),
          ),
          s.dots.map((dot, i) =>
            h.path.key(`dot-${i}`).attrs({
              d: dotPath(dot),
              fill: dot.kind === 'commit' ? 'var(--bg)' : dot.fill,
              stroke: dot.active ? 'transparent' : dot.stroke,
              'stroke-width': '2',
              'stroke-linecap': 'round',
            }),
          ),
          [...s.axes, ...s.labels].map((l, i) =>
            h.svgText
              .key(`label-${i}`)
              .attrs({
                x: String(l.x),
                y: String(l.y),
                'text-anchor': l.anchor,
                fill: color(l.color),
              })
              .children(h.tspan.attrs({ x: String(l.x), dy: `${l.dy}em` }).children(l.text)),
          ),
        ),
      s.legend &&
        h.div.class(stylex.props(styles.legend).className).children(
          s.rows[0]?.values.map((v) =>
            h.div
              .key(v.label)
              .class(stylex.props(styles.valueRow).className)
              .children(
                h.span
                  .class(stylex.props(styles.dot).className)
                  .style({ backgroundColor: v.color }),
                areaIcon(h, s.name, v.label),
                v.label,
              ),
          ),
        ),
      tooltip &&
        h.div
          .attr('role', 'tooltip')
          .class(stylex.props(styles.tooltip, s.interactive && styles.largeTooltip).className)
          .style({
            [tooltip.right ? 'right' : 'left']:
              `${(tooltip.right ? s.width - tooltip.x : tooltip.x) + 10}px`,
            [tooltip.bottom ? 'bottom' : 'top']:
              `${(tooltip.bottom ? s.height - tooltip.y : tooltip.y) + 10}px`,
          })
          .children(
            tooltip.heading &&
              h.div.class(stylex.props(styles.heading).className).children(tooltip.heading),
            h.div.class(stylex.props(styles.values).className).children(
              tooltip.row.values.map((v) =>
                h.div
                  .key(v.label)
                  .class(stylex.props(styles.tipLine).className)
                  .children(
                    h.span
                      .class(stylex.props(styles.valueRow, styles.note).className)
                      .children(
                        s.name !== 'chart-bar-negative' &&
                          h.span
                            .class(
                              stylex.props(
                                styles.dot,
                                s.name === 'chart-bar-multiple' && styles.dashed,
                                s.name === 'chart-bar-label-custom' && styles.line,
                              ).className,
                            )
                            .style({ backgroundColor: v.color, borderColor: v.color }),
                        v.label,
                      ),
                    h.span.class(stylex.props(styles.value).className).children(String(v.value)),
                  ),
              ),
            ),
          ),
    );
}
const Chart = Html.component(chartSpec).make({
  ...chartBehavior,
  view: (h, model) => {
    const s = cartesianScene(h.props.name, model);
    const title = CardTitle(h).children(s.title);
    return Card(h, { className: stylex.props(styles.card).className }).children(
      s.interactive &&
        !s.name.startsWith('chart-area') &&
        h.div.class(stylex.props(styles.controls).className).children(
          h.div
            .class(stylex.props(styles.intro).className)
            .children(
              title,
              CardDescription(h).children('Showing total visitors for the last 3 months'),
            ),
          h.div.class(stylex.props(styles.buttons).className).children(
            chartSeries.map((key) =>
              h.button
                .key(key)
                .attr('aria-pressed', key === s.series ? 'true' : 'false')
                .class(stylex.props(styles.choice, key === s.series && styles.active).className)
                .on('click', ChartMessage.Series({ series: key }))
                .children(
                  h.span
                    .class(stylex.props(styles.series).className)
                    .children(key === 'desktop' ? 'Desktop' : 'Mobile'),
                  h.span
                    .class(stylex.props(styles.total).className)
                    .children(chartTotals[key].toLocaleString('en-US')),
                ),
            ),
          ),
        ),
      s.name === 'chart-area-interactive' &&
        h.div.class(stylex.props(styles.controls).className).children(
          h.div
            .class(stylex.props(styles.intro).className)
            .children(title, CardDescription(h).children(rangeDescription(s.range))),
          Select(h, {
            key: 'area-range',
            label: 'Select a value',
            open: s.rangeOpen,
            value: String(s.range),
            options: rangeOptions,
            placeholder: 'Last 3 months',
            onOpenChange: (open) => ChartMessage.OpenRange({ open }),
            onSelect: (value) => ChartMessage.Range({ range: Number(value) }),
          }),
        ),
      showDefaultHeader(s) &&
        CardHeader(h).children(title, CardDescription(h).children(pieDescription)),
      s.interactive
        ? h.div.class(stylex.props(styles.interactiveContent).className).children(plot(h, s))
        : CardContent(h).children(plot(h, s)),
      !s.interactive &&
        h.div
          .class(stylex.props(card.footer, styles.footer).className)
          .children(
            h.div
              .class(stylex.props(styles.trend).className)
              .children(
                pieTrend,
                s.name !== 'chart-bar' &&
                  s.name !== 'chart-line' &&
                  Icon(h, { icon: TrendingUp, size: 16 }),
              ),
            h.div.class(stylex.props(styles.note).className).children(pieNote),
          ),
    );
  },
});
export function CartesianChart<M>(h: Html.H<M>, name: CartesianName) {
  return Chart(h, { key: name, props: { name } });
}
