import * as Native from '@effect/ui-native/Native';
import {
  barPages,
  barPickerSpec,
  barStateExamples,
  barStatesSpec,
  pickedBarExample,
} from '@repo/application/ui/gallery-bar-charts';
import { barChart } from '@repo/design-system/ui/native/bar-chart';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const BarPicker = Native.component({ ...barPickerSpec, reads: nativeThemeReads }).make({
  init: () => ({ series: 'desktop', hovered: null }),
  update: {
    Picked: ($, { key }) => $.evolve({ series: key }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
  },
  view: (h, model) => barChart(h, pickedBarExample(model)),
});

const BarStates = Native.component({ ...barStatesSpec, reads: nativeThemeReads }).make({
  init: () => ({ retried: false, widened: false }),
  update: {
    Retried: ($) => $.evolve({ retried: true }),
    Widened: ($) => $.evolve({ widened: true }),
  },
  view: (h, model) =>
    h.view
      .style({ width: '100%', gap: 24 })
      .children(barStateExamples(model).map((example) => barChart(h, example))),
});

export function galleryBarCharts<M>(h: ThemedH<M>) {
  return {
    ...barPages((key, example) => barChart(h, { key, ...example })),
    'chart-bar-interactive': () => BarPicker(h, { key: 'chart-bar-interactive' }),
    'chart-bar-states': () => BarStates(h, { key: 'chart-bar-states' }),
  };
}
