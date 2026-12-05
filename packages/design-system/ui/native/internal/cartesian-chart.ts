import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  chartBehavior,
  chartCursor,
  chartKey,
  chartTooltip,
  chartInspect,
} from '@repo/design-system/ui/cartesian-behavior';
import type { CartesianScene } from '@repo/design-system/ui/cartesian-chart';
import { cartesianScene, rangeOptions } from '@repo/design-system/ui/cartesian-chart';
import {
  chartSeries,
  chartMessages,
  chartSpec,
  chartTotals,
} from '@repo/design-system/ui/cartesian-model';
import type { CartesianName } from '@repo/design-system/ui/cartesian-variants';
import { dotPath } from '@repo/design-system/ui/chart-traces';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '@repo/design-system/ui/native/card';
import { Icon } from '@repo/design-system/ui/native/icon';
import {
  chartPath,
  chartDefs,
  chartGradient,
  chartSurface,
  chartText,
} from '@repo/design-system/ui/native/internal/chart-svg';
import {
  chartTouchSurface,
  locateChartTouch,
} from '@repo/design-system/ui/native/internal/chart-touch';
import { Select } from '@repo/design-system/ui/native/select';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { pieDescription, pieTrend, pieNote } from '@repo/design-system/ui/pie-chart';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { TrendingDown, TrendingUp } from 'lucide';

const Message = UiSchema.TaggedEnum({
  ...chartMessages,
  Touched: { x: Schema.Number, y: Schema.Number },
  Located: { x: Schema.Number, y: Schema.Number },
});
type H = ThemedH<typeof Message.Type>;
function small(h: H, text: string, color: string) {
  return h.text
    .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 12, lineHeight: 16, color })
    .children(text);
}
function areaIcon(h: H, name: CartesianName, label: string) {
  if (name !== 'chart-area-icons') {
    return null;
  }
  if (label === 'Desktop') {
    return Icon(h, { icon: TrendingDown, size: 14 });
  }
  if (label === 'Mobile') {
    return Icon(h, { icon: TrendingUp, size: 14 });
  }
  return null;
}
function rangeDescription(range: number) {
  if (range === 90) {
    return 'Showing total visitors for the last 3 months';
  }
  if (range === 30) {
    return 'Showing total visitors for the last 30 days';
  }
  return 'Showing total visitors for the last 7 days';
}
function showDefaultHeader(scene: CartesianScene) {
  return (
    !(scene.interactive && !scene.name.startsWith('chart-area')) &&
    scene.name !== 'chart-area-interactive'
  );
}
function plot(h: H, s: CartesianScene) {
  const t = h.reads.theme;
  const cursor = chartCursor(s);
  const tip = chartTooltip(s);
  return h.view
    .style({ width: '100%', ...(s.interactive ? { height: 250 } : { aspectRatio: 16 / 9 }) })
    .on('layout', (e) => Message.Resize({ width: e.layout.width, height: e.layout.height }))
    .children(
      chartSurface
        .style({ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 })
        .prop('vbWidth', s.width)
        .prop('vbHeight', s.height)
        .prop('bbWidth', '100%')
        .prop('bbHeight', '100%')
        .children(
          chartDefs.children(
            s.paths
              .map(
                (path, i) =>
                  path.gradient &&
                  typeof path.fill === 'string' &&
                  chartGradient(i === 0 ? 'fillMobile' : 'fillDesktop', false, [
                    [0.05, path.fill, 0.8],
                    [0.95, path.fill, 0.1],
                  ]),
              )
              .filter(Boolean),
          ),
          s.grid.map((l, i) =>
            chartPath
              .key(String(i))
              .prop('d', `M ${l.x1},${l.y1} L ${l.x2},${l.y2}`)
              .prop('stroke', t.line)
              .prop('strokeOpacity', 0.5)
              .prop('strokeWidth', 1),
          ),
          cursor !== undefined &&
            chartPath
              .prop(
                'd',
                `M ${cursor.x},${cursor.y} h ${cursor.width} v ${cursor.height} h ${-cursor.width} Z`,
              )
              .prop('fill', t.surface),
          s.bars.map((b) => {
            const shape = chartPath
              .key(b.category + b.label)
              .prop('d', b.d)
              .prop('fill', b.color);
            return b.highlighted
              ? shape
                  .prop('fillOpacity', 0.8)
                  .prop('stroke', b.color)
                  .prop('strokeWidth', 2)
                  .prop('strokeDasharray', [4, 4])
                  .prop('strokeDashoffset', 4)
              : shape;
          }),
          s.paths.map((path, i) => {
            const line = chartPath
              .key(`curve-${i}`)
              .prop('d', path.d)
              .prop(
                'fill',
                path.gradient
                  ? `url(#${i === 0 ? 'fillMobile' : 'fillDesktop'})`
                  : (path.fill ?? 'none'),
              )
              .prop('fillOpacity', path.opacity)
              .prop('stroke', path.stroke)
              .prop('strokeWidth', 2);
            return s.progress < 1
              ? line.prop('strokeDasharray', [path.length * s.progress, path.length])
              : line;
          }),
          s.dots.map((dot, i) =>
            chartPath
              .key(`dot-${i}`)
              .prop('d', dotPath(dot))
              .prop('fill', dot.kind === 'commit' ? t.bg : dot.fill)
              .prop('stroke', dot.active ? 'transparent' : dot.stroke)
              .prop('strokeWidth', 2)
              .prop('strokeLinecap', 1),
          ),
          [...s.axes, ...s.labels].map((l, i) => {
            let { color } = l;
            if (color === 'fgMuted') {
              color = t.fgMuted;
            } else if (color === 'fg') {
              color = t.fg;
            } else if (color === 'bg') {
              color = t.bg;
            }
            return chartText(l.x, l.y + l.dy * 12, l.text, color, l.anchor).key(`label-${i}`);
          }),
        ),
      s.legend &&
        h.view
          .style({
            position: 'absolute',
            bottom: 5,
            left: 5,
            right: 5,
            height: 28,
            paddingTop: 12,
            flexDirection: 'row',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 16,
          })
          .children(
            s.rows[0]?.values.map((v) =>
              h.view
                .key(v.label)
                .style({ flexDirection: 'row', gap: 6, alignItems: 'center' })
                .children(
                  h.view.style({ width: 8, height: 8, borderRadius: 2, backgroundColor: v.color }),
                  areaIcon(h, s.name, v.label),
                  small(h, v.label, t.fgMuted),
                ),
            ),
          ),
      h.view
        .ref(chartTouchSurface)
        .style({ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 })
        .prop('accessible', true)
        .prop('accessibilityRole', 'adjustable')
        .prop('accessibilityLabel', s.title)
        .prop('accessibilityValue', {
          text: s.focus
            ? `${s.focus.category}, ${s.focus.values.map((v) => `${v.label}: ${v.value}`).join(', ')}`
            : `${s.rows.length} data points`,
        })
        .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
        .on('accessibilityAction', ({ actionName }) =>
          chartKey(s, actionName === 'decrement' ? -1 : 1),
        )
        .on('press', ({ x, y }) => Message.Touched({ x, y }))
        .on('pointerMove', ({ offsetX, offsetY }) => chartInspect(s, offsetX, offsetY))
        .on('pointerLeave', Message.Hover({ index: -1, x: 0, y: 0 })),
      tip !== undefined &&
        h.view
          .style({
            position: 'absolute',
            pointerEvents: 'none',
            borderWidth: 1,
            borderColor: t.line,
            backgroundColor: t.bg,
            borderRadius: 10,
            paddingHorizontal: 12,
            paddingVertical: 8,
            ...(s.interactive && { width: 150 }),
            ...(tip.right ? { right: s.width - tip.x + 10 } : { left: tip.x + 10 }),
            ...(tip.bottom ? { bottom: s.height - tip.y + 10 } : { top: tip.y + 10 }),
          })
          .children(
            tip.heading !== undefined &&
              small(h, tip.heading, t.fg).style({ fontWeight: '500', marginBottom: 4 }),
            ...tip.row.values.map((v) =>
              h.view
                .key(v.label)
                .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
                .children(
                  s.name !== 'chart-bar-negative' &&
                    h.view.style({
                      width: s.name === 'chart-bar-label-custom' ? 2 : 8,
                      height: s.name === 'chart-bar-label-custom' ? 10 : 8,
                      borderRadius: 2,
                      backgroundColor: v.color,
                    }),
                  small(h, v.label, t.fgMuted),
                  small(h, String(v.value), t.fg).style({ marginLeft: 6, fontWeight: '500' }),
                ),
            ),
          ),
    );
}
const Chart = Native.component({ ...chartSpec, message: Message, reads: nativeThemeReads }).make({
  ...chartBehavior,
  update: {
    ...chartBehavior.update,
    Touched: ($, { x, y }) => $.run(locateChartTouch.make({ x, y })),
    Located: ($, { x, y }) => {
      const scene = cartesianScene($.props.name, $.model);
      const hit = chartInspect(scene, x * scene.width, y * scene.height);
      return $.evolve({ hover: hit.index, x: hit.x, y: hit.y });
    },
  },
  view: (h, model) => {
    const s = cartesianScene(h.props.name, model);
    const t = h.reads.theme;
    const title = CardTitle(h).children(s.title);
    const wide = s.width >= 624;
    return Card(h)
      .style({ width: '100%' })
      .children(
        s.interactive &&
          !s.name.startsWith('chart-area') &&
          h.view
            .style({
              flexDirection: wide ? 'row' : 'column',
              borderBottomWidth: 1,
              borderColor: t.line,
            })
            .children(
              h.view
                .style({
                  ...(wide && { flex: 1 }),
                  justifyContent: 'center',
                  gap: 4,
                  paddingHorizontal: 24,
                  paddingTop: wide ? 0 : 16,
                  paddingBottom: wide ? 0 : 12,
                })
                .children(
                  title,
                  CardDescription(h).children('Showing total visitors for the last 3 months'),
                ),
              h.view.style({ flexDirection: 'row' }).children(
                chartSeries.map((key) =>
                  Pressable(h, { onPress: Message.Series({ series: key }) })
                    .key(key)
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', key === 'desktop' ? 'Desktop' : 'Mobile')
                    .prop('accessibilityState', { selected: key === s.series })
                    .style({
                      flexGrow: 1,
                      gap: 4,
                      paddingHorizontal: wide ? 32 : 24,
                      paddingVertical: wide ? 24 : 16,
                      borderLeftWidth: 1,
                      borderTopWidth: wide ? 0 : 1,
                      borderColor: t.line,
                      ...(key === s.series && { backgroundColor: t.surface }),
                    })
                    .children(
                      small(h, key === 'desktop' ? 'Desktop' : 'Mobile', t.fgMuted),
                      h.text
                        .style({
                          fontFamily: nativeMetrics.fontFamily,
                          fontWeight: '700',
                          fontSize: wide ? 30 : 18,
                          color: t.fg,
                        })
                        .children(chartTotals[key].toLocaleString('en-US')),
                    ),
                ),
              ),
            ),
        s.name === 'chart-area-interactive' &&
          h.view
            .style({
              flexDirection: wide ? 'row' : 'column',
              borderBottomWidth: 1,
              borderColor: t.line,
            })
            .children(
              h.view
                .style({
                  ...(wide && { flex: 1 }),
                  justifyContent: 'center',
                  gap: 4,
                  paddingHorizontal: 24,
                  paddingTop: wide ? 0 : 16,
                  paddingBottom: wide ? 0 : 12,
                })
                .children(title, CardDescription(h).children(rangeDescription(s.range))),
              Select(h, {
                key: 'area-range',
                label: 'Select a value',
                open: s.rangeOpen,
                value: String(s.range),
                options: rangeOptions,
                placeholder: 'Last 3 months',
                onOpenChange: (open) => Message.OpenRange({ open }),
                onSelect: (value) => Message.Range({ range: Number(value) }),
              }),
            ),
        showDefaultHeader(s) &&
          CardHeader(h).children(title, CardDescription(h).children(pieDescription)),
        CardContent(h)
          .style(
            s.interactive ? { paddingHorizontal: wide ? 24 : 8, paddingTop: wide ? 24 : 0 } : {},
          )
          .children(plot(h, s)),
        !s.interactive &&
          CardFooter(h)
            .style({ flexDirection: 'column', alignItems: 'flex-start', gap: 8 })
            .children(
              h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 14,
                    lineHeight: 14,
                    fontWeight: '500',
                    color: t.fg,
                  })
                  .children(pieTrend),
                s.name !== 'chart-bar' &&
                  s.name !== 'chart-line' &&
                  Icon(h, { icon: TrendingUp, size: 16 }),
              ),
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 14,
                  lineHeight: 14,
                  color: t.fgMuted,
                })
                .children(pieNote),
            ),
      );
  },
});
export function CartesianChart<M>(h: ThemedH<M>, name: CartesianName) {
  return Chart(h, { key: name, props: { name } });
}
