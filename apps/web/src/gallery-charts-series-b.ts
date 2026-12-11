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
import { color, font, space, text } from '@repo/design-system/ui/tokens.stylex';
import {
  advancedLineAnnotationChart,
  advancedLineAnnotationLoading,
  advancedLinePatternSwatches,
} from '@repo/design-system/ui/web/advanced-line-annotation';
import { button } from '@repo/design-system/ui/web/button';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const styles = stylex.create({
  stack: { display: 'flex', flexDirection: 'column', gap: space[4], width: '100%' },
  row: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: space[2],
  },
  gridTwo: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: space[4] },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[1],
    margin: 0,
    padding: 0,
    listStyle: 'none',
    color: color.fgMuted,
    fontFamily: font.mono,
    fontSize: text.caption,
  },
  statusText: { color: color.fgMuted, fontFamily: font.sans, fontSize: text.label },
});

const DateRangeMsg = UiSchema.TaggedEnum({ Select: { days: Schema.Number } });
const DateRangesDemo = Html.component({
  name: 'GalleryLineDateRanges',
  model: Schema.Struct({ days: Schema.Number }),
  message: DateRangeMsg,
}).make({
  init: () => ({ days: 21 }),
  update: { Select: ($, { days }) => $.evolve({ days }) },
  view: (h, model) =>
    h.div.class(stylex.props(styles.stack).className).children(
      h.div.class(stylex.props(styles.row).className).children(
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
      h.div
        .class(stylex.props(styles.gridTwo).className)
        .children(
          h.ul
            .class(stylex.props(styles.list).className)
            .children(dateRangeCalendarSummary.map((line) => h.li.key(line).children(line))),
          h.ul
            .class(stylex.props(styles.list).className)
            .children(dateRangeCenteredSummary.map((line) => h.li.key(line).children(line))),
        ),
    ),
});

const PhaseMsg = UiSchema.TaggedEnum({ Toggled: {} });
const PhaseDemo = Html.component({
  name: 'GalleryLinePhase',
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
    h.div.class(stylex.props(styles.stack).className).children(
      h.div.class(stylex.props(styles.row).className).children(
        button(h, {
          size: 'sm',
          variant: 'outline',
          label: model.status === 'ready' ? 'Load' : 'Finish',
          onPress: PhaseMsg.Toggled(),
        }),
        h.span
          .class(stylex.props(styles.statusText).className)
          .children(`phase ${model.phase}, pulse cycles ${model.cycles}`),
      ),
      advancedLineAnnotationChart(h, phaseDemoChart(model.status)),
    ),
});

const PnlMsg = UiSchema.TaggedEnum({
  ToggleSide: { side: Schema.Literals(['profit', 'loss']) },
});
const ProfitLossDemo = Html.component({
  name: 'GalleryLineProfitLoss',
  model: Schema.Struct({ highlightSide: Schema.NullOr(Schema.Literals(['profit', 'loss'])) }),
  message: PnlMsg,
}).make({
  init: () => ({ highlightSide: null }),
  update: {
    ToggleSide: ($, { side }) =>
      $.evolve({ highlightSide: $.model.highlightSide === side ? null : side }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(styles.stack).className).children(
      advancedLineAnnotationChart(h, profitLossDemoChart(model.highlightSide)),
      h.div.class(stylex.props(styles.row).className).children(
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
const TrendLineDemo = Html.component({
  name: 'GalleryLineTrendLine',
  model: Schema.Struct({ dataset: Schema.Number }),
  message: TrendMsg,
}).make({
  init: () => ({ dataset: 0 }),
  update: { ChangedData: ($) => $.evolve({ dataset: ($.model.dataset + 1) % 2 }) },
  view: (h, model) =>
    h.div.class(stylex.props(styles.stack).className).children(
      advancedLineAnnotationChart(h, trendLineDemoChart(model.dataset)),
      h.div.class(stylex.props(styles.row).className).children(
        button(h, {
          size: 'sm',
          variant: 'outline',
          label: 'Change data',
          onPress: TrendMsg.ChangedData(),
        }),
      ),
    ),
});

export function galleryChartsSeriesB<M>(h: Html.H<M>) {
  const stackCls = stylex.props(styles.stack).className;

  return {
    'charts-line-date-ranges': () => DateRangesDemo(h, { key: 'charts-line-date-ranges' }),
    'charts-line-deadline': () =>
      h.div
        .class(stackCls)
        .children(
          advancedLineAnnotationChart(h, deadlineDemos[0]),
          advancedLineAnnotationChart(h, deadlineDemos[1]),
        ),
    'charts-line-loading': () =>
      h.div
        .class(stackCls)
        .children(
          advancedLineAnnotationLoading(h, loadingDemos[0]),
          advancedLineAnnotationLoading(h, loadingDemos[1]),
        ),
    'charts-line-markers': () =>
      h.div
        .class(stackCls)
        .children(
          advancedLineAnnotationChart(h, lineMarkersDemos[0]),
          advancedLineAnnotationChart(h, lineMarkersDemos[1]),
        ),
    'charts-line-phase': () => PhaseDemo(h, { key: 'charts-line-phase' }),
    'charts-line-profit-loss': () => ProfitLossDemo(h, { key: 'charts-line-profit-loss' }),
    'charts-line-projection': () =>
      h.div
        .class(stackCls)
        .children(
          advancedLineAnnotationChart(h, projectionDemos[0]),
          advancedLineAnnotationChart(h, projectionDemos[1]),
        ),
    'charts-line-reference-area': () => advancedLineAnnotationChart(h, referenceAreaDemo),
    'charts-line-tooltip-entrance': () =>
      h.div
        .class(stackCls)
        .children(
          advancedLineAnnotationChart(h, tooltipEntranceDemos[0]),
          advancedLineAnnotationChart(h, tooltipEntranceDemos[1]),
        ),
    'charts-line-trend-line': () => TrendLineDemo(h, { key: 'charts-line-trend-line' }),
    'charts-line-weekends': () =>
      h.div
        .class(stackCls)
        .children(
          advancedLineAnnotationChart(h, weekendsDemos[0]),
          advancedLineAnnotationChart(h, weekendsDemos[1]),
        ),
    'charts-markers': () => advancedLineAnnotationChart(h, milestoneMarkersDemo),
    'charts-patterns': () =>
      h.div
        .class(stackCls)
        .children(
          advancedLinePatternSwatches(h, { items: patternSwatchItems }),
          advancedLineAnnotationChart(h, patternAreaDemo),
        ),
    'charts-segment': () => advancedLineAnnotationChart(h, segmentDemo),
  };
}
