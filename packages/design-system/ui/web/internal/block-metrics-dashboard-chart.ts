import {
  DASHBOARD_BLUE,
  DASHBOARD_MUTED_LINE,
  fmtMonthDay,
  linePath,
} from '@repo/design-system/ui/block-metrics-dashboard-data';
import type {
  DashboardMetric,
  MetricWindow,
} from '@repo/design-system/ui/block-metrics-dashboard-data';
import { BlockMetricsDashboardMessage as Message } from '@repo/design-system/ui/block-metrics-dashboard-state';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockMetricsDashboardWeb as web } from '@repo/design-system/ui/web/internal/block-metrics-dashboard.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Queue, Stream } from 'effect';
import type { Cause } from 'effect';
import { Mount } from 'effect/ui';
import type { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const CHART_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'Home', 'End']);

type H = Html.H<typeof Message.Type>;

const chartPointerTrack = Mount.makeStream('MetricsDashboardChartTrack', {}, (node: unknown) =>
  Stream.callback<typeof Message.Type>((queue: Queue.Queue<typeof Message.Type, Cause.Done>) =>
    Effect.gen(function* () {
      if (!(node instanceof HTMLElement)) {
        return;
      }
      const onMove = (e: PointerEvent) => {
        const rect = node.getBoundingClientRect();
        const count = Number(node.dataset['count'] ?? '30');
        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
        Queue.offerUnsafe(
          queue,
          Message.ChartHovered({ index: Math.round(ratio * Math.max(1, count - 1)) }),
        );
      };
      node.addEventListener('pointermove', onMove);
      node.addEventListener('pointerleave', () => {
        Queue.offerUnsafe(queue, Message.ChartHovered({ index: -1 }));
      });
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          node.removeEventListener('pointermove', onMove);
        }),
      );
    }),
  ),
);

export function renderDashboardSparkline<M>(
  h: Html.H<M>,
  series: ReadonlyArray<number>,
  active: boolean,
) {
  const lo = Math.min(...series);
  const hi = Math.max(...series);
  const { stroke } = linePath(series, lo, hi, 80, 32);
  return h.svg
    .attrs({ viewBox: '0 0 80 32', preserveAspectRatio: 'none', 'aria-hidden': 'true' })
    .style({ width: '80px', height: '32px', display: 'block', overflow: 'visible' })
    .children(
      h.path.attrs({
        d: stroke,
        fill: 'none',
        stroke: active ? DASHBOARD_BLUE : DASHBOARD_MUTED_LINE,
        'stroke-width': '1.5',
      }),
    );
}

export function renderDashboardTrendChart(
  h: H,
  args: {
    readonly metric: DashboardMetric;
    readonly w: MetricWindow;
    readonly compare: boolean;
    readonly domainLow: number;
    readonly domainHigh: number;
    readonly ticks: ReadonlyArray<number>;
    readonly money: (v: number) => string;
    readonly chartAt: number;
    readonly activeCurrent: number | undefined;
    readonly activeText: string;
  },
) {
  const {
    metric,
    w,
    compare,
    domainLow,
    domainHigh,
    ticks,
    money,
    chartAt,
    activeCurrent,
    activeText,
  } = args;
  const cur = linePath(w.current, domainLow, domainHigh, 100, 100);
  const bef = compare ? linePath(w.before, domainLow, domainHigh, 100, 100) : undefined;
  const firstDate = w.dates[0];
  const midDate = w.dates[Math.floor((w.dates.length - 1) / 2)];
  const lastDate = w.dates.at(-1);

  return h.div.children(
    h.div.class(css(web.chartRow)).children(
      h.div
        .attr('aria-hidden', 'true')
        .class(css(web.yAxis, blockChromeWeb.tabular))
        .children(ticks.map((t, i) => h.span.key(`tick-${i}`).children(money(t)))),
      h.div.class(css(web.plotWrap)).children(
        h.div
          .attrs({
            role: 'application',
            tabindex: '0',
            'aria-label': `${metric.noun} over ${w.days} days. Arrow keys inspect each day.`,
            'data-count': String(w.current.length),
          })
          .class(css(web.plotBox))
          .onMount(chartPointerTrack({}))
          .on('focus', Message.ChartFocused())
          .on('blur', Message.ChartBlurred())
          .on(
            'keydown',
            ({ key }) => {
              let msg: typeof Message.Type | undefined;
              if (CHART_KEYS.has(key)) {
                msg = Message.ChartKey({ key });
              }
              return msg;
            },
            { preventDefault: true },
          )
          .children(
            h.svg
              .attrs({ viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' })
              .class(css(web.plotSvg))
              .children(
                ...[0, 33.33, 66.67, 100].map((y, i) =>
                  h.line.key(`grid-${i}`).attrs({
                    x1: '0',
                    y1: String(y),
                    x2: '100',
                    y2: String(y),
                    stroke: 'var(--line)',
                    'stroke-width': '1',
                    'vector-effect': 'non-scaling-stroke',
                  }),
                ),
                bef === undefined
                  ? undefined
                  : h.path.attrs({
                      d: bef.stroke,
                      fill: 'none',
                      stroke: DASHBOARD_MUTED_LINE,
                      'stroke-width': '1.5',
                      'stroke-dasharray': '4 4',
                      'vector-effect': 'non-scaling-stroke',
                    }),
                h.path.attrs({
                  d: cur.fill,
                  fill: 'oklch(0.707 0.165 254.6 / 0.16)',
                  stroke: 'none',
                }),
                h.path.attrs({
                  d: cur.stroke,
                  fill: 'none',
                  stroke: DASHBOARD_BLUE,
                  'stroke-width': '2',
                  'vector-effect': 'non-scaling-stroke',
                }),
                chartAt >= 0 && activeCurrent !== undefined
                  ? h.line.attrs({
                      x1: cur.xOf(chartAt).toFixed(2),
                      y1: '0',
                      x2: cur.xOf(chartAt).toFixed(2),
                      y2: '100',
                      stroke: 'var(--line)',
                      'stroke-width': '1',
                      'vector-effect': 'non-scaling-stroke',
                    })
                  : undefined,
              ),
          ),
        h.div
          .attr('aria-hidden', 'true')
          .class(css(web.xAxis))
          .children(
            h.span.children(firstDate ? fmtMonthDay(firstDate) : ''),
            h.span.children(midDate ? fmtMonthDay(midDate) : ''),
            h.span.children(lastDate ? fmtMonthDay(lastDate) : ''),
          ),
      ),
    ),
    h.p.attr('role', 'status').class(css(web.hoverNote)).children(activeText),
  );
}
