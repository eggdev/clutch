import { advancedPieData, advancedPieShuffleData } from '@repo/design-system/ui/pie-geometry';
import type { PieDatum } from '@repo/design-system/ui/pie-geometry';
import { AdvancedPieChart } from '@repo/design-system/ui/web/advanced-pie-chart';
import { Button } from '@repo/design-system/ui/web/button';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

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
const styles = stylex.create({
  root: { display: 'flex', flexDirection: 'column', gap: 24 },
  actions: { display: 'flex', gap: 8 },
  row: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 32 },
  shells: { display: 'flex', gap: 12 },
  shell: {
    width: 200,
    height: 200,
    border: '1px solid var(--line)',
    borderRadius: 8,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
});
const Message = UiSchema.TaggedEnum({
  Selected: { key: Schema.Literals(['base', 'shuffle']) },
  Hovered: { index: Schema.NullOr(Schema.Number) },
});
const Demo = Html.component({
  name: 'GalleryAdvancedPie',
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
    const active = model.hovered === null ? undefined : data[model.hovered];
    return h.div.class(stylex.props(styles.root).className).children(
      h.div.class(stylex.props(styles.actions).className).children(
        (['base', 'shuffle'] as const).map((key) =>
          Button(h, {
            label: key === 'base' ? 'Base' : 'Shuffle',
            variant: 'outline',
            size: 'sm',
            onPress: Message.Selected({ key }),
          }).key(key),
        ),
      ),
      h.div.class(stylex.props(styles.row).className).children(
        AdvancedPieChart(h, {
          data,
          size: centered ? 240 : 280,
          innerRadius: 70,
          padAngle: 0.02,
          cornerRadius: 4,
          legend: true,
          hoveredIndex: model.hovered,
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
            hoveredIndex: model.hovered,
            onHoverChange: (index) => Message.Hovered({ index }),
            ariaLabel: 'Browser share pie',
          }),
        centered &&
          h.div
            .class(stylex.props(styles.shells).className)
            .children(
              ...['Revenue', 'Collected'].map((label) =>
                h.div
                  .class(stylex.props(styles.shell).className)
                  .children(
                    h.span.children(label),
                    h.strong.children(label === 'Revenue' ? `$${total}` : `${total} USD`),
                  ),
              ),
            ),
      ),
    );
  },
});
export function galleryAdvancedPie<M>(h: Html.H<M>) {
  return {
    'charts-pie': () => Demo(h, { key: 'charts-pie', props: { name: 'charts-pie' } }),
    'charts-pie-center': () =>
      Demo(h, {
        key: 'charts-pie-center',
        props: { name: 'charts-pie-center' },
      }),
  };
}
