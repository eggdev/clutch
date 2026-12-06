import { statusLabel } from '@repo/design-system/ui/block-colors';
import type { Status } from '@repo/design-system/ui/block-colors';
import {
  STATUS_INK,
  UPTIME_BLUE,
  UPTIME_POINTS,
  clockAdd,
  fmtCount,
  incidentDateText,
  pointTime,
  responsePaths,
  serviceByIndex,
} from '@repo/design-system/ui/block-uptime-status-data';
import type {
  UptimeIncident,
  UptimeService,
} from '@repo/design-system/ui/block-uptime-status-data';
import { BlockUptimeStatusMessage as Message } from '@repo/design-system/ui/block-uptime-status-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import {
  uptimeChartTrack,
  uptimeFocusOn,
} from '@repo/design-system/ui/web/internal/block-uptime-status-mount';
import { blockUptimeStatusWeb as web } from '@repo/design-system/ui/web/internal/block-uptime-status.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { ArrowLeft, CircleCheck, CircleX, TriangleAlert } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const CHART_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'Home', 'End']);
const STATUS_ICONS = { good: CircleCheck, watch: TriangleAlert, risk: CircleX } as const;

export function tipTransform(leftPct: number): string {
  if (leftPct < 15) {
    return 'translate(-12px, calc(-100% - 10px))';
  }
  if (leftPct > 85) {
    return 'translate(calc(-100% + 12px), calc(-100% - 10px))';
  }
  return 'translate(-50%, calc(-100% - 10px))';
}

export function statusMark<M>(
  h: Html.H<M>,
  status: Status,
  size: number,
  extra?: stylex.StyleXStyles,
) {
  return h.span
    .attr('aria-hidden', 'true')
    .class(css(extra))
    .style({ color: STATUS_INK[status], display: 'inline-flex', flexShrink: '0' })
    .children(Icon(h, { icon: STATUS_ICONS[status], size }));
}

type H = Html.H<typeof Message.Type>;

export function renderResponsePane(
  h: H,
  args: {
    readonly service: UptimeService;
    readonly series: ReadonlyArray<number>;
    readonly domainLow: number;
    readonly domainHigh: number;
    readonly ticks: ReadonlyArray<number>;
    readonly avgMs: number;
    readonly chartAt: number;
    readonly chartValue: number | undefined;
    readonly chartWord: string;
  },
) {
  const { service, series, domainLow, domainHigh, ticks, avgMs, chartAt, chartValue, chartWord } =
    args;
  const { stroke, fill, xOf, yOf } = responsePaths(series, domainLow, domainHigh, 100, 100);

  return h.div
    .key('response')
    .class(css(web.responsePane))
    .children(
      h.h3.class(css(web.sectionHeading)).children('Response time'),
      h.p
        .class(css(web.avgLine))
        .children(
          `${service.name} averaged `,
          RollingNumber(h, { key: 'avg', text: fmtCount(avgMs) }),
          ' ms over 24 hours.',
        ),
      h.div.class(css(web.chartRow)).children(
        h.div
          .attr('aria-hidden', 'true')
          .class(css(web.yAxis))
          .children(
            ticks.map((t, k) =>
              h.span
                .key(`tick-${k}`)
                .class(css(web.yTick))
                .style({ top: `${(k / 3) * 100}%` })
                .children(fmtCount(t)),
            ),
          ),
        h.div.class(css(web.plotCol)).children(
          h.div
            .key('plot')
            .attrs({
              role: 'application',
              tabindex: '0',
              'aria-roledescription': 'response time chart',
              'aria-label': `${service.name} response time by half hour, last 24 hours. Use the arrow keys to read each point.`,
            })
            .class(css(web.plot))
            .onMount(uptimeChartTrack({ on: '1' }))
            .on('focus', Message.ChartFocused())
            .on('blur', Message.ChartBlurred())
            .on(
              'keydown',
              ({ key }) => (CHART_KEYS.has(key) ? Message.ChartKey({ key }) : undefined),
              { preventDefault: true },
            )
            .children(
              ...[0, 1, 2, 3].map((k) =>
                h.div
                  .key(`grid-${k}`)
                  .attr('aria-hidden', 'true')
                  .class(css(web.gridLine))
                  .style({ top: `${(k / 3) * 100}%` }),
              ),
              h.svg
                .key('svg')
                .attrs({
                  viewBox: '0 0 100 100',
                  preserveAspectRatio: 'none',
                  'aria-hidden': 'true',
                  class: css(web.svg),
                })
                .children(
                  h.path.key('fill').attrs({
                    d: fill,
                    fill: `color-mix(in oklch, ${UPTIME_BLUE} 12%, transparent)`,
                  }),
                  h.path.key('line').attrs({
                    d: stroke,
                    fill: 'none',
                    stroke: UPTIME_BLUE,
                    'stroke-width': '1.5',
                    'stroke-linejoin': 'round',
                    'vector-effect': 'non-scaling-stroke',
                  }),
                ),
              chartAt >= 0 && chartValue !== undefined
                ? h.div
                    .key('cursor')
                    .attr('aria-hidden', 'true')
                    .class(css(web.cursor))
                    .style({ left: `${xOf(chartAt)}%` })
                : undefined,
              chartAt >= 0 && chartValue !== undefined
                ? h.span
                    .key('dot')
                    .attr('aria-hidden', 'true')
                    .class(css(web.dot))
                    .style({
                      left: `${xOf(chartAt)}%`,
                      top: `${yOf(chartValue)}%`,
                      backgroundColor: UPTIME_BLUE,
                    })
                : undefined,
              chartAt >= 0 && chartValue !== undefined
                ? h.div
                    .key('tip')
                    .attr('role', 'presentation')
                    .class(css(web.tip))
                    .style({
                      width: '144px',
                      left: `${xOf(chartAt)}%`,
                      top: `${yOf(chartValue)}%`,
                      transform: tipTransform(xOf(chartAt)),
                    })
                    .children(
                      h.p.class(css(web.tipSmall)).children(pointTime(chartAt).long),
                      h.p
                        .class(css(web.tipMain, blockChromeWeb.tabular))
                        .children(`${fmtCount(chartValue)} ms`),
                    )
                : undefined,
            ),
          h.div
            .attr('aria-hidden', 'true')
            .class(css(web.times))
            .children(
              h.span.key('t0').class(css(web.timeStart)).children(pointTime(0).long),
              h.span
                .key('t1')
                .class(css(web.timeMid))
                .style({ left: `${xOf(24)}%` })
                .children(pointTime(24).clock),
              h.span
                .key('t2')
                .class(css(web.timeEnd))
                .children(pointTime(UPTIME_POINTS - 1).clock),
            ),
        ),
      ),
      h.p
        .key('chart-status')
        .attr('role', 'status')
        .class(css(blockChromeWeb.srOnly))
        .children(chartWord),
    );
}

export function renderIncidentsPane(
  h: H,
  args: {
    readonly listed: ReadonlyArray<UptimeIncident>;
    readonly opened: UptimeIncident | undefined;
    readonly selected: number;
    readonly lastOpen: string;
    readonly returned: number;
  },
) {
  const { listed, opened, selected, lastOpen, returned } = args;

  const listRow = (inc: UptimeIncident) =>
    h.button
      .key(`inc-${inc.id}`)
      .attr('type', 'button')
      .class(css(web.incRow))
      .onMount(uptimeFocusOn({ seq: lastOpen === inc.id ? returned : 0 }))
      .on('click', Message.OpenedIncident({ id: inc.id }))
      .children(
        h.span
          .class(css(web.incLead))
          .children(
            h.span.class(css(web.incTitle, blockChromeWeb.truncate)).children(inc.title),
            h.span
              .class(css(web.incMeta))
              .children(`${incidentDateText(inc)}, ${serviceByIndex(inc.service).name}`),
          ),
        h.span
          .class(css(web.incRight))
          .children(
            h.span
              .class(css(web.incStatus))
              .children(statusMark(h, inc.status, 14), statusLabel[inc.status]),
            h.span.class(css(web.incMeta)).children(`${inc.minutes} min`),
          ),
      );

  const detailRow = (label: string, value: string) =>
    h.div
      .key(`detail-${label}`)
      .class(css(web.detailRow))
      .children(
        h.dt.class(css(web.detailDt)).children(label),
        h.dd.class(css(web.detailDd)).children(value),
      );

  return h.div
    .key('incidents')
    .class(css(web.incidentsPane))
    .children(
      opened === undefined
        ? h.div
            .key('list')
            .children(
              h.h3.class(css(web.sectionHeading)).children('Incidents'),
              h.div.class(css(web.incList)).children(listed.map(listRow)),
            )
        : h.div.key('detail').children(
            h.button
              .attr('type', 'button')
              .class(
                css(
                  blockChrome.button,
                  blockChrome.h8,
                  blockChrome.outline,
                  blockChromeWeb.interactive,
                  blockChromeWeb.hoverFill,
                ),
              )
              .onMount(uptimeFocusOn({ seq: 1 }))
              .on('click', Message.ClosedIncident())
              .children(Icon(h, { icon: ArrowLeft, size: 16 }), 'All incidents'),
            h.h3
              .class(css(web.detailTitle))
              .children(statusMark(h, opened.status, 16), opened.title),
            h.p.class(css(web.detailEffect)).children(opened.effect),
            h.dl
              .class(css(web.detailDl))
              .children(
                detailRow('Service', serviceByIndex(opened.service).name),
                detailRow('Date', incidentDateText(opened)),
                detailRow('Started', opened.started),
                detailRow(
                  'Resolved',
                  opened.day < 0
                    ? 'Not resolved (simulation)'
                    : clockAdd(opened.started, opened.minutes),
                ),
                detailRow('Length', `${opened.minutes} min`),
                detailRow('Status', statusLabel[opened.status]),
              ),
            opened.service === selected
              ? undefined
              : h.button
                  .attr('type', 'button')
                  .class(
                    css(
                      blockChrome.button,
                      blockChrome.h8,
                      blockChrome.ghost,
                      web.showChartBtn,
                      blockChromeWeb.interactive,
                      blockChromeWeb.hoverFill,
                    ),
                  )
                  .on('click', Message.ShownInChart({ index: opened.service }))
                  .children(`Show ${serviceByIndex(opened.service).name} in the chart`),
          ),
    );
}
