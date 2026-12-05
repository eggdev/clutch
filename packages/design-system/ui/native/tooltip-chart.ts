import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { TooltipChartOptions } from '@repo/design-system/ui/chart-options';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@repo/design-system/ui/native/card';
import { Icon } from '@repo/design-system/ui/native/icon';
import {
  chartSurface,
  chartPath,
  chartText,
} from '@repo/design-system/ui/native/internal/chart-svg';
import {
  chartTouchSurface,
  locateChartTouch,
} from '@repo/design-system/ui/native/internal/chart-touch';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { TooltipChartName } from '@repo/design-system/ui/tooltip-chart';
import {
  tooltipChartBehavior,
  tooltipChartBars,
  tooltipChartKey,
  tooltipChartPresentation,
  tooltipChartSpec,
  tooltipChartIndexAt,
  TooltipChartMessage,
} from '@repo/design-system/ui/tooltip-chart';
import { Footprints, Waves } from 'lucide';

const Message = TooltipChartMessage;
type H = ThemedH<typeof Message.Type>;

function plot(h: H, name: TooltipChartName, index: number) {
  const t = h.reads.theme;
  const scene = tooltipChartPresentation(name, index);
  const bars = tooltipChartBars();
  const top = 12;
  const plotHeight = 236;
  const act = (direction: number) => tooltipChartKey(index, direction);
  return h.view.style({ width: '100%', height: 280, position: 'relative' }).children(
    chartSurface
      .style({ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 })
      .prop('vbWidth', 640)
      .prop('vbHeight', 280)
      .prop('bbWidth', '100%')
      .prop('bbHeight', '100%')
      .children(
        [0, 150, 300, 450, 600].flatMap((value) => {
          const y = top + plotHeight * (1 - value / 600);
          return [
            chartPath
              .key(`grid-${value}`)
              .prop('d', `M 38,${y} L 626,${y}`)
              .prop('stroke', t.line)
              .prop('strokeOpacity', 0.5)
              .prop('strokeWidth', 1),
            chartText(30, y + 4, String(value), t.fgMuted, 'end').key(`axis-${value}`),
          ];
        }),
        bars.map((bar) =>
          chartPath
            .key(bar.key)
            .prop('d', `M ${bar.x},${bar.y} h ${bar.width} v ${bar.height} h ${-bar.width} Z`)
            .prop('fill', bar.color),
        ),
        scene.data.map((row, i) =>
          chartText(
            38 + (588 / 6) * (i + 0.5),
            267,
            scene.tickLabel && i === index
              ? scene.tickLabel
              : new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(
                  new Date(`${row.date}T00:00:00Z`),
                ),
            t.fgMuted,
            'middle',
          ).key(`tick-${i}`),
        ),
      ),
    h.view
      .ref(chartTouchSurface)
      .style({ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 })
      .prop('accessible', true)
      .prop('accessibilityRole', 'adjustable')
      .prop('accessibilityLabel', scene.title)
      .prop('accessibilityValue', {
        text: `${scene.date}, ${scene.rows.map((row) => `${row.label}: ${row.value}${scene.valueFormat ? ' kcal' : ''}`).join(', ')}`,
      })
      .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
      .on('accessibilityAction', ({ actionName }) => act(actionName === 'decrement' ? -1 : 1))
      .on('press', ({ x, y }) => Message.Touched({ x, y })),
    h.view
      .style({
        position: 'absolute',
        top: 8,
        left: 48,
        minWidth: 130,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderWidth: 1,
        borderColor: t.line,
        borderRadius: 10,
        backgroundColor: t.bg,
        elevation: 3,
      })
      .prop('pointerEvents', 'none')
      .children(
        scene.label !== undefined &&
          h.text
            .style({
              color: t.fg,
              fontFamily: nativeMetrics.fontFamily,
              fontSize: 12,
              fontWeight: '500',
              marginBottom: 4,
            })
            .children(scene.label),
        ...scene.rows.map((row) =>
          h.view
            .key(row.key)
            .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
            .children(
              scene.indicator === 'line'
                ? h.view.style({ width: 12, height: 2, backgroundColor: row.color })
                : !scene.hideIndicator &&
                    h.view.style({
                      width: 8,
                      height: 8,
                      borderRadius: 2,
                      backgroundColor: row.color,
                    }),
              row.icon
                ? Icon(h, { icon: row.icon === 'Footprints' ? Footprints : Waves, size: 14 })
                : undefined,
              h.text
                .style({ color: t.fgMuted, fontFamily: nativeMetrics.fontFamily, fontSize: 12 })
                .children(row.label),
              h.text
                .style({
                  marginLeft: 'auto',
                  color: t.fg,
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 12,
                  fontWeight: '500',
                })
                .children(`${row.value}${scene.valueFormat ? ' kcal' : ''}`),
            ),
        ),
        scene.total !== undefined &&
          h.view
            .style({
              flexDirection: 'row',
              justifyContent: 'space-between',
              marginTop: 6,
              paddingTop: 6,
              borderTopWidth: 1,
              borderColor: t.line,
            })
            .children(
              h.text
                .style({
                  color: t.fg,
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 12,
                  fontWeight: '500',
                })
                .children('Total'),
              h.text
                .style({
                  color: t.fg,
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 12,
                  fontWeight: '500',
                })
                .children(`${scene.total} kcal`),
            ),
      ),
    h.view
      .style({ flexDirection: 'row', justifyContent: 'center', gap: 12, paddingTop: 4 })
      .children(
        Pressable(h, { onPress: act(-1) })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', 'Previous date')
          .children(h.text.style({ color: t.fgMuted, fontSize: 12 }).children('Previous')),
        Pressable(h, { onPress: act(1) })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', 'Next date')
          .children(h.text.style({ color: t.fgMuted, fontSize: 12 }).children('Next')),
      ),
  );
}

const Chart = Native.component({
  ...tooltipChartSpec,
  message: Message,
  reads: nativeThemeReads,
}).make({
  ...tooltipChartBehavior,
  update: {
    Resize: ($, size) => $.evolve(size),
    Hover: ($, { index }) => $.evolve({ index }),
    Touched: ($, point) => $.run(locateChartTouch.make(point)),
    Located: ($, point) => $.evolve({ index: tooltipChartIndexAt(point.x * 640, 640) }),
  },
  view: (h, model) => {
    const scene = tooltipChartPresentation(h.props.name, model.index);
    return Card(h)
      .style({ width: '100%' })
      .children(
        CardHeader(h).children(
          CardTitle(h).children(scene.title),
          CardDescription(h).children(scene.description),
        ),
        CardContent(h).children(plot(h, h.props.name, model.index)),
      );
  },
});

export function TooltipChart<M>(h: ThemedH<M>, options: TooltipChartOptions) {
  return Chart(h, { key: options.name, props: { name: options.name } });
}
