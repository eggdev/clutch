import type { AdvancedPieChartOptions } from '@repo/design-system/ui/chart-options';
import { donutGeometry, pieGeometry } from '@repo/design-system/ui/pie-geometry';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const styles = stylex.create({
  root: { position: 'relative', width: '100%', aspectRatio: '1' },
  svg: { display: 'block', width: '100%', height: '100%', overflow: 'visible' },
  legend: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    listStyle: 'none',
    padding: 0,
    margin: 0,
  },
  item: {
    display: 'grid',
    gridTemplateColumns: '10px 1fr auto',
    alignItems: 'center',
    gap: 8,
    fontSize: 14,
  },
  dot: { width: 8, height: 8, borderRadius: 2 },
});

/** Public renderer adapter for the shared pie and donut geometry. */
export function AdvancedPieChart<M>(h: Html.H<M>, props: AdvancedPieChartOptions<M>) {
  const size = props.size ?? props.width ?? 250;
  const scene = props.innerRadius
    ? donutGeometry({ ...props, width: size, height: size })
    : pieGeometry({ ...props, width: size, height: size });
  const hovered = props.hoveredIndex ?? null;
  const focus = (index: number | null) => () => props.onHoverChange?.(index);
  return h.div.class(stylex.props(styles.root).className).children(
    h.svg
      .class(stylex.props(styles.svg).className)
      .attrs({
        viewBox: `0 0 ${size} ${size}`,
        role: 'group',
        'aria-label': props.ariaLabel ?? 'Pie chart',
      })
      .on('pointerleave', focus(null))
      .children(
        scene.arcs.map((arc) =>
          h.path
            .key(arc.label)
            .attrs({
              d: arc.path,
              fill: arc.color,
              role: 'img',
              tabindex: '0',
              'aria-label': `${arc.label}: ${arc.value}`,
            })
            .style({
              opacity: hovered === null || hovered === arc.index ? '1' : '0.55',
            })
            .on('pointerenter', focus(arc.index))
            .on('focus', focus(arc.index))
            .on('blur', focus(null))
            .on('click', focus(arc.index)),
        ),
        props.center &&
          h.g.children(
            h.svgText
              .attrs({
                x: String(scene.cx),
                y: String(scene.cy - 6),
                'text-anchor': 'middle',
                'dominant-baseline': 'middle',
              })
              .children(
                props.center.value ??
                  String(
                    hovered === null ? scene.total : (scene.arcs[hovered]?.value ?? scene.total),
                  ),
              ),
            h.svgText
              .attrs({
                x: String(scene.cx),
                y: String(scene.cy + 16),
                'text-anchor': 'middle',
                'dominant-baseline': 'middle',
              })
              .children(
                hovered === null
                  ? props.center.label
                  : (scene.arcs[hovered]?.label ?? props.center.label ?? ''),
              ),
          ),
      ),
    props.legend &&
      h.ul.class(stylex.props(styles.legend).className).children(
        scene.legend.map((item) =>
          h.li
            .key(item.label)
            .class(stylex.props(styles.item).className)
            .style({
              opacity: hovered === null || hovered === item.index ? '1' : '0.55',
            })
            .on('pointerenter', focus(item.index))
            .on('pointerleave', focus(null))
            .on('focus', focus(item.index))
            .children(
              h.span
                .class(stylex.props(styles.dot).className)
                .style({ backgroundColor: item.color }),
              h.span.children(item.label),
              h.strong.children(String(item.value)),
            ),
        ),
      ),
  );
}
