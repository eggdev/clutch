import {
  createChartGeometry,
  linePath,
  areaPathForScale,
  nearestPoint,
} from '@repo/design-system/ui/advanced-cartesian/geometry';
import type { AdvancedSeriesChartOptions } from '@repo/design-system/ui/advanced-series-options';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const styles = stylex.create({
  root: { width: '100%', maxWidth: 720 },
  svg: {
    width: '100%',
    height: 'auto',
    display: 'block',
    overflow: 'visible',
    touchAction: 'pan-y',
  },
  tooltip: { fontSize: 12, color: 'var(--fg-muted)' },
});
export function AdvancedSeriesChart<M>(h: Html.H<M>, props: AdvancedSeriesChartOptions<M>) {
  const width = props.width ?? 680;
  const height = props.height ?? 300;
  const scene = createChartGeometry({
    data: props.data,
    width,
    height,
    xKey: props.xKey,
    valueKeys: props.series.map((s) => s.key),
  });
  const active = props.hoveredIndex ?? null;
  const inspect = ({ x }: { readonly x: number }) => {
    const near = nearestPoint(props.data, props.xKey, x - scene.margin.left, scene.xScale);
    return props.onHoverChange?.(near && near.distance < scene.innerWidth ? near.index : null);
  };
  const xTicks = Array.from(
    { length: 5 },
    (_, i) => scene.margin.left + (scene.innerWidth * i) / 4,
  );
  const yTicks = Array.from(
    { length: 5 },
    (_, i) => scene.margin.top + (scene.innerHeight * i) / 4,
  );
  const hoveredDate = active === null ? null : props.data[active]?.[props.xKey];
  return h.div.class(stylex.props(styles.root).className).children(
    h.svg
      .class(stylex.props(styles.svg).className)
      .attrs({
        viewBox: `0 0 ${width} ${height}`,
        role: 'application',
        'aria-label': props.area
          ? 'Visitors and signups area chart'
          : 'Revenue and cost line chart',
        tabindex: '0',
      })
      .on('pointermove', inspect)
      .on('pointerdown', inspect)
      .on('focus', () => props.onHoverChange?.(active ?? 0))
      .on('pointerleave', () => props.onHoverChange?.(null))
      .on('keydown', (e) => {
        if (e.key === 'Escape') {
          return props.onHoverChange?.(null);
        }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          return props.onHoverChange?.(
            Math.max(
              0,
              Math.min(props.data.length - 1, (active ?? 0) + (e.key === 'ArrowLeft' ? -1 : 1)),
            ),
          );
        }
        return props.onHoverChange?.(active);
      })
      .children(
        yTicks.map((y, i) =>
          h.line.key(`grid-y-${i}`).attrs({
            x1: String(scene.margin.left),
            x2: String(width - scene.margin.right),
            y1: String(y),
            y2: String(y),
            stroke: 'var(--line)',
            'stroke-opacity': '0.55',
          }),
        ),
        xTicks.map((x, i) =>
          h.line.key(`grid-x-${i}`).attrs({
            x1: String(x),
            x2: String(x),
            y1: String(scene.margin.top),
            y2: String(height - scene.margin.bottom),
            stroke: 'var(--line)',
            'stroke-opacity': '0.35',
          }),
        ),
        props.series.map((series) => {
          const pts = scene.points(series.key);
          return h.path.key(series.key).attrs({
            d: props.area ? areaPathForScale(pts, scene.yScale) : linePath(pts),
            fill: props.area ? series.color : 'none',
            'fill-opacity': props.area ? '0.2' : undefined,
            stroke: series.color,
            'stroke-width': '2.5',
            'stroke-linejoin': 'round',
            'stroke-linecap': 'round',
          });
        }),
        active !== null &&
          scene.points(props.series[0]?.key ?? '').find((p) => p.index === active) &&
          (() => {
            const p = scene.points(props.series[0]?.key ?? '').find((q) => q.index === active);
            return (
              p &&
              h.line.attrs({
                x1: String(p.x),
                x2: String(p.x),
                y1: String(scene.margin.top),
                y2: String(height - scene.margin.bottom),
                stroke: 'var(--fg-muted)',
                'stroke-dasharray': '3 3',
              })
            );
          })(),
        [
          ...yTicks.map((y, i) => ({
            x: scene.margin.left - 8,
            y: y + 4,
            text: String(
              Math.round(scene.yDomain[1] - ((scene.yDomain[1] - scene.yDomain[0]) * i) / 4),
            ),
            anchor: 'end' as const,
          })),
          ...xTicks.map((x, i) => ({
            x,
            y: height - scene.margin.bottom + 18,
            text: new Date(
              scene.xDomain[0].getTime() +
                ((scene.xDomain[1].getTime() - scene.xDomain[0].getTime()) * i) / 4,
            ).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
            anchor: 'middle' as const,
          })),
        ].map((t, i) =>
          h.svgText
            .key(`tick-${i}`)
            .attrs({
              x: String(t.x),
              y: String(t.y),
              fill: 'var(--fg-muted)',
              'font-size': '10',
              'text-anchor': t.anchor,
            })
            .children(t.text),
        ),
        active !== null &&
          props.series.map((s) => {
            const p = scene.points(s.key).find((q) => q.index === active);
            return (
              p &&
              h.circle.key(`focus-${s.key}`).attrs({
                cx: String(p.x),
                cy: String(p.y),
                r: '4',
                fill: s.color,
                stroke: 'var(--background)',
                'stroke-width': '2',
              })
            );
          }),
      ),
    h.div
      .class(stylex.props(styles.tooltip).className)
      .attrs({ 'aria-live': 'polite' })
      .children(
        hoveredDate instanceof Date
          ? `${hoveredDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · ${props.series.map((s) => `${s.label}: ${props.data[active ?? 0]?.[s.key]}`).join(' · ')}`
          : 'Hover, focus, or tap the chart to inspect values',
      ),
  );
}
