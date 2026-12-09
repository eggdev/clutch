import {
  pickedLineExample,
  rangedAreaExample,
  traceDemoInit,
  traceDemoSpec,
  tracePages,
} from '@repo/application/ui/gallery-trace-charts';
import { AreaChart } from '@repo/design-system/ui/web/area-chart';
import { LineChart } from '@repo/design-system/ui/web/line-chart';
import { Html } from 'effect/ui/html';

const LinePicker = Html.component(traceDemoSpec).make({
  init: traceDemoInit,
  update: {
    Picked: ($, { key }) => $.evolve({ series: key, hovered: null }),
    Ranged: ($, { value }) => $.evolve({ range: value, hovered: null }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
  },
  view: (h, model) => LineChart(h, pickedLineExample(model)),
});
const AreaRange = Html.component(traceDemoSpec).make({
  init: traceDemoInit,
  update: {
    Picked: ($, { key }) => $.evolve({ series: key, hovered: null }),
    Ranged: ($, { value }) => $.evolve({ range: value, hovered: null }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
  },
  view: (h, model) => AreaChart(h, rangedAreaExample(model)),
});

export function galleryTraceCharts<M>(h: Html.H<M>) {
  return {
    ...tracePages(
      (key, example) => LineChart(h, { key, ...example }),
      (key, example) => AreaChart(h, { key, ...example }),
    ),
    'chart-line-interactive': () => LinePicker(h, { key: 'chart-line-interactive' }),
    'chart-area-interactive': () => AreaRange(h, { key: 'chart-area-interactive' }),
  };
}
