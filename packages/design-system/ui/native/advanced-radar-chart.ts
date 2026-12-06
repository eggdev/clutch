import type { AdvancedRadarChartOptions } from '@repo/design-system/ui/advanced-radar-chart-options';
import { advancedRadarScene } from '@repo/design-system/ui/advanced-radar-chart-scene';
import {
  chartPath,
  chartSurface,
  chartText,
} from '@repo/design-system/ui/native/internal/chart-svg';
import {
  specialtyTipView,
  specialtyTouch,
} from '@repo/design-system/ui/native/internal/specialty-tip';
import { chartsSpecialty } from '@repo/design-system/ui/native/styles/charts-specialty';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { stepIndex } from '@repo/design-system/ui/specialty-chart-shared';

function circle(cx: number, cy: number, r: number) {
  return `M${cx - r},${cy} a${r},${r} 0 1,0 ${r * 2},0 a${r},${r} 0 1,0 ${-r * 2},0`;
}

/** Public native adapter for the shared radar geometry: grid, labeled axes and one inspectable polygon per series. */
export function AdvancedRadarChart<M>(h: ThemedH<M>, props: AdvancedRadarChartOptions<M>) {
  const t = h.reads.theme;
  const s = chartsSpecialty(t);
  const scene = advancedRadarScene(props);
  const hovered =
    props.hoveredIndex !== undefined && props.hoveredIndex !== null && props.hoveredIndex >= 0
      ? props.hoveredIndex
      : null;
  const tip = scene.tooltip(hovered);
  const count = scene.series.length;
  const shapes = [
    ...(scene.showGrid
      ? [
          ...scene.rings.map((ring) =>
            chartPath
              .key(`ring-${ring.level}`)
              .prop('d', ring.path)
              .prop('fill', 'none')
              .prop('stroke', t.line)
              .prop('strokeWidth', 1),
          ),
          ...scene.axes.map((axis) =>
            chartPath
              .key(`spoke-${axis.index}`)
              .prop('d', `M${scene.cx},${scene.cy} L${axis.edge.x},${axis.edge.y}`)
              .prop('fill', 'none')
              .prop('stroke', t.line)
              .prop('strokeWidth', 1),
          ),
        ]
      : []),
    ...(scene.showLabels
      ? scene.axes.map((axis) =>
          chartText(axis.x, axis.y, axis.text, t.fgMuted, axis.anchor, 12, 'normal', 'central').key(
            `label-${axis.key}`,
          ),
        )
      : []),
    ...scene.series.flatMap((item) => {
      const active = hovered === item.index;
      const opacity = hovered === null || active ? 1 : 0.3;
      return [
        chartPath
          .key(`area-${item.label}`)
          .prop('d', item.path)
          .prop('fill', item.color)
          .prop('fillOpacity', active ? 0.4 : 0.18)
          .prop('stroke', item.color)
          .prop('strokeWidth', active ? 3 : 2)
          .prop('opacity', opacity),
        ...(scene.showPoints
          ? item.points.map((point, index) =>
              chartPath
                .key(`point-${item.label}-${index}`)
                .prop('d', circle(point.x, point.y, active ? 4 : 3))
                .prop('fill', item.color)
                .prop('opacity', opacity),
            )
          : []),
      ];
    }),
  ];
  return h.view.style({ ...s.root.view, width: scene.width, height: scene.height }).children(
    chartSurface
      .style(s.fill.view)
      .prop('vbWidth', scene.width)
      .prop('vbHeight', scene.height)
      .prop('bbWidth', '100%')
      .prop('bbHeight', '100%')
      .children(shapes),
    specialtyTouch(h, {
      label: scene.ariaLabel,
      value:
        hovered === null
          ? scene.series.map((item) => item.summary).join('; ')
          : (scene.series[hovered]?.summary ?? ''),
      onPoint: (x, y) => {
        const index = scene.hit(x, y);
        return props.onHoverChange?.(index < 0 ? null : index);
      },
      onLeave: () => props.onHoverChange?.(null),
      onStep: (step) => {
        const next = stepIndex(hovered, step === 'decrement' ? 'ArrowLeft' : 'ArrowRight', count);
        return next === false ? undefined : props.onHoverChange?.(next);
      },
    }),
    tip && specialtyTipView(h, tip, scene),
  );
}
