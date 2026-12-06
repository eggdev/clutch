import {
  DASHBOARD_METRICS,
  DASHBOARD_RANGES,
  DASHBOARD_TODAY,
  clamp,
  fmtInt,
  fmtOne,
  fmtWeekdayMonthDay,
  windowOf,
} from '@repo/design-system/ui/block-metrics-dashboard-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockMetricsDashboardMessage = UiSchema.TaggedEnum({
  PickedRange: { range: Schema.String },
  PickedMetric: { index: Schema.Number },
  ToggledCompare: { on: Schema.Boolean },
  ChartHovered: { index: Schema.Number },
  ChartFocused: {},
  ChartBlurred: {},
  ChartKey: { key: Schema.String },
  MeasuredChart: { width: Schema.Number, height: Schema.Number },
});

export const blockMetricsDashboardSpec = {
  name: 'DesignSystemBlockMetricsDashboard',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    range: Schema.String,
    metric: Schema.Number,
    compare: Schema.Boolean,
    chartHover: Schema.Number,
    chartFocus: Schema.Number,
    chartWidth: Schema.Number,
    chartHeight: Schema.Number,
  }),
  message: BlockMetricsDashboardMessage,
} as const;

const definition = Component.define(blockMetricsDashboardSpec);
const Message = BlockMetricsDashboardMessage;

const defaultRange = { value: '30' as const, label: '30 days', days: 30 };
const defaultMetric = DASHBOARD_METRICS[0] ?? {
  id: 'bookings',
  label: 'Bookings',
  noun: 'Bookings',
  unit: '',
  agg: 'sum' as const,
  good: 'up' as const,
  days: [],
};

const rangeById = (id: string) =>
  DASHBOARD_RANGES.find((r) => r.value === id) ?? DASHBOARD_RANGES[1] ?? defaultRange;

const metricByIndex = (index: number) =>
  DASHBOARD_METRICS[index] ?? DASHBOARD_METRICS[0] ?? defaultMetric;

const stepIndex = (at: number, last: number, key: string): number => {
  if (key === 'ArrowRight') {
    return clamp(at + 1, 0, last);
  }
  if (key === 'ArrowLeft') {
    return clamp(at - 1, 0, last);
  }
  if (key === 'Home') {
    return 0;
  }
  if (key === 'End') {
    return last;
  }
  return at;
};

const state = {
  init: definition.init(() => ({
    range: '30',
    metric: 0,
    compare: true,
    chartHover: -1,
    chartFocus: -1,
    chartWidth: 320,
    chartHeight: 220,
  })),
  update: definition.update({
    PickedRange: ($, { range }) => $.evolve({ range, chartHover: -1, chartFocus: -1 }),
    PickedMetric: ($, { index }) => $.evolve({ metric: index, chartHover: -1, chartFocus: -1 }),
    ToggledCompare: ($, { on }) => $.evolve({ compare: on }),
    ChartHovered: ($, { index }) => $.evolve({ chartHover: index }),
    ChartFocused: ($) => {
      const range = rangeById($.model.range);
      return $.model.chartFocus >= 0 ? $.model : $.evolve({ chartFocus: range.days - 1 });
    },
    ChartBlurred: ($) => $.evolve({ chartFocus: -1 }),
    ChartKey: ($, { key }) => {
      const range = rangeById($.model.range);
      const last = range.days - 1;
      const at = $.model.chartFocus < 0 ? last : $.model.chartFocus;
      return $.evolve({ chartFocus: stepIndex(at, last, key), chartHover: -1 });
    },
    MeasuredChart: ($, { width, height }) =>
      width === $.model.chartWidth && height === $.model.chartHeight
        ? $.model
        : $.evolve({ chartWidth: Math.max(1, width), chartHeight: Math.max(1, height) }),
  }),
};

type Model = typeof blockMetricsDashboardSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockMetricsDashboardSpec.props.Type
>;

const blockMetricsDashboardStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

/** Derived view model for `BlockMetricsDashboard`, shared by web and native. */
export function blockMetricsDashboardView(model: Model) {
  const range = rangeById(model.range);
  const metric = metricByIndex(model.metric);
  const w = windowOf(metric, range.days);
  const bookings = windowOf(metricByIndex(0), range.days);
  const first = w.dates[0] ?? DASHBOARD_TODAY;
  let peak = 0;
  for (let i = 1; i < w.current.length; i++) {
    if ((w.current[i] ?? -Infinity) > (w.current[peak] ?? -Infinity)) {
      peak = i;
    }
  }
  const peakDate = w.dates[peak] ?? DASHBOARD_TODAY;

  const allVals = model.compare ? [...w.current, ...w.before] : [...w.current];
  const lowest = Math.min(...allVals);
  const highest = Math.max(...allVals);
  const pad = Math.max(1, (highest - lowest) * 0.14);
  const domainLow = Math.max(0, Math.floor(lowest - pad));
  const domainHigh = Math.ceil(highest + pad);
  const ticks = [0, 1, 2, 3].map((k) => domainLow + ((domainHigh - domainLow) * (3 - k)) / 3);

  const money = (v: number) => (metric.agg === 'sum' ? fmtInt(v) : fmtOne(v));
  const valueLabel = (v: number) => `${money(v)}${metric.unit === '' ? '' : ` ${metric.unit}`}`;

  const chartAt = clamp(
    model.chartHover >= 0 ? model.chartHover : model.chartFocus,
    -1,
    w.current.length - 1,
  );
  const activeDate = chartAt >= 0 ? w.dates[chartAt] : undefined;
  const activeCurrent = chartAt >= 0 ? w.current[chartAt] : undefined;
  const activeBefore = chartAt >= 0 && model.compare ? w.before[chartAt] : undefined;
  const activeText =
    activeDate !== undefined && activeCurrent !== undefined
      ? `${fmtWeekdayMonthDay(activeDate)}: ${valueLabel(activeCurrent)}${activeBefore === undefined ? '' : ` (vs ${valueLabel(activeBefore)})`}`
      : '';

  return {
    range,
    metric,
    w,
    bookings,
    first,
    peakDate,
    domainLow,
    domainHigh,
    ticks,
    money,
    valueLabel,
    chartAt,
    activeCurrent,
    activeText,
  };
}

type BlockMetricsDashboardStateUpdate = Component.Update<
  typeof blockMetricsDashboardSpec.model.Type,
  typeof blockMetricsDashboardSpec.message.Type,
  never,
  typeof blockMetricsDashboardSpec.props.Type
>;

export const blockMetricsDashboardState = {
  ...blockMetricsDashboardStateRaw,
  update: (
    $: BlockMetricsDashboardStateUpdate,
    message: typeof blockMetricsDashboardSpec.message.Type,
  ) => blockMetricsDashboardStateRaw.update($, message),
};
