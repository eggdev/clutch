import {
  BAR_INK,
  UPTIME_BLUE,
  UPTIME_DAYS,
  responsePaths,
  statusOn,
} from '@repo/design-system/ui/block-uptime-status-data';
import { dotPath } from '@repo/design-system/ui/chart-traces';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { chartPath, chartSurface } from '@repo/design-system/ui/native/internal/chart-svg';

const STRIP_HEIGHT = 28;

/** Draws a 90-day daily uptime strip as one Fabric SVG with explicit `vb*` and `bb*` props. */
export function uptimeStripSvg(
  serviceIndex: number,
  simulating: boolean,
  activeDay: number,
  width: number,
) {
  const safeW = Math.max(90, width);
  const gap = 1;
  const barW = Math.max(1, (safeW - gap * (UPTIME_DAYS - 1)) / UPTIME_DAYS);
  const goodHex = nativeColor(BAR_INK.good);
  const watchHex = nativeColor(BAR_INK.watch);
  const riskHex = nativeColor(BAR_INK.risk);
  const buckets = { good: '', watch: '', risk: '' };
  let activeBar: { readonly d: string; readonly color: string } | undefined;

  const barHeights = { good: STRIP_HEIGHT, watch: 16, risk: 8 } as const;
  const barHex = { good: goodHex, watch: watchHex, risk: riskHex } as const;

  for (let day = 0; day < UPTIME_DAYS; day++) {
    const status = statusOn(serviceIndex, day, simulating);
    const barH = barHeights[status];
    const x = day * (barW + gap);
    const y = STRIP_HEIGHT - barH;
    const rect = `M${x.toFixed(2)},${y} h${barW.toFixed(2)} v${barH} h${(-barW).toFixed(2)} Z `;
    if (activeDay >= 0 && day === activeDay) {
      activeBar = { d: rect, color: barHex[status] };
    } else {
      buckets[status] += rect;
    }
  }

  const baseOpacity = activeDay >= 0 ? 0.28 : 1;

  return chartSurface
    .style({ width: safeW, height: STRIP_HEIGHT })
    .prop('vbWidth', safeW)
    .prop('vbHeight', STRIP_HEIGHT)
    .prop('bbWidth', safeW)
    .prop('bbHeight', STRIP_HEIGHT)
    .children(
      buckets.good.length > 0
        ? chartPath
            .key('good')
            .prop('d', buckets.good)
            .prop('fill', goodHex)
            .prop('fillOpacity', baseOpacity)
            .prop('stroke', 'none')
        : undefined,
      buckets.watch.length > 0
        ? chartPath
            .key('watch')
            .prop('d', buckets.watch)
            .prop('fill', watchHex)
            .prop('fillOpacity', baseOpacity)
            .prop('stroke', 'none')
        : undefined,
      buckets.risk.length > 0
        ? chartPath
            .key('risk')
            .prop('d', buckets.risk)
            .prop('fill', riskHex)
            .prop('fillOpacity', baseOpacity)
            .prop('stroke', 'none')
        : undefined,
      activeBar === undefined
        ? undefined
        : chartPath
            .key('active')
            .prop('d', activeBar.d)
            .prop('fill', activeBar.color)
            .prop('stroke', 'none'),
    );
}

/** Draws the 24-hour response time area + line chart on Fabric. */
export function uptimeResponseSvg(options: {
  readonly series: ReadonlyArray<number>;
  readonly domainLow: number;
  readonly domainHigh: number;
  readonly width: number;
  readonly height: number;
  readonly chartAt: number;
  readonly lineColor: string;
  readonly fgColor: string;
  readonly surfaceColor: string;
}) {
  const {
    series,
    domainLow,
    domainHigh,
    width,
    height,
    chartAt,
    lineColor,
    fgColor,
    surfaceColor,
  } = options;
  const blue = nativeColor(UPTIME_BLUE);
  const { stroke, fill, xOf, yOf } = responsePaths(series, domainLow, domainHigh, width, height);
  const activeVal = chartAt >= 0 ? series[chartAt] : undefined;

  return chartSurface
    .style({ position: 'absolute', left: 0, top: 0, width, height })
    .prop('vbWidth', width)
    .prop('vbHeight', height)
    .prop('bbWidth', width)
    .prop('bbHeight', height)
    .children(
      [0, 1, 2, 3].map((k) => {
        const y = (k / 3) * height;
        return chartPath
          .key(`grid-${k}`)
          .prop('d', `M 0,${y} L ${width},${y}`)
          .prop('stroke', lineColor)
          .prop('strokeOpacity', 0.7)
          .prop('strokeWidth', 1);
      }),
      chartPath
        .key('fill')
        .prop('d', fill)
        .prop('fill', blue)
        .prop('fillOpacity', 0.14)
        .prop('stroke', 'none'),
      chartPath
        .key('line')
        .prop('d', stroke)
        .prop('fill', 'none')
        .prop('stroke', blue)
        .prop('strokeWidth', 1.5),
      activeVal === undefined
        ? undefined
        : chartPath
            .key('cursor')
            .prop('d', `M ${xOf(chartAt)},0 L ${xOf(chartAt)},${height}`)
            .prop('stroke', fgColor)
            .prop('strokeOpacity', 0.3)
            .prop('strokeWidth', 1),
      activeVal === undefined
        ? undefined
        : chartPath
            .key('dot')
            .prop(
              'd',
              dotPath({
                x: xOf(chartAt),
                y: yOf(activeVal),
                r: 4.5,
                fill: blue,
                stroke: surfaceColor,
                kind: 'circle',
                active: true,
              }),
            )
            .prop('fill', blue)
            .prop('stroke', surfaceColor)
            .prop('strokeWidth', 1.5),
    );
}
