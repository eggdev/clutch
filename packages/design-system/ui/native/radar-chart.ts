import * as Native from '@effect/ui-native/Native';
import type { RadarChartOptions } from '@repo/design-system/ui/chart-options';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import {
  card,
  cardContent,
  cardDescription,
  cardFooter,
  cardHeader,
  cardTitle,
} from '@repo/design-system/ui/native/card';
import { icon } from '@repo/design-system/ui/native/icon';
import { chartSurface as surface } from '@repo/design-system/ui/native/internal/chart-svg';
import {
  chartTouchSurface,
  locateChartTouch,
} from '@repo/design-system/ui/native/internal/chart-touch';
import {
  radarLegendView,
  radarShapes,
  radarTooltipView,
} from '@repo/design-system/ui/native/internal/radar-plot';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import {
  radarBehavior,
  radarChartGeometry,
  radarHover,
  radarKeyStep,
  radarMessages,
  radarSpec,
  radarSummary,
  radarTooltip,
} from '@repo/design-system/ui/radar-chart';
import type { RadarChartGeometry } from '@repo/design-system/ui/radar-chart';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { TrendingUp } from 'lucide';

const Message = UiSchema.TaggedEnum({
  ...radarMessages,
  Touched: { x: Schema.Number, y: Schema.Number },
  Located: { x: Schema.Number, y: Schema.Number },
});

type Inspect = { readonly index: number; readonly x: number; readonly y: number };

function plot(h: ThemedH<typeof Message.Type>, scene: RadarChartGeometry, model: Inspect) {
  const t = h.reads.theme;
  const tip = radarTooltip(scene, model.index);
  const summary = scene.data.map((_, index) => radarSummary(scene, index)).join('; ');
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
        .style({ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 })
        .prop('vbWidth', scene.width)
        .prop('vbHeight', scene.height)
        .prop('bbWidth', '100%')
        .prop('bbHeight', '100%')
        .children(radarShapes(scene, t, tip)),
      radarLegendView(h, scene),
      h.view
        .ref(chartTouchSurface)
        .style({ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 })
        .prop('accessible', true)
        .prop('accessibilityRole', 'adjustable')
        .prop('accessibilityLabel', scene.title)
        .prop('accessibilityValue', {
          text: model.index >= 0 ? radarSummary(scene, model.index) : summary,
        })
        .prop('accessibilityActions', [{ name: 'increment' }, { name: 'decrement' }])
        .on('press', ({ x, y }) => Message.Touched({ x, y }))
        .on('accessibilityAction', ({ actionName }) => {
          const step = radarKeyStep(
            scene,
            model.index,
            actionName === 'decrement' ? 'ArrowLeft' : 'ArrowRight',
          );
          return step ? Message.Hover(step) : undefined;
        })
        .on('pointerMove', ({ offsetX, offsetY }) =>
          Message.Hover(radarHover(scene, offsetX, offsetY)),
        )
        .on('pointerLeave', Message.Hover({ index: -1, x: 0, y: 0 })),
      tip && radarTooltipView(h, scene, tip, model),
    );
}

const text = { fontFamily: nativeMetrics.fontFamily, fontSize: 14 } as const;
const Chart = Native.component({ ...radarSpec, message: Message, reads: nativeThemeReads }).make({
  ...radarBehavior,
  update: {
    ...radarBehavior.update,
    Touched: ($, { x, y }) => $.run(locateChartTouch.make({ x, y })),
    Located: ($, { x, y }) => {
      const scene = radarChartGeometry($.props.name, $.props);
      return $.evolve(radarHover(scene, x * scene.width, y * scene.height));
    },
  },
  view: (h, model) => {
    const scene = radarChartGeometry(h.props.name, h.props);
    const { variant } = scene;
    const t = h.reads.theme;
    return card(h).children(
      cardHeader(h)
        .style({ alignItems: 'center', ...(variant.headerGap && { paddingBottom: 16 }) })
        .children(
          cardTitle(h).children(scene.title),
          cardDescription(h).children('Showing total visitors for the last 6 months'),
        ),
      cardContent(h)
        .style(variant.flush ? { paddingBottom: 0 } : {})
        .children(plot(h, scene, model)),
      cardFooter(h)
        .style({
          flexDirection: 'column',
          alignItems: 'center',
          gap: 8,
          ...(variant.footerGap && { paddingTop: 16 }),
        })
        .children(
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: 8 })
            .children(
              h.text
                .style({ ...text, lineHeight: 14, fontWeight: '500', color: t.fg })
                .children('Trending up by 5.2% this month'),
              variant.trendIcon && icon(h, { icon: TrendingUp, size: 16 }),
            ),
          h.text
            .style({ ...text, lineHeight: 14, color: t.fgMuted })
            .children('January - June 2024'),
        ),
    );
  },
});
export function radarChart<M>(h: ThemedH<M>, options: RadarChartOptions) {
  return Chart(h, { key: options.name, props: options });
}
