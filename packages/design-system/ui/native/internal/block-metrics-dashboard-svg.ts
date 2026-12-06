import {
  DASHBOARD_BLUE,
  DASHBOARD_MUTED_LINE,
  linePath,
} from '@repo/design-system/ui/block-metrics-dashboard-data';
import { dotPath } from '@repo/design-system/ui/chart-traces';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { chartPath, chartSurface } from '@repo/design-system/ui/native/internal/chart-svg';

export function dashboardSparklineSvg(series: ReadonlyArray<number>, active: boolean) {
  const w = 72;
  const h = 28;
  const lo = Math.min(...series);
  const hi = Math.max(...series);
  const { stroke } = linePath(series, lo, hi, w, h);
  const strokeHex = nativeColor(active ? DASHBOARD_BLUE : DASHBOARD_MUTED_LINE);

  return chartSurface
    .style({ width: w, height: h })
    .prop('vbWidth', w)
    .prop('vbHeight', h)
    .prop('bbWidth', w)
    .prop('bbHeight', h)
    .children(
      chartPath
        .key('spark')
        .prop('d', stroke)
        .prop('fill', 'none')
        .prop('stroke', strokeHex)
        .prop('strokeWidth', 1.5),
    );
}

export function dashboardTrendSvg(args: {
  readonly current: ReadonlyArray<number>;
  readonly before: ReadonlyArray<number>;
  readonly compare: boolean;
  readonly domainLow: number;
  readonly domainHigh: number;
  readonly width: number;
  readonly height: number;
  readonly chartAt: number;
  readonly lineColor: string;
  readonly fgColor: string;
  readonly surfaceColor: string;
}) {
  const w = Math.max(120, args.width);
  const h = Math.max(120, args.height);
  const cur = linePath(args.current, args.domainLow, args.domainHigh, w, h);
  const bef = args.compare
    ? linePath(args.before, args.domainLow, args.domainHigh, w, h)
    : undefined;
  const blueHex = nativeColor(DASHBOARD_BLUE);
  const mutedHex = nativeColor(DASHBOARD_MUTED_LINE);
  const gridPath = [0, 0.333, 0.667, 1]
    .map((f) => `M0,${(f * h).toFixed(1)} H${w.toFixed(1)}`)
    .join(' ');
  const activeVal = args.chartAt >= 0 ? args.current[args.chartAt] : undefined;
  const activeX = args.chartAt >= 0 ? cur.xOf(args.chartAt) : 0;
  const activeY = activeVal === undefined ? 0 : cur.yOf(activeVal);

  return chartSurface
    .style({ width: w, height: h })
    .prop('vbWidth', w)
    .prop('vbHeight', h)
    .prop('bbWidth', w)
    .prop('bbHeight', h)
    .children(
      chartPath
        .key('grid')
        .prop('d', gridPath)
        .prop('fill', 'none')
        .prop('stroke', args.lineColor)
        .prop('strokeWidth', 1),
      bef === undefined
        ? undefined
        : chartPath
            .key('before')
            .prop('d', bef.stroke)
            .prop('fill', 'none')
            .prop('stroke', mutedHex)
            .prop('strokeWidth', 1.5)
            .prop('strokeDasharray', [4, 4]),
      chartPath.key('fill').prop('d', cur.fill).prop('fill', blueHex).prop('fillOpacity', 0.16),
      chartPath
        .key('stroke')
        .prop('d', cur.stroke)
        .prop('fill', 'none')
        .prop('stroke', blueHex)
        .prop('strokeWidth', 2),
      args.chartAt >= 0 && activeVal !== undefined
        ? chartPath
            .key('cursor')
            .prop('d', `M${activeX.toFixed(1)},0 V${h.toFixed(1)}`)
            .prop('fill', 'none')
            .prop('stroke', args.lineColor)
            .prop('strokeWidth', 1)
        : undefined,
      args.chartAt >= 0 && activeVal !== undefined
        ? chartPath
            .key('dot')
            .prop(
              'd',
              dotPath({
                x: activeX,
                y: activeY,
                r: 4,
                fill: args.surfaceColor,
                stroke: args.fgColor,
                kind: 'circle',
                active: true,
              }),
            )
            .prop('fill', blueHex)
            .prop('stroke', args.surfaceColor)
            .prop('strokeWidth', 2)
        : undefined,
    );
}
