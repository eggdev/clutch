import * as Native from '@effect/ui-native/Native';
import type { RadialChartOptions } from '@repo/design-system/ui/chart-options';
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
import { chartSurface as surface } from '@repo/design-system/ui/native/internal/chart-svg';
import {
  chartTouchSurface,
  locateChartTouch,
} from '@repo/design-system/ui/native/internal/chart-touch';
import {
  radialShapes,
  radialTooltipView,
} from '@repo/design-system/ui/native/internal/radial-plot';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { radialBehavior, radialMessages, radialSpec } from '@repo/design-system/ui/radial-chart';
import {
  radialChartGeometry,
  radialHover,
  radialKeyStep,
  radialSummary,
  radialTooltip,
} from '@repo/design-system/ui/radial-chart-geometry';
import type { RadialChartGeometry } from '@repo/design-system/ui/radial-chart-geometry';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { TrendingUp } from 'lucide';

const Message = UiSchema.TaggedEnum({
  ...radialMessages,
  Touched: { x: Schema.Number, y: Schema.Number },
  Located: { x: Schema.Number, y: Schema.Number },
});

type Inspect = { readonly index: number; readonly x: number; readonly y: number };
const frame = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;

function plot(h: ThemedH<typeof Message.Type>, scene: RadialChartGeometry, model: Inspect) {
  const t = h.reads.theme;
  const tip = radialTooltip(scene, model.index);
  const summary = radialSummary(scene);
  const interactive = scene.variant.tooltip !== undefined;
  return h.view
    .style({
      position: 'relative',
      width: scene.width,
      maxWidth: '100%',
      aspectRatio: 1,
      alignSelf: 'center',
    })
    .children(
      surface
        .style(frame)
        .prop('vbWidth', scene.width)
        .prop('vbHeight', scene.height)
        .prop('bbWidth', '100%')
        .prop('bbHeight', '100%')
        .children(radialShapes(scene, t)),
      interactive
        ? h.view
            .ref(chartTouchSurface)
            .style(frame)
            .prop('accessible', true)
            .prop('accessibilityRole', 'adjustable')
            .prop('accessibilityLabel', scene.title)
            .prop('accessibilityValue', {
              text: tip ? tip.rows.map((row) => `${row.label} ${row.value}`).join(', ') : summary,
            })
            .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
            .on('press', ({ x, y }) => Message.Touched({ x, y }))
            .on('accessibilityAction', ({ actionName }) => {
              const step = radialKeyStep(
                scene,
                model.index,
                actionName === 'decrement' ? 'ArrowLeft' : 'ArrowRight',
              );
              return step ? Message.Hover(step) : undefined;
            })
            .on('pointerMove', ({ offsetX, offsetY }) =>
              Message.Hover(radialHover(scene, offsetX, offsetY)),
            )
            .on('pointerLeave', Message.Hover({ index: -1, x: 0, y: 0 }))
        : h.view
            .style(frame)
            .prop('accessible', true)
            .prop('accessibilityRole', 'image')
            .prop('accessibilityLabel', `${scene.title}. ${summary}`),
      tip && radialTooltipView(h, scene, tip, model),
    );
}

const text = { fontFamily: nativeMetrics.fontFamily, fontSize: 14 } as const;
const Chart = Native.component({ ...radialSpec, message: Message, reads: nativeThemeReads }).make({
  ...radialBehavior,
  update: {
    ...radialBehavior.update,
    Touched: ($, { x, y }) => $.run(locateChartTouch.make({ x, y })),
    Located: ($, { x, y }) => {
      const scene = radialChartGeometry($.props.name, $.props);
      return $.evolve(radialHover(scene, x * scene.width, y * scene.height));
    },
  },
  view: (h, model) => {
    const scene = radialChartGeometry(h.props.name, h.props);
    const t = h.reads.theme;
    return Card(h).children(
      CardHeader(h)
        .style({ alignItems: 'center', paddingBottom: 0 })
        .children(
          CardTitle(h).children(scene.title),
          CardDescription(h).children('January - June 2024'),
        ),
      CardContent(h)
        .style({ paddingBottom: 0, ...(scene.variant.centered && { justifyContent: 'center' }) })
        .children(plot(h, scene, model)),
      CardFooter(h)
        .style({ flexDirection: 'column', alignItems: 'center', gap: 8 })
        .children(
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: 8 })
            .children(
              h.text
                .style({ ...text, lineHeight: 14, fontWeight: '500', color: t.fg })
                .children('Trending up by 5.2% this month'),
              scene.variant.trendIcon && Icon(h, { icon: TrendingUp, size: 16 }),
            ),
          h.text
            .style({ ...text, lineHeight: 14, color: t.fgMuted })
            .children('Showing total visitors for the last 6 months'),
        ),
    );
  },
});
export function RadialChart<M>(h: ThemedH<M>, options: RadialChartOptions) {
  return Chart(h, { key: options.name, props: options });
}
