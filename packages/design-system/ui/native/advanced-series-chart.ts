import {
  createChartGeometry,
  linePath,
  areaPathForScale,
  nearestPoint,
} from '@repo/design-system/ui/advanced-cartesian/geometry';
import { dateValue } from '@repo/design-system/ui/advanced-cartesian/scales';
import type { AdvancedSeriesChartOptions } from '@repo/design-system/ui/advanced-series-options';
import {
  chartPath,
  chartSurface,
  chartText,
} from '@repo/design-system/ui/native/internal/chart-svg';
import { chartTouchSurface } from '@repo/design-system/ui/native/internal/chart-touch';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function AdvancedSeriesChart<M>(h: ThemedH<M>, props: AdvancedSeriesChartOptions<M>) {
  const width = props.width ?? 680;
  const height = props.height ?? 300;
  const scene = createChartGeometry({
    data: props.data,
    width,
    height,
    xKey: props.xKey,
    valueKeys: props.series.map((s) => s.key),
  });
  const focused = props.hoveredIndex ?? null;
  const { theme } = h.reads;
  const locate = (x: number) => {
    const plotX = x - scene.margin.left;
    const p = nearestPoint(props.data, props.xKey, plotX, scene.xScale);
    return props.onHoverChange?.(p && p.distance < scene.innerWidth ? p.index : null);
  };
  const touch = h.view
    .ref(chartTouchSurface)
    .style({ position: 'absolute', inset: 0 })
    .prop('accessible', true)
    .prop('accessibilityRole', 'adjustable')
    .prop(
      'accessibilityLabel',
      props.area ? 'Visitors and signups area chart' : 'Revenue and cost line chart',
    )
    .prop('accessibilityValue', {
      text:
        focused === null
          ? 'Swipe or tap to inspect chart data'
          : `${props.data[focused]?.[props.xKey]}: ${props.series.map((s) => `${s.label} ${props.data[focused]?.[s.key]}`).join(', ')}`,
    })
    .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
    .on('press', ({ x }) => locate(x))
    .on('pointerMove', ({ offsetX }) => locate(offsetX))
    .on('pointerLeave', () => props.onHoverChange?.(null))
    .on('accessibilityAction', ({ actionName }) => {
      const delta = actionName === 'decrement' ? -1 : 1;
      props.onHoverChange?.(Math.max(0, Math.min(props.data.length - 1, (focused ?? 0) + delta)));
    });
  const xTicks = Array.from(
    { length: 5 },
    (_, i) => scene.margin.left + (scene.innerWidth * i) / 4,
  );
  const yTicks = Array.from(
    { length: 5 },
    (_, i) => scene.margin.top + (scene.innerHeight * i) / 4,
  );
  return h.view.style({ width: '100%', maxWidth: width, gap: 6 }).children(
    h.view.style({ width: '100%', height, position: 'relative' }).children(
      chartSurface
        .style({ position: 'absolute', inset: 0 })
        .prop('vbWidth', width)
        .prop('vbHeight', height)
        .prop('bbWidth', '100%')
        .prop('bbHeight', height)
        .children(
          yTicks.map((y) =>
            chartPath
              .prop('d', `M${scene.margin.left},${y}H${width - scene.margin.right}`)
              .prop('fill', 'none')
              .prop('stroke', theme.line)
              .prop('strokeWidth', 0.6),
          ),
          xTicks.map((x) =>
            chartPath
              .prop('d', `M${x},${scene.margin.top}V${height - scene.margin.bottom}`)
              .prop('fill', 'none')
              .prop('stroke', theme.line)
              .prop('strokeWidth', 0.4),
          ),
          props.series.map((s) =>
            chartPath
              .key(s.key)
              .prop(
                'd',
                props.area
                  ? areaPathForScale(scene.points(s.key), scene.yScale)
                  : linePath(scene.points(s.key)),
              )
              .prop('fill', props.area ? s.color : 'none')
              .prop('fillOpacity', props.area ? 0.2 : 0)
              .prop('stroke', s.color)
              .prop('strokeWidth', 2.5),
          ),
          yTicks.map((y, i) =>
            chartText(
              scene.margin.left - 6,
              y + 3,
              String(
                Math.round(scene.yDomain[1] - ((scene.yDomain[1] - scene.yDomain[0]) * i) / 4),
              ),
              theme.fgMuted,
              'end',
              9,
            ),
          ),
          xTicks.map((x, i) =>
            chartText(
              x,
              height - scene.margin.bottom + 17,
              new Date(
                scene.xDomain[0].getTime() +
                  ((scene.xDomain[1].getTime() - scene.xDomain[0].getTime()) * i) / 4,
              ).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
              theme.fgMuted,
              'middle',
              9,
            ),
          ),
          focused !== null &&
            props.series.map((s) => {
              const p = scene.points(s.key).find((q) => q.index === focused);
              return (
                p &&
                chartPath
                  .prop('d', `M${p.x},${p.y}m-4,0a4,4 0 1,0 8,0a4,4 0 1,0 -8,0`)
                  .prop('fill', s.color)
                  .prop('stroke', theme.bg)
                  .prop('strokeWidth', 2)
              );
            }),
        ),
      touch,
    ),
    h.text
      .style({ color: theme.fgMuted, fontSize: 12 })
      .children(
        focused === null
          ? 'Tap or focus the chart to inspect values'
          : `${dateValue(props.data[focused]?.[props.xKey]) ?? new Date(0).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · ${props.series.map((s) => `${s.label}: ${props.data[focused]?.[s.key]}`).join(' · ')}`,
      ),
  );
}
