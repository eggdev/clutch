import type { AdvancedPieChartOptions } from '@repo/design-system/ui/chart-options';
import {
  chartPath,
  chartSurface,
  chartText,
} from '@repo/design-system/ui/native/internal/chart-svg';
import { chartTouchSurface } from '@repo/design-system/ui/native/internal/chart-touch';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { donutGeometry, pieGeometry, pieHit } from '@repo/design-system/ui/pie-geometry';

/** Public native renderer adapter for the shared pie and donut geometry. */
export function AdvancedPieChart<M>(h: ThemedH<M>, props: AdvancedPieChartOptions<M>) {
  const size = props.size ?? props.width ?? 250;
  const scene = props.innerRadius
    ? donutGeometry({ ...props, width: size, height: size })
    : pieGeometry({ ...props, width: size, height: size });
  const focused = props.hoveredIndex ?? null;
  const t = h.reads.theme;
  const overlay = h.view
    .ref(chartTouchSurface)
    .style({ position: 'absolute', inset: 0 })
    .prop('accessible', true)
    .prop('accessibilityRole', 'adjustable')
    .prop('accessibilityLabel', props.ariaLabel ?? 'Pie chart')
    .prop('accessibilityValue', {
      text:
        focused === null
          ? scene.arcs.map((a) => `${a.label}: ${a.value}`).join(', ')
          : `${scene.arcs[focused]?.label}: ${scene.arcs[focused]?.value}`,
    })
    .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
    .on('press', ({ x, y }) => props.onHoverChange?.(pieHit(scene, x, y)))
    .on('pointerMove', ({ offsetX, offsetY }) =>
      props.onHoverChange?.(pieHit(scene, offsetX, offsetY)),
    )
    .on('pointerLeave', () => props.onHoverChange?.(null))
    .on('accessibilityAction', ({ actionName }) =>
      props.onHoverChange?.(
        ((focused ?? -1) + (actionName === 'decrement' ? -1 : 1) + scene.arcs.length) %
          scene.arcs.length,
      ),
    );
  return h.view
    .style({
      position: 'relative',
      width: size,
      maxWidth: '100%',
      aspectRatio: 1,
    })
    .children(
      chartSurface
        .style({ position: 'absolute', inset: 0 })
        .prop('vbWidth', size)
        .prop('vbHeight', size)
        .prop('bbWidth', '100%')
        .prop('bbHeight', '100%')
        .children(
          scene.arcs.map((arc) =>
            chartPath
              .key(arc.label)
              .prop('d', arc.path)
              .prop('fill', arc.color)
              .prop('opacity', focused === null || focused === arc.index ? 1 : 0.55),
          ),
          props.center && [
            chartText(
              scene.cx,
              scene.cy - 6,
              props.center.value ??
                String(
                  focused === null ? scene.total : (scene.arcs[focused]?.value ?? scene.total),
                ),
              t.fg,
              'middle',
              20,
              'bold',
              'middle',
            ),
            chartText(
              scene.cx,
              scene.cy + 16,
              focused === null ? (props.center.label ?? '') : (scene.arcs[focused]?.label ?? ''),
              t.fgMuted,
              'middle',
              11,
              'normal',
              'middle',
            ),
          ],
        ),
      overlay,
      props.legend &&
        h.view.style({ gap: 8 }).children(
          scene.legend.map((item) =>
            h.view
              .key(item.label)
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                opacity: focused === null || focused === item.index ? 1 : 0.55,
              })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', `${item.label}: ${item.value}`)
              .on('press', () => props.onHoverChange?.(focused === item.index ? null : item.index))
              .children(
                h.view.style({
                  width: 8,
                  height: 8,
                  borderRadius: 2,
                  backgroundColor: item.color,
                }),
                h.text.children(item.label),
                h.text.children(String(item.value)),
              ),
          ),
        ),
    );
}
