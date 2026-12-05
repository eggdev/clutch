import type { TooltipChartOptions } from '@repo/design-system/ui/chart-options';
import type { TooltipChartName } from '@repo/design-system/ui/tooltip-chart';
import {
  tooltipChartBehavior,
  tooltipChartBars,
  tooltipChartKey,
  tooltipChartIndexAt,
  TooltipChartMessage,
  tooltipChartPresentation,
  tooltipChartSpec,
} from '@repo/design-system/ui/tooltip-chart';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@repo/design-system/ui/web/card';
import { Icon } from '@repo/design-system/ui/web/icon';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Footprints, Waves } from 'lucide';

const styles = stylex.create({
  card: { width: 960, maxWidth: '100%' },
  plot: { position: 'relative', width: '100%', height: 280, fontSize: 12, lineHeight: '16px' },
  svg: { width: '100%', height: '100%', display: 'block', overflow: 'visible' },
  tooltip: {
    position: 'absolute',
    left: 48,
    top: 8,
    zIndex: 1,
    minWidth: 130,
    padding: '8px 12px',
    border: '1px solid var(--line)',
    borderRadius: 10,
    backgroundColor: 'var(--bg)',
    boxShadow: '0 4px 16px rgb(0 0 0 / 8%)',
    pointerEvents: 'none',
  },
  heading: { marginBottom: 4, color: 'var(--fg)', fontWeight: 500 },
  row: { display: 'flex', alignItems: 'center', gap: 7, color: 'var(--fg-muted)' },
  indicator: { width: 8, height: 8, flexShrink: 0, borderRadius: 2 },
  line: { width: 12, height: 2, flexShrink: 0 },
  value: {
    marginLeft: 'auto',
    color: 'var(--fg)',
    fontFamily: 'var(--font-mono)',
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
  },
  total: {
    display: 'flex',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 6,
    borderTop: '1px solid var(--line)',
    fontWeight: 500,
  },
});

function resizeTooltip<QueueType>(queue: QueueType, offer: (queue: QueueType) => void) {
  return () => offer(queue);
}

const tooltipKeyActions = new Map([
  ['ArrowRight', (index: number) => tooltipChartKey(index, 1)],
  ['ArrowLeft', (index: number) => tooltipChartKey(index, -1)],
]);

function tooltipKey(key: string, index: number) {
  return tooltipKeyActions.get(key)?.(index);
}

const observe = Mount.makeStream(
  'DesignSystemTooltipChart',
  {
    args: {
      name: Schema.Literals([
        'chart-tooltip-default',
        'chart-tooltip-advanced',
        'chart-tooltip-formatter',
        'chart-tooltip-icons',
        'chart-tooltip-indicator-line',
        'chart-tooltip-indicator-none',
        'chart-tooltip-label-custom',
        'chart-tooltip-label-formatter',
        'chart-tooltip-label-none',
      ] as const),
    },
  },
  (node: HTMLElement) =>
    Stream.callback<typeof TooltipChartMessage.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const resize = resizeTooltip(queue, (target) => {
            Queue.offerUnsafe(target, TooltipChartMessage.Resize({ width: 640, height: 280 }));
          });
          const point = (event: PointerEvent) => {
            const rect = node.getBoundingClientRect();
            Queue.offerUnsafe(
              queue,
              TooltipChartMessage.Hover({
                index: tooltipChartIndexAt(((event.clientX - rect.left) / rect.width) * 640, 640),
                x: event.clientX - rect.left,
                y: event.clientY - rect.top,
              }),
            );
          };
          const observer = new ResizeObserver(resize);
          observer.observe(node);
          resize();
          node.addEventListener('pointermove', point);
          return () => {
            observer.disconnect();
            node.removeEventListener('pointermove', point);
          };
        }),
        (cleanup) => Effect.sync(cleanup),
      ),
    ),
);

function view(h: Html.H<typeof TooltipChartMessage.Type>, name: TooltipChartName, index: number) {
  const scene = tooltipChartPresentation(name, index);
  const bars = tooltipChartBars();
  const height = 280;
  const top = 12;
  const plotHeight = height - top - 32;
  return h.div
    .class(stylex.props(styles.plot).className)
    .onMount(observe({ name }))
    .children(
      h.svg
        .class(stylex.props(styles.svg).className)
        .attrs({
          viewBox: '0 0 640 280',
          role: 'application',
          tabindex: '0',
          'aria-label': `${scene.title}, use arrow keys to inspect dates`,
        })
        .on('keydown', (event) => tooltipKey(event.key, index))
        .children(
          [0, 150, 300, 450, 600].map((value) => {
            const y = top + plotHeight * (1 - value / 600);
            return h.g.key(String(value)).children(
              h.line.attrs({
                x1: '38',
                x2: '626',
                y1: String(y),
                y2: String(y),
                stroke: 'var(--line)',
                'stroke-opacity': '0.5',
              }),
              h.svgText
                .attrs({
                  x: '30',
                  y: String(y + 4),
                  'text-anchor': 'end',
                  fill: 'var(--fg-muted)',
                })
                .children(String(value)),
            );
          }),
          bars.map((bar) =>
            h.rect.key(bar.key).attrs({
              x: String(bar.x),
              y: String(bar.y),
              width: String(bar.width),
              height: String(bar.height),
              fill: bar.color,
              rx: '2',
            }),
          ),
          scene.data.map((row, i) =>
            h.svgText
              .key(row.date)
              .attrs({
                x: String(38 + (588 / 6) * (i + 0.5)),
                y: '267',
                'text-anchor': 'middle',
                fill: 'var(--fg-muted)',
              })
              .children(
                scene.tickLabel && i === index
                  ? scene.tickLabel
                  : new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(
                      new Date(`${row.date}T00:00:00Z`),
                    ),
              ),
          ),
        ),
      h.div
        .attr('role', 'tooltip')
        .class(stylex.props(styles.tooltip).className)
        .children(
          scene.label && h.div.class(stylex.props(styles.heading).className).children(scene.label),
          scene.rows.map((row) =>
            h.div
              .key(row.key)
              .class(stylex.props(styles.row).className)
              .children(
                scene.indicator === 'line'
                  ? h.span
                      .class(stylex.props(styles.line).className)
                      .style({ backgroundColor: row.color })
                  : !scene.hideIndicator &&
                      h.span
                        .class(stylex.props(styles.indicator).className)
                        .style({ backgroundColor: row.color }),
                row.icon
                  ? Icon(h, { icon: row.icon === 'Footprints' ? Footprints : Waves, size: 14 })
                  : undefined,
                row.label,
                h.span
                  .class(stylex.props(styles.value).className)
                  .children(`${row.value}${scene.valueFormat ? ' kcal' : ''}`),
              ),
          ),
          scene.total !== undefined &&
            h.div
              .class(stylex.props(styles.total).className)
              .children('Total', h.span.children(`${scene.total} kcal`)),
        ),
    );
}

const Chart = Html.component(tooltipChartSpec).make({
  ...tooltipChartBehavior,
  view: (h, model) => {
    const scene = tooltipChartPresentation(h.props.name, model.index);
    return Card(h, { className: stylex.props(styles.card).className }).children(
      CardHeader(h).children(
        CardTitle(h).children(scene.title),
        CardDescription(h).children(scene.description),
      ),
      CardContent(h).children(view(h, h.props.name, model.index)),
    );
  },
});

export function TooltipChart<M>(h: Html.H<M>, { name }: TooltipChartOptions) {
  return Chart(h, { key: name, props: { name } });
}
