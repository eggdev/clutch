import * as Native from '@effect/ui-native/Native';
import {
  advancedDatasetKeys,
  advancedSeriesNames,
  advancedSeriesOptions,
} from '@repo/design-system/ui/advanced-cartesian/advanced-series-options';
import type { AdvancedSeriesName } from '@repo/design-system/ui/advanced-cartesian/advanced-series-options';
import { AdvancedSeriesChart } from '@repo/design-system/ui/native/advanced-series-chart';
import { Button } from '@repo/design-system/ui/native/button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const Message = UiSchema.TaggedEnum({
  Selected: { key: Schema.Literals(advancedDatasetKeys) },
  Hovered: { index: Schema.NullOr(Schema.Number) },
});
function readName(value: unknown): AdvancedSeriesName {
  if (typeof value !== 'object' || value === null || !('name' in value)) {
    throw new Error('Advanced series gallery needs a chart name');
  }
  if (value.name === 'charts-line' || value.name === 'charts-area') {
    return value.name;
  }
  throw new Error('Unknown advanced series chart');
}

const Demo = Native.component({
  name: 'GalleryAdvancedSeries',
  reads: nativeThemeReads,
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
  view: (h: ThemedH<typeof Message.Type>, model) => {
    const name = readName(h.props);
    const option = advancedSeriesOptions[name];
    const data = option.datasets[model.key];
    return h.view.style({ gap: 12, width: '100%' }).children(
      h.text
        .style({ color: h.reads.theme.fg, fontSize: 18, fontWeight: '700' })
        .children(option.title),
      h.view.style({ flexDirection: 'row', gap: 8 }).children(
        ...advancedDatasetKeys.map((key) =>
          Button(h, {
            label: key === 'base' ? 'Base' : 'Shuffle',
            variant: model.key === key ? 'secondary' : 'outline',
            size: 'sm',
            onPress: Message.Selected({ key }),
          })
            .prop('accessibilityState', {
              disabled: false,
              busy: false,
              selected: model.key === key,
            })
            .key(key),
        ),
      ),
      AdvancedSeriesChart(h, {
        data,
        series: option.series,
        xKey: option.xKey,
        area: name === 'charts-area',
        hoveredIndex: model.hovered,
        onHoverChange: (index) => Message.Hovered({ index }),
      }),
      h.view
        .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 16 })
        .children(
          ...option.series.map((s) =>
            h.text.key(s.key).style({ color: s.color, fontSize: 13 }).children(`● ${s.label}`),
          ),
        ),
    );
  },
});
export function galleryAdvancedSeries<M>(h: ThemedH<M>) {
  return {
    'charts-line': () => Demo(h, { key: 'charts-line', props: { name: 'charts-line' } }),
    'charts-area': () => Demo(h, { key: 'charts-area', props: { name: 'charts-area' } }),
  };
}
