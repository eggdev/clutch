import * as Native from '@effect/ui-native/Native';
import type { BarChartOptions } from '@repo/design-system/ui/cartesian-chart-options';
import { barScene, barTooltip, locateBar, stepBar } from '@repo/design-system/ui/cartesian-scene';
import type { BarScene } from '@repo/design-system/ui/cartesian-scene';
import {
  CartesianMessage,
  barChartProps,
  cartesianInit,
  cartesianSpec,
  cartesianSubscriptions,
  cartesianUpdate,
  chartSummary,
  dataRole,
} from '@repo/design-system/ui/cartesian-state';
import type { CartesianProps } from '@repo/design-system/ui/cartesian-state';
import { chartFrame } from '@repo/design-system/ui/chart-frame';
import {
  chartCard,
  chartLabel,
  plotBox,
  tableText,
  themeRole,
} from '@repo/design-system/ui/native/internal/chart-frame';
import {
  chartPath,
  chartSurface,
  chartText,
} from '@repo/design-system/ui/native/internal/chart-svg';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const BarControl = Native.component({ ...cartesianSpec, reads: nativeThemeReads }).make({
  init: cartesianInit,
  update: cartesianUpdate(locateBar),
  subscriptions: cartesianSubscriptions,
  parts: (p, model) => {
    const scene = barScene(p.props, model);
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
              stepBar(scene, p.props.rows.length, actionName === 'decrement' ? -1 : 1),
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

function tooltip<M>(
  h: ThemedH<M>,
  options: BarChartOptions<M>,
  props: CartesianProps,
  s: BarScene,
) {
  const t = h.reads.theme;
  const row = s.focus;
  const settings = options.tooltip === false ? undefined : (options.tooltip ?? {});
  const place = barTooltip(s, { width: 140, height: 24 + 20 * ((row?.values.length ?? 0) + 1) });
  if (row === undefined || settings === undefined || place === undefined) {
    return;
  }
  const indicator = settings.indicator ?? 'dot';
  const heading = settings.heading === false ? undefined : (settings.heading ?? row.heading);
  return {
    style: {
      ...(place.right ? { right: s.width - place.x + 10 } : { left: place.x + 10 }),
      ...(place.bottom ? { bottom: s.height - place.y + 10 } : { top: place.y + 10 }),
    },
    children: [
      heading !== undefined && chartLabel(h, heading, t.fg).style({ fontWeight: '500' }),
      ...props.series.map((series, j) => {
        const fill = themeRole(t, dataRole(row.token ?? series.token));
        let mark = null;
        if (indicator === 'dot') {
          mark = h.view.style({ width: 8, height: 8, borderRadius: 2, backgroundColor: fill });
        } else if (indicator === 'line') {
          mark = h.view.style({ width: 2, height: 10, backgroundColor: fill });
        } else if (indicator === 'dashed') {
          mark = h.view.style({
            width: 0,
            height: 10,
            borderLeftWidth: 2,
            borderStyle: 'dashed',
            borderColor: fill,
          });
        }
        return h.view
          .key(series.label)
          .style({ flexDirection: 'row', alignItems: 'center', gap: 12 })
          .children(
            h.view
              .style({ flexDirection: 'row', alignItems: 'center', gap: 6, flexGrow: 1 })
              .children(mark, chartLabel(h, series.label, t.fgMuted)),
            chartLabel(h, row.texts[j] ?? '', t.fg).style({ fontWeight: '500' }),
          );
      }),
    ],
  };
}

/**
 * Bars of one or more series across categories, grouped or stacked, upright
 * or along the categories. The caller owns the data, the hover and the
 * chosen series; the chart draws its loading, error and empty states.
 */
export function BarChart<M>(h: ThemedH<M>, options: BarChartOptions<M>) {
  const t = h.reads.theme;
  const frame = chartFrame(options);
  const props = barChartProps(options, t.reducedMotion ?? false);
  return chartCard(h, options, frame, () =>
    BarControl(h, {
      key: options.key,
      props,
      onEmit: {
        HoverChanged: ({ index }) => options.onHoverChange?.(index < 0 ? null : index),
      },
      view: (parts) => {
        const s = parts.scene;
        const tip = tooltip(h, options, props, s);
        const focus =
          s.focus === undefined
            ? undefined
            : `${s.focus.heading}, ${props.series.map((x, j) => `${x.label} ${s.focus?.texts[j] ?? ''}`).join(', ')}`;
        return plotBox(h, options.height).children(
          chartSurface
            .style({ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 })
            .prop('vbWidth', s.width)
            .prop('vbHeight', s.height)
            .prop('bbWidth', '100%')
            .prop('bbHeight', '100%')
            .children(
              s.grid.map((l, i) =>
                chartPath
                  .key(`grid-${i}`)
                  .prop('d', `M ${l.x1},${l.y1} L ${l.x2},${l.y2}`)
                  .prop('stroke', t.line)
                  .prop('strokeWidth', 1),
              ),
              s.cursor &&
                chartPath
                  .prop(
                    'd',
                    `M ${s.cursor.x},${s.cursor.y} h ${s.cursor.width} v ${s.cursor.height} h ${-s.cursor.width} Z`,
                  )
                  .prop('fill', t.hover),
              s.bars.map((bar) => {
                const shape = chartPath
                  .key(bar.key)
                  .prop('d', bar.d)
                  .prop('fill', themeRole(t, dataRole(bar.token)))
                  .prop('fillOpacity', s.hover >= 0 && s.hover !== bar.index ? 0.6 : 1);
                return bar.selected
                  ? shape
                      .prop('stroke', themeRole(t, dataRole(bar.token, 'ink')))
                      .prop('strokeWidth', 2)
                      .prop('strokeDasharray', [4, 4])
                  : shape;
              }),
              s.zero &&
                chartPath
                  .prop('d', `M ${s.zero.x1},${s.zero.y1} L ${s.zero.x2},${s.zero.y2}`)
                  .prop('stroke', t.lineStrong)
                  .prop('strokeWidth', 1),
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
              `${options.labels?.summary ?? chartSummary(props, 'Bar chart')} ${tableText(frame)}`,
            )
            .prop('accessibilityValue', { text: focus ?? '' })
            .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }]),
          tip &&
            parts
              .tip(
                h.view.style({
                  position: 'absolute',
                  pointerEvents: 'none',
                  borderWidth: 1,
                  borderColor: t.line,
                  backgroundColor: t.bg,
                  borderRadius: 8,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  gap: 4,
                  minWidth: 128,
                  ...tip.style,
                }),
              )
              .children(...tip.children),
        );
      },
    }),
  );
}
