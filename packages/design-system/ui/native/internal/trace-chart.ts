import * as Native from '@effect/ui-native/Native';
import type { CartesianChartOptions } from '@repo/design-system/ui/cartesian-chart-options';
import {
  CartesianMessage,
  cartesianInit,
  cartesianSpec,
  cartesianSubscriptions,
  cartesianUpdate,
  chartSummary,
  dataRole,
} from '@repo/design-system/ui/cartesian-state';
import type { CartesianProps } from '@repo/design-system/ui/cartesian-state';
import {
  locateTrace,
  stepTrace,
  traceScene,
  traceTooltip,
} from '@repo/design-system/ui/cartesian-traces';
import { chartFrame } from '@repo/design-system/ui/chart-frame';
import { dotPath } from '@repo/design-system/ui/chart-traces';
import {
  chartCard,
  chartTooltip,
  plotBox,
  tableText,
  themeRole,
  tipBox,
  tipEstimate,
} from '@repo/design-system/ui/native/internal/chart-frame';
import {
  chartDefs,
  chartGradient,
  chartPath,
  chartSurface,
  chartText,
} from '@repo/design-system/ui/native/internal/chart-svg';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const TraceControl = Native.component({ ...cartesianSpec, reads: nativeThemeReads }).make({
  init: cartesianInit,
  update: cartesianUpdate(locateTrace),
  subscriptions: cartesianSubscriptions,
  parts: (p, model) => {
    const scene = traceScene(p.props, model);
    return {
      scene,
      surface: p.part('view', (view) =>
        view
          .on('layout', (e) =>
            CartesianMessage.Resize({ width: e.layout.width, height: e.layout.height }),
          )
          .on('pointerDown', ({ offsetX, offsetY }) =>
            CartesianMessage.Pointer({ x: offsetX, y: offsetY }),
          )
          .on('pointerMove', ({ offsetX, offsetY }) =>
            CartesianMessage.Pointer({ x: offsetX, y: offsetY }),
          )
          .on('pointerLeave', CartesianMessage.Hover({ index: -1, x: 0, y: 0 }))
          .on('accessibilityAction', ({ actionName }) =>
            CartesianMessage.Hover(
              stepTrace(scene, p.props.rows.length, actionName === 'decrement' ? -1 : 1),
            ),
          ),
      ),
      tip: p.part('view', (view) =>
        view.on('layout', (e) =>
          CartesianMessage.TipSize({ width: e.layout.width, height: e.layout.height }),
        ),
      ),
    };
  },
});

/** A line or an area chart's card around its plot, on the shared trace scene. */
export function traceChart<M>(
  h: ThemedH<M>,
  options: CartesianChartOptions<M>,
  props: CartesianProps,
  kind: string,
) {
  const t = h.reads.theme;
  const frame = chartFrame(options);
  return chartCard(h, options, frame, () =>
    TraceControl(h, {
      key: options.key,
      props,
      onEmit: {
        HoverChanged: ({ index }) => options.onHoverChange?.(index < 0 ? null : index),
      },
      view: (parts) => {
        const s = parts.scene;
        const tip = chartTooltip(
          h,
          options,
          props.series,
          s.focus,
          s.focus && traceTooltip(s, tipEstimate(s.focus)),
          s,
        );
        const focus =
          s.focus === undefined
            ? ''
            : `${s.focus.heading}, ${props.series.map((x, j) => `${x.label} ${s.focus?.texts[j] ?? ''}`).join(', ')}`;
        const gradientId = (key: string) => `${props.id}-${key}`;
        return plotBox(h, options.height).children(
          chartSurface
            .style({ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 })
            .prop('vbWidth', s.width)
            .prop('vbHeight', s.height)
            .prop('bbWidth', '100%')
            .prop('bbHeight', '100%')
            .children(
              props.gradient &&
                chartDefs.children(
                  s.paths
                    .filter((path) => path.fill)
                    .map((path) => {
                      const color = themeRole(t, dataRole(path.token));
                      return chartGradient(gradientId(path.key), false, [
                        [0.05, color, 0.8],
                        [0.95, color, 0.1],
                      ]);
                    }),
                ),
              s.grid.map((l, i) =>
                chartPath
                  .key(`grid-${i}`)
                  .prop('d', `M ${l.x1},${l.y1} L ${l.x2},${l.y2}`)
                  .prop('stroke', t.line)
                  .prop('strokeWidth', 1),
              ),
              s.cursor &&
                chartPath
                  .prop('d', `M ${s.cursor.x},${s.cursor.y1} L ${s.cursor.x},${s.cursor.y2}`)
                  .prop('stroke', t.lineStrong)
                  .prop('strokeWidth', 1),
              s.paths.map((path) => {
                const color = themeRole(t, dataRole(path.token));
                if (path.fill) {
                  return chartPath
                    .key(path.key)
                    .prop('d', path.d)
                    .prop('fill', props.gradient ? `url(#${gradientId(path.key)})` : color)
                    .prop('fillOpacity', (props.gradient ? 1 : 0.4) * s.progress);
                }
                const edge = chartPath
                  .key(path.key)
                  .prop('d', path.d)
                  .prop('fill', 'none')
                  .prop(
                    'stroke',
                    props.kind === 'line' ? color : themeRole(t, dataRole(path.token, 'ink')),
                  )
                  .prop('strokeWidth', 2);
                return s.progress < 1 ? edge.prop('strokeOpacity', s.progress) : edge;
              }),
              s.dots.map((dot, i) =>
                chartPath
                  .key(`dot-${i}`)
                  .prop('d', dotPath(dot))
                  .prop('fill', themeRole(t, dataRole(dot.token)))
                  .prop('stroke', dot.active ? t.bg : 'none')
                  .prop('strokeWidth', 2),
              ),
              s.texts.map((l, i) =>
                chartText(l.x, l.y + l.dy * 12, l.text, themeRole(t, l.tone), l.anchor).key(
                  `text-${i}`,
                ),
              ),
            ),
          parts
            .surface(h.view.style({ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }))
            .prop('accessible', true)
            .prop('accessibilityRole', 'adjustable')
            .prop('accessibilityLabel', options.title)
            .prop(
              'accessibilityHint',
              `${options.labels?.summary ?? chartSummary(props, kind)} ${tableText(frame)}`,
            )
            .prop('accessibilityValue', { text: focus })
            .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }]),
          tip && parts.tip(tipBox(h, tip.style)).children(...tip.children),
        );
      },
    }),
  );
}
