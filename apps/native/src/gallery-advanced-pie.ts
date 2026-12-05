import * as Native from '@effect/ui-native/Native';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { AdvancedPieChart } from '@repo/design-system/ui/native/advanced-pie-chart';
import { Button } from '@repo/design-system/ui/native/button';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { advancedPieData, advancedPieShuffleData } from '@repo/design-system/ui/pie-geometry';
import type { PieDatum } from '@repo/design-system/ui/pie-geometry';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const rent = [
  { label: 'Rent', value: 620 },
  { label: 'Fees', value: 240 },
  { label: 'Parking', value: 140 },
  { label: 'Other', value: 80 },
] as const;
const rentShuffle = [
  { label: 'Rent', value: 380 },
  { label: 'Fees', value: 410 },
  { label: 'Parking', value: 90 },
  { label: 'Other', value: 200 },
] as const;
const browser = { base: advancedPieData, shuffle: advancedPieShuffleData };
const revenue = { base: rent, shuffle: rentShuffle };
const Message = UiSchema.TaggedEnum({
  Selected: { key: Schema.Literals(['base', 'shuffle']) },
  Hovered: { index: Schema.NullOr(Schema.Number) },
});
const Demo = Native.component({
  name: 'GalleryAdvancedPie',
  reads: nativeThemeReads,
  props: Schema.Struct({
    name: Schema.Literals(['charts-pie', 'charts-pie-center']),
  }),
  model: Schema.Struct({
    key: Schema.Literals(['base', 'shuffle']),
    hovered: Schema.NullOr(Schema.Number),
  }),
  message: Message,
}).make({
  init: () => ({ key: 'base' as const, hovered: null }),
  update: {
    Selected: ($, { key }) => $.evolve({ key, hovered: null }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
  },
  view: (h, model) => {
    const centered = h.props.name === 'charts-pie-center';
    const data: ReadonlyArray<PieDatum> = centered ? revenue[model.key] : browser[model.key];
    const total = data.reduce((sum, item) => sum + item.value, 0);
    const focused = model.hovered !== null && model.hovered >= 0 ? model.hovered : null;
    const t = h.reads.theme;
    const active = focused === null ? undefined : data[focused];
    return h.view.style({ gap: 24 }).children(
      h.view.style({ flexDirection: 'row', gap: 8 }).children(
        ...(['base', 'shuffle'] as const).map((key) =>
          Button(h, {
            label: key === 'base' ? 'Base' : 'Shuffle',
            variant: 'outline',
            size: 'sm',
            onPress: Message.Selected({ key }),
          }).key(key),
        ),
      ),
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 24,
        })
        .children(
          AdvancedPieChart(h, {
            data,
            size: centered ? 240 : 280,
            innerRadius: 70,
            padAngle: 0.02,
            cornerRadius: 4,
            legend: true,
            hoveredIndex: focused,
            onHoverChange: (index) => Message.Hovered({ index }),
            ariaLabel: centered ? 'Revenue by category' : 'Browser share',
            center: {
              value: `${centered ? '$' : '#'}${active?.value ?? total}`,
              label: centered ? (active?.label ?? 'Revenue') : undefined,
            },
          }),
          !centered &&
            AdvancedPieChart(h, {
              data,
              size: 220,
              legend: false,
              hoveredIndex: focused,
              onHoverChange: (index) => Message.Hovered({ index }),
              ariaLabel: 'Browser share pie',
            }),
          ...(centered
            ? (['Revenue', 'Collected'] as const).map((label) =>
                h.view
                  .style({
                    width: 200,
                    height: 200,
                    borderWidth: 1,
                    borderColor: t.line,
                    borderRadius: 8,
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  })
                  .children(
                    h.text
                      .style({
                        color: t.fgMuted,
                        fontFamily: nativeMetrics.fontFamily,
                        fontSize: 12,
                      })
                      .children(label),
                    h.text
                      .style({
                        color: t.fg,
                        fontFamily: nativeMetrics.fontFamily,
                        fontSize: 20,
                        fontWeight: '700',
                      })
                      .children(label === 'Revenue' ? `$${total}` : `${total} USD`),
                  ),
              )
            : []),
        ),
    );
  },
});
export function galleryAdvancedPie<M>(h: ThemedH<M>) {
  return {
    'charts-pie': () => Demo(h, { key: 'charts-pie', props: { name: 'charts-pie' } }),
    'charts-pie-center': () =>
      Demo(h, {
        key: 'charts-pie-center',
        props: { name: 'charts-pie-center' },
      }),
  };
}
