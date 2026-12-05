import {
  advancedDatasetKeys,
  advancedSeriesNames,
  advancedSeriesOptions,
} from '@repo/design-system/ui/advanced-cartesian/advanced-series-options';
import { AdvancedSeriesChart } from '@repo/design-system/ui/web/advanced-series-chart';
import { Button } from '@repo/design-system/ui/web/button';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const styles = stylex.create({
  root: { display: 'flex', flexDirection: 'column', gap: 12 },
  row: { display: 'flex', gap: 8 },
  legend: { display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: 13 },
});
const Message = UiSchema.TaggedEnum({
  Selected: { key: Schema.Literals(advancedDatasetKeys) },
  Hovered: { index: Schema.NullOr(Schema.Number) },
});
const Demo = Html.component({
  name: 'GalleryAdvancedSeries',
  props: Schema.Struct({ name: Schema.Literals(advancedSeriesNames) }),
  model: Schema.Struct({
    key: Schema.Literals(advancedDatasetKeys),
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
    const option = advancedSeriesOptions[h.props.name];
    const data = option.datasets[model.key];
    return h.div.class(stylex.props(styles.root).className).children(
      h.h2.children(option.title),
      h.div.class(stylex.props(styles.row).className).children(
        ...advancedDatasetKeys.map((key) =>
          Button(h, {
            label: key === 'base' ? 'Base' : 'Shuffle',
            variant: model.key === key ? 'secondary' : 'outline',
            size: 'sm',
            onPress: Message.Selected({ key }),
          })
            .attr('aria-pressed', model.key === key ? 'true' : 'false')
            .key(key),
        ),
      ),
      AdvancedSeriesChart(h, {
        data,
        series: option.series,
        xKey: option.xKey,
        area: h.props.name === 'charts-area',
        hoveredIndex: model.hovered,
        onHoverChange: (index) => Message.Hovered({ index }),
      }),
      h.div
        .class(stylex.props(styles.legend).className)
        .children(
          ...option.series.map((s) =>
            h.span.key(s.key).style({ color: s.color }).children(`● ${s.label}`),
          ),
        ),
    );
  },
});
export function galleryAdvancedSeries<M>(h: Html.H<M>) {
  return {
    'charts-line': () => Demo(h, { key: 'charts-line', props: { name: 'charts-line' } }),
    'charts-area': () => Demo(h, { key: 'charts-area', props: { name: 'charts-area' } }),
  };
}
