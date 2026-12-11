import * as Native from '@effect/ui-native/Native';
import {
  dateRangeCalendarSummary,
  dateRangeCenteredSummary,
  dateRangePresets,
  dateRangesDemoChart,
  deadlineDemos,
  lineMarkersDemos,
  loadingDemos,
  phaseDemoChart,
  profitLossDemoChart,
  projectionDemos,
} from '@repo/design-system/ui/advanced-line-annotation-demos-1';
import {
  milestoneMarkersDemo,
  patternAreaDemo,
  patternSwatchItems,
  referenceAreaDemo,
  segmentDemo,
  tooltipEntranceDemos,
  trendLineDemoChart,
  weekendsDemos,
} from '@repo/design-system/ui/advanced-line-annotation-demos-2';
import {
  advancedLineAnnotationChart,
  advancedLineAnnotationLoading,
  advancedLinePatternSwatches,
} from '@repo/design-system/ui/native/advanced-line-annotation';
import { button } from '@repo/design-system/ui/native/button';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const stackStyle = { gap: 16, width: '100%' } as const;
const rowStyle = { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 } as const;

const DateRangeMsg = UiSchema.TaggedEnum({ Select: { days: Schema.Number } });
const DateRangesDemo = Native.component({
  name: 'GalleryLineDateRanges',
  reads: nativeThemeReads,
  model: Schema.Struct({ days: Schema.Number }),
  message: DateRangeMsg,
}).make({
  init: () => ({ days: 21 }),
  update: { Select: ($, { days }) => $.evolve({ days }) },
  view: (h, model) => {
    const t = h.reads.theme;
    const caption = { color: t.fgMuted, fontSize: 11 };
    return h.view.style(stackStyle).children(
      h.view.style(rowStyle).children(
        dateRangePresets.map((preset) =>
          button(h, {
            size: 'sm',
            variant: model.days === preset.days ? 'primary' : 'outline',
            label: preset.label,
            onPress: DateRangeMsg.Select({ days: preset.days }),
          }),
        ),
      ),
      advancedLineAnnotationChart(h, dateRangesDemoChart(model.days)),
      h.view
        .style({ gap: 4 })
        .children(
          ...dateRangeCalendarSummary.map((line) => h.text.key(line).style(caption).children(line)),
          ...dateRangeCenteredSummary.map((line) => h.text.key(line).style(caption).children(line)),
        ),
    );
  },
});

const PhaseMsg = UiSchema.TaggedEnum({ Toggled: {} });
const PhaseDemo = Native.component({
  name: 'GalleryLinePhase',
  reads: nativeThemeReads,
  model: Schema.Struct({
    status: Schema.Literals(['ready', 'loading']),
    phase: Schema.String,
    cycles: Schema.Number,
  }),
  message: PhaseMsg,
}).make({
  init: () => ({ status: 'ready' as const, phase: 'none', cycles: 0 }),
  update: {
    Toggled: ($) => {
      const next = $.model.status === 'ready' ? ('loading' as const) : ('ready' as const);
      return $.evolve({
        status: next,
        phase: next,
        cycles: next === 'loading' ? $.model.cycles + 1 : $.model.cycles,
      });
    },
  },
  view: (h, model) =>
    h.view.style(stackStyle).children(
      h.view.style(rowStyle).children(
        button(h, {
          size: 'sm',
          variant: 'outline',
          label: model.status === 'ready' ? 'Load' : 'Finish',
          onPress: PhaseMsg.Toggled(),
        }),
        h.text
          .style({ color: h.reads.theme.fgMuted, fontSize: 13 })
          .children(`phase ${model.phase}, pulse cycles ${model.cycles}`),
      ),
      advancedLineAnnotationChart(h, phaseDemoChart(model.status)),
    ),
});

const PnlMsg = UiSchema.TaggedEnum({
  ToggleSide: { side: Schema.Literals(['profit', 'loss']) },
});
const ProfitLossDemo = Native.component({
  name: 'GalleryLineProfitLoss',
  reads: nativeThemeReads,
  model: Schema.Struct({ highlightSide: Schema.NullOr(Schema.Literals(['profit', 'loss'])) }),
  message: PnlMsg,
}).make({
  init: () => ({ highlightSide: null }),
  update: {
    ToggleSide: ($, { side }) =>
      $.evolve({ highlightSide: $.model.highlightSide === side ? null : side }),
  },
  view: (h, model) =>
    h.view.style(stackStyle).children(
      advancedLineAnnotationChart(h, profitLossDemoChart(model.highlightSide)),
      h.view.style(rowStyle).children(
        button(h, {
          size: 'sm',
          variant: model.highlightSide === 'profit' ? 'primary' : 'outline',
          label: 'Profit',
          onPress: PnlMsg.ToggleSide({ side: 'profit' }),
        }),
        button(h, {
          size: 'sm',
          variant: model.highlightSide === 'loss' ? 'primary' : 'outline',
          label: 'Loss',
          onPress: PnlMsg.ToggleSide({ side: 'loss' }),
        }),
      ),
    ),
});

const TrendMsg = UiSchema.TaggedEnum({ ChangedData: {} });
const TrendLineDemo = Native.component({
  name: 'GalleryLineTrendLine',
  reads: nativeThemeReads,
  model: Schema.Struct({ dataset: Schema.Number }),
  message: TrendMsg,
}).make({
  init: () => ({ dataset: 0 }),
  update: { ChangedData: ($) => $.evolve({ dataset: ($.model.dataset + 1) % 2 }) },
  view: (h, model) =>
    h.view.style(stackStyle).children(
      advancedLineAnnotationChart(h, trendLineDemoChart(model.dataset)),
      h.view.style(rowStyle).children(
        button(h, {
          size: 'sm',
          variant: 'outline',
          label: 'Change data',
          onPress: TrendMsg.ChangedData(),
        }),
      ),
    ),
});

export function galleryChartsSeriesB<M>(h: ThemedH<M>) {
  return {
    'charts-line-date-ranges': () => DateRangesDemo(h, { key: 'charts-line-date-ranges' }),
    'charts-line-deadline': () =>
      h.view
        .style(stackStyle)
        .children(
          advancedLineAnnotationChart(h, deadlineDemos[0]),
          advancedLineAnnotationChart(h, deadlineDemos[1]),
        ),
    'charts-line-loading': () =>
      h.view
        .style(stackStyle)
        .children(
          advancedLineAnnotationLoading(h, loadingDemos[0]),
          advancedLineAnnotationLoading(h, loadingDemos[1]),
        ),
    'charts-line-markers': () =>
      h.view
        .style(stackStyle)
        .children(
          advancedLineAnnotationChart(h, lineMarkersDemos[0]),
          advancedLineAnnotationChart(h, lineMarkersDemos[1]),
        ),
    'charts-line-phase': () => PhaseDemo(h, { key: 'charts-line-phase' }),
    'charts-line-profit-loss': () => ProfitLossDemo(h, { key: 'charts-line-profit-loss' }),
    'charts-line-projection': () =>
      h.view
        .style(stackStyle)
        .children(
          advancedLineAnnotationChart(h, projectionDemos[0]),
          advancedLineAnnotationChart(h, projectionDemos[1]),
        ),
    'charts-line-reference-area': () => advancedLineAnnotationChart(h, referenceAreaDemo),
    'charts-line-tooltip-entrance': () =>
      h.view
        .style(stackStyle)
        .children(
          advancedLineAnnotationChart(h, tooltipEntranceDemos[0]),
          advancedLineAnnotationChart(h, tooltipEntranceDemos[1]),
        ),
    'charts-line-trend-line': () => TrendLineDemo(h, { key: 'charts-line-trend-line' }),
    'charts-line-weekends': () =>
      h.view
        .style(stackStyle)
        .children(
          advancedLineAnnotationChart(h, weekendsDemos[0]),
          advancedLineAnnotationChart(h, weekendsDemos[1]),
        ),
    'charts-markers': () => advancedLineAnnotationChart(h, milestoneMarkersDemo),
    'charts-patterns': () =>
      h.view
        .style(stackStyle)
        .children(
          advancedLinePatternSwatches(h, { items: patternSwatchItems }),
          advancedLineAnnotationChart(h, patternAreaDemo),
        ),
    'charts-segment': () => advancedLineAnnotationChart(h, segmentDemo),
  };
}
