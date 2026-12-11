import {
  barPages,
  barPickerSpec,
  barStateExamples,
  barStatesSpec,
  pickedBarExample,
} from '@repo/application/ui/gallery-bar-charts';
import { space } from '@repo/design-system/ui/tokens.stylex';
import { barChart } from '@repo/design-system/ui/web/bar-chart';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const layout = stylex.create({ states: { display: 'grid', gap: space[6], width: '100%' } });

const BarPicker = Html.component(barPickerSpec).make({
  init: () => ({ series: 'desktop', hovered: null }),
  update: {
    Picked: ($, { key }) => $.evolve({ series: key }),
    Hovered: ($, { index }) => $.evolve({ hovered: index }),
  },
  view: (h, model) => barChart(h, pickedBarExample(model)),
});

const BarStates = Html.component(barStatesSpec).make({
  init: () => ({ retried: false, widened: false }),
  update: {
    Retried: ($) => $.evolve({ retried: true }),
    Widened: ($) => $.evolve({ widened: true }),
  },
  view: (h, model) =>
    h.div
      .class(stylex.props(layout.states).className)
      .children(barStateExamples(model).map((example) => barChart(h, example))),
});

export function galleryBarCharts<M>(h: Html.H<M>) {
  return {
    ...barPages((key, example) => barChart(h, { key, ...example })),
    'chart-bar-interactive': () => BarPicker(h, { key: 'chart-bar-interactive' }),
    'chart-bar-states': () => BarStates(h, { key: 'chart-bar-states' }),
  };
}
