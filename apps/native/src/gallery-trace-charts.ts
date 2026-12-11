import * as Native from '@effect/ui-native/Native';
import {
  pickedLineExample,
  rangedAreaExample,
  traceDemoInit,
  traceDemoSpec,
  tracePages,
} from '@repo/application/ui/gallery-trace-charts';
import { areaChart } from '@repo/design-system/ui/native/area-chart';
import { lineChart } from '@repo/design-system/ui/native/line-chart';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const LinePicker = Native.component({ ...traceDemoSpec, reads: nativeThemeReads }).make({
  init: traceDemoInit,
  update: {
    Picked: ($, { key }) => $.evolve({ series: key, hovered: null }),
    Ranged: ($, { value }) => $.evolve({ range: value, hovered: null }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
  },
  view: (h, model) => lineChart(h, pickedLineExample(model)),
});
const AreaRange = Native.component({ ...traceDemoSpec, reads: nativeThemeReads }).make({
  init: traceDemoInit,
  update: {
    Picked: ($, { key }) => $.evolve({ series: key, hovered: null }),
    Ranged: ($, { value }) => $.evolve({ range: value, hovered: null }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
  },
  view: (h, model) => areaChart(h, rangedAreaExample(model)),
});

export function galleryTraceCharts<M>(h: ThemedH<M>) {
  return {
    ...tracePages(
      (key, example) => lineChart(h, { key, ...example }),
      (key, example) => areaChart(h, { key, ...example }),
    ),
    'chart-line-interactive': () => LinePicker(h, { key: 'chart-line-interactive' }),
    'chart-area-interactive': () => AreaRange(h, { key: 'chart-area-interactive' }),
  };
}
