import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { PieChartOptions } from '@repo/design-system/ui/chart-options';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@repo/design-system/ui/native/card';
import { Icon } from '@repo/design-system/ui/native/icon';
import {
  chartSurface as surface,
  chartPath as path,
  chartText as textAt,
} from '@repo/design-system/ui/native/internal/chart-svg';
import {
  chartTouchSurface as touchSurface,
  locateChartTouch as localPoint,
} from '@repo/design-system/ui/native/internal/chart-touch';
import { optionSheet } from '@repo/design-system/ui/native/option-sheet';
import { select } from '@repo/design-system/ui/native/styles/select';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import {
  labelAnchor,
  monthOption,
  monthOptions,
  pieBehavior,
  pieDescription,
  pieHit,
  pieMessages,
  pieNote,
  pieScene,
  pieSpec,
  pieTooltip,
  pieTrend,
} from '@repo/design-system/ui/pie-chart';
import type { PieScene } from '@repo/design-system/ui/pie-chart';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { ChevronDown, TrendingUp } from 'lucide';

const Message = UiSchema.TaggedEnum({
  ...pieMessages,
  Touched: { x: Schema.Number, y: Schema.Number },
  Located: { x: Schema.Number, y: Schema.Number },
});

function plot(h: ThemedH<typeof Message.Type>, scene: PieScene) {
  const t = h.reads.theme;
  const tip = pieTooltip(scene);
  const { size, center } = scene;
  return h.view
    .style({
      position: 'relative',
      alignSelf: 'center',
      width: size,
      maxWidth: '100%',
      aspectRatio: 1,
    })
    .children(
      surface
        .style({ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 })
        .prop('vbWidth', size)
        .prop('vbHeight', size)
        .prop('bbWidth', '100%')
        .prop('bbHeight', '100%')
        .children(
          scene.sectors.map((s) =>
            path
              .key(s.series + s.name)
              .prop('d', s.d)
              .prop('fill', s.color),
          ),
          scene.sectors.map(
            (s) =>
              s.extra !== undefined &&
              path.key(`outer${s.name}`).prop('d', s.extra).prop('fill', s.color),
          ),
          scene.labelMode &&
            scene.labelsVisible &&
            scene.sectors.flatMap((s) => {
              const inside = scene.labelMode === 'inside';
              const pos = inside ? s.anchor : s.tip;
              return [
                scene.labelMode === 'line' &&
                  path
                    .key(`leader${s.name}`)
                    .prop('d', `M ${s.edge.x},${s.edge.y} L ${pos.x},${pos.y}`)
                    .prop('stroke', s.color)
                    .prop('strokeWidth', 1),
                textAt(
                  pos.x,
                  pos.y + (inside ? 12 * 0.355 : 0),
                  inside ? s.name : String(s.value),
                  inside ? t.bg : t.fg,
                  labelAnchor(inside, pos.x, center.x),
                  12,
                  'normal',
                  scene.labelMode === 'line' ? 'middle' : 'baseline',
                ).key(`label${s.name}`),
              ];
            }),
          scene.centerValue !== undefined && [
            textAt(
              center.x,
              center.y,
              scene.centerValue.toLocaleString('en-US'),
              t.fg,
              'middle',
              30,
              'bold',
              'middle',
            ),
            textAt(
              center.x,
              center.y + 24,
              'Visitors',
              t.fgMuted,
              'middle',
              12,
              'normal',
              'middle',
            ),
          ],
        ),
      scene.legend
        ? h.view
            .style({
              position: 'absolute',
              bottom: 13,
              left: 5,
              right: 5,
              flexDirection: 'row',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: 8,
            })
            .children(
              scene.sectors.map((s) =>
                h.view
                  .key(s.name)
                  .style({
                    flexBasis: '25%',
                    flexDirection: 'row',
                    justifyContent: 'center',
                    alignItems: 'center',
                    gap: 6,
                  })
                  .children(
                    h.view.style({
                      width: 8,
                      height: 8,
                      borderRadius: 2,
                      backgroundColor: s.color,
                    }),
                    h.text
                      .style({
                        fontFamily: nativeMetrics.fontFamily,
                        fontSize: 12,
                        lineHeight: 16,
                        color: t.fgMuted,
                      })
                      .children(s.name),
                  ),
              ),
            )
        : h.view
            .ref(touchSurface)
            .style({ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 })
            .prop('accessible', true)
            .prop('accessibilityRole', 'adjustable')
            .prop('accessibilityLabel', scene.title)
            .prop('accessibilityValue', {
              text: scene.focused
                ? `${scene.focused.name}: ${scene.focused.value}`
                : scene.sectors.map((s) => `${s.name}: ${s.value}`).join(', '),
            })
            .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
            .on('press', ({ x, y }) => Message.Touched({ x, y }))
            .on('accessibilityAction', ({ actionName }) =>
              Message.Focus({
                index:
                  ((scene.focused ? scene.sectors.indexOf(scene.focused) : -1) +
                    (actionName === 'decrement' ? -1 : 1) +
                    scene.sectors.length) %
                  scene.sectors.length,
              }),
            )
            .on('pointerMove', ({ offsetX, offsetY }) =>
              Message.Focus({ index: pieHit(scene, offsetX, offsetY) }),
            )
            .on('pointerLeave', Message.Focus({ index: -1 })),
      tip &&
        h.view
          .style({
            position: 'absolute',
            pointerEvents: 'none',
            borderWidth: 1,
            borderColor: t.line,
            borderRadius: 10,
            backgroundColor: t.bg,
            paddingHorizontal: 12,
            paddingVertical: 8,
            ...(tip.right ? { right: size - tip.x + 10 } : { left: tip.x + 10 }),
            ...(tip.bottom ? { bottom: size - tip.y + 10 } : { top: tip.y + 10 }),
          })
          .children(
            tip.heading !== undefined &&
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 12,
                  fontWeight: '500',
                  color: t.fg,
                  marginBottom: 4,
                })
                .children(tip.heading),
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 6 }).children(
              h.view.style({
                width: scene.stacked ? 2 : 8,
                height: scene.stacked ? 10 : 8,
                borderRadius: 2,
                backgroundColor: tip.color,
              }),
              h.text
                .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 12, color: t.fgMuted })
                .children(tip.label),
              h.text
                .style({
                  marginLeft: 6,
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 12,
                  fontWeight: '500',
                  color: t.fg,
                })
                .children(String(tip.value)),
            ),
          ),
    );
}

const Chart = Native.component({ ...pieSpec, message: Message, reads: nativeThemeReads }).make({
  ...pieBehavior,
  update: {
    ...pieBehavior.update,
    Touched: ($, { x, y }) => $.run(localPoint.make({ x, y })),
    Located: ($, { x, y }) => {
      const scene = pieScene($.props.name, $.model);
      return $.evolve({ hover: pieHit(scene, x * scene.size, y * scene.size) });
    },
  },
  view: (h, model) => {
    const scene = pieScene(h.props.name, model);
    const t = h.reads.theme;
    const selectedMonth = monthOption(model.month);
    const title = CardTitle(h).children(scene.title);
    const description = CardDescription(h).children(pieDescription);
    return Card(h)
      .style({ width: '100%' })
      .children(
        CardHeader(h)
          .style({
            paddingBottom: 0,
            ...(scene.interactive
              ? ({
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                } as const)
              : ({ alignItems: 'center' } as const)),
          })
          .children(
            scene.interactive
              ? h.view.style({ flex: 1, gap: 4 }).children(title, description)
              : [title, description],
            scene.interactive &&
              Pressable(h, { onPress: Message.Open({ open: true }) })
                .prop('accessibilityRole', 'combobox')
                .prop('accessible', true)
                .prop('accessibilityLabel', 'Select a value')
                .prop('accessibilityState', { expanded: model.open })
                .style({
                  ...select(t).trigger.view,
                  height: 28,
                  width: 130,
                  borderRadius: 8,
                  borderColor: t.line,
                  backgroundColor: t.press,
                  paddingHorizontal: 10,
                })
                .children(
                  h.view.style({
                    width: 12,
                    height: 12,
                    borderRadius: 2,
                    backgroundColor: selectedMonth.color,
                  }),
                  h.text
                    .style({
                      flex: 1,
                      color: t.fg,
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: 12,
                    })
                    .children(selectedMonth.label),
                  Icon(h, { icon: ChevronDown, size: 14 }),
                ),
          ),
        CardContent(h).style({ paddingBottom: 0 }).children(plot(h, scene)),
        scene.footer &&
          CardFooter(h)
            .style({ flexDirection: 'column', gap: 8 })
            .children(
              h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    color: t.fg,
                    fontSize: 14,
                    lineHeight: 14,
                    fontWeight: '500',
                  })
                  .children(pieTrend),
                scene.trendIcon && Icon(h, { icon: TrendingUp, size: 16 }),
              ),
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  color: t.fgMuted,
                  fontSize: 14,
                  lineHeight: 14,
                  textAlign: 'center',
                })
                .children(pieNote),
            ),
        model.open &&
          optionSheet(h, {
            items: monthOptions.map((m) => ({ ...m, selected: m.value === model.month })),
            onSelect: (month) => Message.Select({ month }),
            onClose: Message.Open({ open: false }),
            role: 'button',
          }),
      );
  },
});
export function PieChart<M>(h: ThemedH<M>, { name }: PieChartOptions) {
  return Chart(h, { key: name, props: { name } });
}
